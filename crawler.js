// =========================================================
// CRAWLER: reads a website and turns its pages into plain text
// that the AI can answer from.
//
//   npm run crawl   -> re-reads the site now (ignores the cache)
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

// ---- robots.txt: respect pages the site owner asked bots not to read ----
async function getDisallowedPaths(origin) {
  try {
    const res = await fetch(new URL("/robots.txt", origin), {
      headers: { "user-agent": USER_AGENT },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const disallowed = [];
    let appliesToUs = false;
    for (const rawLine of (await res.text()).split(/\r?\n/)) {
      const line = rawLine.split("#")[0].trim();
      const colon = line.indexOf(":");
      if (colon === -1) continue;
      const key = line.slice(0, colon).trim().toLowerCase();
      const value = line.slice(colon + 1).trim();
      if (key === "user-agent") appliesToUs = value === "*";
      else if (appliesToUs && key === "disallow" && value) disallowed.push(value);
    }
    return disallowed;
  } catch {
    return [];
  }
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
    .filter(Boolean)
    .join("\n");
}

// ---- Visit the site page by page, following its own links ----
export async function crawlSite(
  startUrl,
  { maxPages = 30, maxCharsPerPage = 12000, maxTotalChars = 200000 } = {},
) {
  const start = new URL(startUrl);
  const siteHost = start.hostname.replace(/^www\./, "");
  const disallowed = await getDisallowedPaths(start.origin);

  const queue = [normalizeLink(start.href, start.href, siteHost)];
  const seen = new Set(queue);
  const pages = [];
  let totalChars = 0;

  console.log(`Crawling ${start.href} (up to ${maxPages} pages)…`);

  while (queue.length && pages.length < maxPages && totalChars < maxTotalChars) {
    const url = queue.shift();
    if (disallowed.some((path) => new URL(url).pathname.startsWith(path))) continue;

    try {
      const res = await fetch(url, {
        headers: { "user-agent": USER_AGENT, accept: "text/html" },
        redirect: "follow",
        signal: AbortSignal.timeout(15000),
      });
      const type = res.headers.get("content-type") || "";
      if (!res.ok || !type.includes("text/html")) continue;

      const finalUrl = normalizeLink(res.url, res.url, siteHost) || res.url;
      if (finalUrl !== url && pages.some((p) => p.url === finalUrl)) continue; // redirect to a page we have

      const $ = cheerio.load(await res.text());

      // Queue this page's links BEFORE we strip the menus out
      $("a[href]").each((_, a) => {
        const next = normalizeLink($(a).attr("href"), res.url, siteHost);
        if (next && !seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      });

      const title = $("title").first().text().trim() || finalUrl;
      const text = extractText($, pages.length === 0).slice(0, maxCharsPerPage);
      if (text.length < 40) continue; // empty or script-only page

      pages.push({ url: finalUrl, title, text });
      totalChars += text.length;
      console.log(`  ✓ ${finalUrl}  (${text.length} chars)`);

      await sleep(300); // be polite: don't hammer the site
    } catch (err) {
      console.warn(`  ✗ ${url}: ${err.message}`);
    }
  }

  console.log(`Done: ${pages.length} pages, ${totalChars} characters.`);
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

// ---- Format the pages for the AI ----
export function buildSiteContext(site) {
  return site.pages
    .map((p) => `<page url="${p.url}" title="${p.title.replace(/"/g, "'")}">\n${p.text}\n</page>`)
    .join("\n\n");
}

// Running "node crawler.js" directly forces a fresh crawl
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const siteUrl = process.env.SITE_URL || "https://www.duniate.org";
  await loadOrCrawl(siteUrl, { force: true });
}
