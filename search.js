// =========================================================
// SEARCH: finds the parts of the website that answer a question.
//
// Big sites are far too large to send to the AI in full, so pages are
// split into small chunks and ranked with BM25 (the classic keyword
// ranking search engines use). Only the best chunks go to the AI.
// No extra services or paid embeddings needed.
// =========================================================

const CHUNK_CHARS = 1500;
const STOPWORDS = new Set(
  ("a an and are as at be but by can do does for from have how i in is it its me my of on or our so that the " +
    "their them there they this to was we what when where which who why will with you your").split(" "),
);

// Lowercase, drop accents, split into words, and trim simple plural endings
export function tokenize(text) {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9₦$£€]+/)
    .filter((w) => w && !STOPWORDS.has(w))
    .map((w) => (w.length > 4 && w.endsWith("ies") ? w.slice(0, -3) + "y" : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w));
}

// Split a page into chunks on line breaks, keeping the title with every chunk
function chunkPage(page) {
  const chunks = [];
  let current = "";
  for (const line of page.text.split("\n")) {
    if (current && current.length + line.length > CHUNK_CHARS) {
      chunks.push(current);
      current = "";
    }
    current += (current ? "\n" : "") + line;
  }
  if (current) chunks.push(current);
  return chunks.map((text) => ({ url: page.url, title: page.title, text }));
}

export function buildIndex(pages) {
  const chunks = pages.flatMap(chunkPage);
  const docFreq = new Map();
  const docs = chunks.map((chunk) => {
    // The title counts twice: it says what the page is about
    const terms = tokenize(`${chunk.title} ${chunk.title} ${chunk.text}`);
    const counts = new Map();
    for (const t of terms) counts.set(t, (counts.get(t) || 0) + 1);
    for (const t of counts.keys()) docFreq.set(t, (docFreq.get(t) || 0) + 1);
    return { chunk, counts, length: terms.length };
  });
  const avgLength = docs.reduce((sum, d) => sum + d.length, 0) / (docs.length || 1);

  // BM25 score of every chunk for the query; returns the best k
  function search(query, k = 8) {
    const terms = [...new Set(tokenize(query))];
    if (!terms.length) return [];
    const k1 = 1.4;
    const b = 0.75;
    const scored = [];
    for (const d of docs) {
      let score = 0;
      for (const t of terms) {
        const tf = d.counts.get(t);
        if (!tf) continue;
        const df = docFreq.get(t);
        const idf = Math.log(1 + (docs.length - df + 0.5) / (df + 0.5));
        score += idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * d.length) / avgLength)));
      }
      if (score > 0) scored.push({ score, chunk: d.chunk });
    }
    scored.sort((x, y) => y.score - x.score);
    // At most 2 chunks from one page, so results cover several pages
    const perPage = new Map();
    const results = [];
    for (const { chunk } of scored) {
      const n = perPage.get(chunk.url) || 0;
      if (n >= 2) continue;
      perPage.set(chunk.url, n + 1);
      results.push(chunk);
      if (results.length === k) break;
    }
    return results;
  }

  return { search, chunkCount: chunks.length };
}
