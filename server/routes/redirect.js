import { isValidShortcode } from "../lib/base62.js";
import { RESERVED_KEYWORDS } from "../lib/keywords.js";
import { resolveLink } from "../lib/links.js";
import { enqueueClick } from "../lib/queue.js";
import { getRedis, linkKey } from "../lib/redis.js";
import { sendSpa } from "../lib/spa.js";

// Serves GET /:shortcode. Live links get a temporary redirect (307 — same
// browser behavior as 302 for GET traffic, which is all a short link sees).
// Expired links bounce to the SPA's /expired/:shortcode page; missing links
// get the SPA at 404 so the "not found" route renders at the original URL.
export async function shortcodeHandler(req, res, next) {
  try {
    const { shortcode } = req.params;

    if (!isValidShortcode(shortcode) || RESERVED_KEYWORDS.has(shortcode)) {
      // Not a short link (static asset, reserved word, client route…). Let the
      // static/SPA layers handle it.
      return next();
    }

    const referrer = req.headers.referer ?? undefined;
    // On Vercel/Cloudflare an edge proxy injects a geo header; locally there is
    // no cheap equivalent, so clicks simply record an unknown country.
    const country =
      req.headers["x-vercel-ip-country"] ?? req.headers["cf-ipcountry"] ?? undefined;

    const redis = getRedis();
    const cached = await redis.get(linkKey(shortcode));
    if (cached) {
      await enqueueClick({ shortcode, referrer, country });
      return res.redirect(307, cached);
    }

    const lookup = await resolveLink(shortcode);
    if (lookup.state === "missing") {
      return sendSpa(res, { status: 404 });
    }

    if (lookup.state === "live") {
      // Cache miss while the link is still live (e.g. Redis restarted). Heal the
      // cache with the remaining TTL instead of sending every click to Postgres.
      await redis.set(linkKey(shortcode), lookup.link.long_url, "EX", lookup.ttlSeconds);
      await enqueueClick({ shortcode, referrer, country });
      return res.redirect(307, lookup.link.long_url);
    }

    return res.redirect(307, `/expired/${shortcode}`);
  } catch (err) {
    next(err);
  }
}