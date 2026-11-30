// =========================================================
// RATE LIMITER: stops one visitor (one IP address) from hammering a route.
//
//   const formLimit = rateLimit({ max: 5, windowMs: 10 * 60_000 });
//   app.post("/api/thing", formLimit, (req, res) => { ... });
//
// Each limiter has its OWN counter, so using the contact form doesn't
// use up someone's newsletter attempts. Old entries are cleaned up,
// so memory doesn't grow forever.
//
// It also sends standard headers so well-behaved clients know the rules:
//   RateLimit-Limit / RateLimit-Remaining, and Retry-After when blocked.
//
// Note: counters live in this server's memory. On Vercel each running
// copy has its own counters and they reset when it goes to sleep; fine
// for spam control. For hard guarantees (e.g. a paid AI budget) also use
// a shared store like Redis, or a daily cap.
// =========================================================

export function rateLimit({ max, windowMs, message = "Too many requests. Please try again in a few minutes.", key = (req) => req.ip }) {
  const hits = new Map(); // ip -> [timestamps of recent requests]

  // Every window, forget visitors who've gone quiet
  setInterval(() => {
    const now = Date.now();
    for (const [k, times] of hits) if (now - times.at(-1) > windowMs) hits.delete(k);
  }, windowMs).unref(); // .unref(): don't keep the program alive just for this timer

  return function rateLimitMiddleware(req, res, next) {
    const now = Date.now();
    const k = key(req) || "unknown";
    const times = (hits.get(k) || []).filter((t) => now - t < windowMs);
    times.push(now);
    hits.set(k, times);

    res.set("RateLimit-Limit", String(max));
    res.set("RateLimit-Remaining", String(Math.max(0, max - times.length)));
    if (times.length > max) {
      res.set("Retry-After", String(Math.ceil((windowMs - (now - times[0])) / 1000))); // seconds until a slot frees up
      return res.status(429).json({ error: message });
    }
    next();
  };
}

// Turn "the request body was broken / too big" into the right answer
// (400 / 413) instead of a generic 500 "server error".
export function bodyErrors(err, req, res, next) {
  if (err?.type === "entity.parse.failed") return res.status(400).json({ error: "That request wasn't valid JSON." });
  if (err?.type === "entity.too.large") return res.status(413).json({ error: "That request is too large." });
  next(err);
}
