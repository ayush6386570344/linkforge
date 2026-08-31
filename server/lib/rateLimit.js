import { getRedis } from "./redis.js";

// Fixed-window rate limit: at most WINDOW_LIMIT requests per IP inside a
// WINDOW_SECONDS window; tripping it sets a cooldown during which every
// request is rejected immediately.
//
// Known trade-off: a fixed window allows burst traffic of up to 2x the limit
// around window boundaries (e.g. LIMIT requests in the last second of one
// window plus LIMIT more in the first second of the next). A sliding-window
// log (Redis sorted set with timestamp scores, ZREMRANGEBYSCORE + ZCARD) or a
// token bucket would smooth this out — a natural extension if this ever needs
// stricter fairness.
const WINDOW_SECONDS = 5;
const WINDOW_LIMIT = 40;
const COOLDOWN_SECONDS = 60;

export async function checkRateLimit(ip) {
  const redis = getRedis();
  const blockedKey = `blocked:${ip}`;

  if (await redis.exists(blockedKey)) {
    return false;
  }

  const key = `ratelimit:${ip}`;
  const count = await redis.incr(key);
  if (count === 1) {
    await redis.expire(key, WINDOW_SECONDS);
  }
  if (count > WINDOW_LIMIT) {
    await redis.set(blockedKey, "1", "EX", COOLDOWN_SECONDS);
    return false;
  }
  return true;
}

// The app is expected to sit behind a single trusted proxy (or none, locally).
// We take only the first entry of x-forwarded-for: anything beyond it is
// client-supplied and trivially spoofable if the header were trusted blindly.
export function getClientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return req.headers["x-real-ip"]?.trim() || req.ip || "unknown";
}