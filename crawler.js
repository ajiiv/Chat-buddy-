// =========================================================
// CRAWLER: reads a website and turns its pages into plain text
// that the AI can answer from.
//
//   npm run crawl   -> re-reads the site now (ignores the cache)
//
// Built for big sites: it starts from the site's sitemap (which lists
// every page), falls back to following links, fetches a few pages at a
// time, and reads product data (name, price, stock) that shops publish
// as JSON-LD even when the visible page loads it with JavaScript.
//
// The result is saved to site-cache.json so the server doesn't
// re-download the whole site every time it starts.
// =========================================================

import * as cheerio from "cheerio";
import fs from "node:fs/promises";
import { pathToFileURL } from "node:url";

const USER_AGENT = "ChatBuddyBot/1.0";
const CACHE_FILE = "site-cache.json";
const SKIP_FILES = /\.(pdf|jpe?g|png|gif|webp|svg|ico|mp4|mov|mp3|wav|zip|css|js|json|xml|txt)$/i;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchText(url, accept = "text/html") {
  const res = await fetch(url, {
    headers: { "user-agent": USER_AGENT, accept },
    redirect: "follow",
    signal: AbortSignal.timeout(15000),
  });
  return res;
}

// ---- robots.txt: pages the owner asked bots not to read, and sitemap links ----
async function readRobots(origin) {
  const result = { disallowed: [], sitemaps: [] };
  try {
    const res = await fetchText(new URL("/robots.txt", origin), "text/plain");
    if (!res.ok) return result;
    let appliesToUs = false;
    for (const rawLine of (await res.text()).split(/\r?\n/)) {
      const line = rawLine.split("#")[0].trim();
      const colon = line.indexOf(":");
      if (colon === -1) continue;
      const key = line.slice(0, colon).trim().toLowerCase();
      const value = line.slice(colon + 1).trim();
      if (key === "user-agent") appliesToUs = value === "*";
      else if (appliesToUs && key === "disallow" && value) result.disallowed.push(value);
      else if (key === "sitemap" && value) result.sitemaps.push(value);
    }
  } catch {
    // no robots.txt: nothing disallowed
  }
  return result;
}

// ---- Turn a link into a clean, comparable URL (or null to skip it) ----
function normalizeLink(href, pageUrl, siteHost) {
  let url;
  try {
    url = new URL(href, pageUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null; // mailto:, tel:, etc.
  if (url.hostname.replace(/^www\./, "") !== siteHost) return null;       // other websites
  if (SKIP_FILES.test(url.pathname)) return null;                         // images, PDFs, ...
  url.hash = "";
  url.search = ""; // query strings often create endless duplicate pages
  if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, "");
  return url.href;
}

// ---- Sitemaps: collect every page URL (follows sitemap indexes) ----
async function readSitemaps(sitemapUrls, siteHost, limit) {
  const pages = [];
  const seenMaps = new Set();
  const toVisit = [...sitemapUrls];
  while (toVisit.length && seenMaps.size < 50 && pages.length < limit) {
    const mapUrl = toVisit.shift();
    if (seenMaps.has(mapUrl)) continue;
    seenMaps.add(mapUrl);
    try {
      const res = await fetchText(mapUrl, "application/xml,text/xml");
      if (!res.ok) continue;
      const $ = cheerio.load(await res.text(), { xmlMode: true });
      $("sitemap > loc").each((_, el) => toVisit.push($(el).text().trim()));
      $("url > loc").each((_, el) => {
        const link = normalizeLink($(el).text().trim(), mapUrl, siteHost);
        if (link) pages.push(link);
      });
    } catch (err) {
      console.warn(`  ✗ sitemap ${mapUrl}: ${err.message}`);
    }
  }
  return pages;
}

// ---- Product data published as JSON-LD (schema.org) ----
const AVAILABILITY = {
  InStock: "in stock",
  OutOfStock: "out of stock",
  BackOrder: "available to order (back-order)",
  PreOrder: "pre-order",
  PreSale: "pre-sale",
  MadeToOrder: "made to order",
  LimitedAvailability: "limited stock",
  SoldOut: "sold out",
  Discontinued: "discontinued",
};

function readProducts($) {
  const products = [];
  const visit = (node) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach(visit);
    if (node["@graph"]) visit(node["@graph"]);
    const type = [].concat(node["@type"] || []);
    if (type.includes("Product") && node.name) {
      const offer = [].concat(node.offers || [])[0] || {};
      const price = offer.price ?? offer.lowPrice;
      const availability = String(offer.availability || "").split("/").pop();
      products.push({
        name: String(node.name),
        description: String(node.description || ""),
        sku: node.sku ? String(node.sku) : "",
        brand: typeof node.brand === "object" ? node.brand?.name || "" : String(node.brand || ""),
        price: price != null ? `${price} ${offer.priceCurrency || ""}`.trim() : "",
        availability: AVAILABILITY[availability] || availability,
      });
    }
  };
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      visit(JSON.parse($(el).text()));
    } catch {
      // badly formed JSON-LD: skip it
    }
  });
  return products;
}

function describeProduct(p) {
  return [
    `Product: ${p.name}`,
    p.price && `Price: ${p.price}`,
    p.availability && `Availability: ${p.availability}`,
    p.brand && `Brand: ${p.brand}`,
    p.sku && `SKU: ${p.sku}`,
    p.description && `Description: ${p.description}`,
  ]
    .filter(Boolean)
    .join("\n");
}

// ---- Pull readable text out of a page's HTML ----
function extractText($, keepNavAndFooter) {
  $("script, style, noscript, svg, iframe, template, form").remove();
  // Menus and footers repeat on every page. Keep them once (home page) for
  // contact details, drop them elsewhere to save tokens.
  if (!keepNavAndFooter) $("nav, footer").remove();

  // Put line breaks after block elements so words don't run together
  $("p, div, li, h1, h2, h3, h4, h5, h6, br, tr, section, article, header, footer, blockquote").append("\n");
  $("a, span, td, th, strong, em, b, i, label, button").append(" ");

  return $("body")
    .text()
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line && !/^loading\b.*…?$/i.test(line)) // "Loading product details…"
    .join("\n");
}

// ---- Visit the site, a few pages at a time ----
export async function crawlSite(
  startUrl,
  {
    maxPages = Number(process.env.MAX_PAGES) || 3000,
    maxCharsPerPage = 12000,
    maxTotalChars = 20_000_000,
    concurrency = 4,
    delayMs = 250, // per worker, between requests: be polite
  } = {},
) {
  const start = new URL(startUrl);
  const siteHost = start.hostname.replace(/^www\./, "");
  const { disallowed, sitemaps } = await readRobots(start.origin);
  const blocked = (url) => disallowed.some((path) => new URL(url).pathname.startsWith(path));

  const home = normalizeLink(start.href, start.href, siteHost);
  const fromSitemap = await readSitemaps(
    sitemaps.length ? sitemaps : [new URL("/sitemap.xml", start.origin).href],
    siteHost,
    maxPages * 2,
  );
  const queue = [home, ...fromSitemap.filter((u) => u !== home)];
  const seen = new Set(queue);
  const pages = [];
  const doneUrls = new Set();
  let totalChars = 0;
  let products = 0;

  console.log(`Crawling ${start.href}: ${fromSitemap.length} pages in the sitemap, up to ${maxPages} pages…`);

  async function visit(url) {
    if (blocked(url)) return;
    const res = await fetchText(url);
    const type = res.headers.get("content-type") || "";
    if (!res.ok || !type.includes("text/html")) return;

    const finalUrl = normalizeLink(res.url, res.url, siteHost) || res.url;
    if (doneUrls.has(finalUrl)) return; // redirect to a page we already have
    doneUrls.add(finalUrl);

    const $ = cheerio.load(await res.text());

    // Queue this page's links BEFORE we strip the menus out (finds pages missing from the sitemap)
    $("a[href]").each((_, a) => {
      const next = normalizeLink($(a).attr("href"), res.url, siteHost);
      if (next && !seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    });

    const title = $("title").first().text().trim() || finalUrl;
    const found = readProducts($);
    const productText = found.map(describeProduct).join("\n\n");
    const pageText = extractText($, finalUrl === home);
    const text = [productText, pageText].filter(Boolean).join("\n\n").slice(0, maxCharsPerPage);
    if (text.length < 40) return; // empty or script-only page

    pages.push({ url: finalUrl, title, text, ...(found.length && { products: found }) });
    totalChars += text.length;
    products += found.length;
    if (pages.length % 25 === 0) console.log(`  … ${pages.length} pages (${products} products)`);
  }

  let busy = 0; // workers mid-page: they may still add links to the queue
  async function worker() {
    while (pages.length < maxPages && totalChars < maxTotalChars) {
      if (!queue.length) {
        if (!busy) return;
        await sleep(100);
        continue;
      }
      const url = queue.shift();
      busy++;
      try {
        await visit(url);
      } catch (err) {
        console.warn(`  ✗ ${url}: ${err.message}`);
      } finally {
        busy--;
      }
      await sleep(delayMs);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));

  // Home page first, then in a stable order so the cached prompt stays identical between runs
  pages.sort((a, b) => (a.url === home ? -1 : b.url === home ? 1 : a.url.localeCompare(b.url)));
  console.log(`Done: ${pages.length} pages, ${products} products, ${totalChars} characters.`);
  return { siteUrl: start.href, crawledAt: new Date().toISOString(), pages };
}

// ---- Use the saved copy if it's recent, otherwise crawl again ----
export async function loadOrCrawl(siteUrl, { maxAgeHours = 24, force = false } = {}) {
  if (!force) {
    try {
      const cached = JSON.parse(await fs.readFile(CACHE_FILE, "utf8"));
      const ageHours = (Date.now() - new Date(cached.crawledAt)) / 36e5;
      if (cached.siteUrl === new URL(siteUrl).href && ageHours < maxAgeHours && cached.pages.length) {
        console.log(`Using cached copy of ${siteUrl} (${cached.pages.length} pages, ${ageHours.toFixed(1)}h old).`);
        return cached;
      }
    } catch {
      // no cache yet
    }
  }
  const site = await crawlSite(siteUrl);
  await fs.writeFile(CACHE_FILE, JSON.stringify(site, null, 2));
  return site;
}

// Running "node crawler.js" directly forces a fresh crawl
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const siteUrl = process.env.SITE_URL || "https://www.duniate.org";
  await loadOrCrawl(siteUrl, { force: true });
}
