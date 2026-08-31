export const KEYWORD_PATTERN = /^[a-zA-Z0-9-]{3,20}$/;

// Words that collide with this app's own routes or common infrastructure
// paths. "stats", "expired", and "not-found" are SPA routes; the rest are
// infrastructure or reserved product terms.
export const RESERVED_KEYWORDS = new Set([
  "api",
  "stats",
  "expired",
  "not-found",
  "admin",
  "linkforge",
  "login",
  "logout",
  "signup",
  "account",
  "settings",
  "dashboard",
  "about",
  "help",
  "support",
  "terms",
  "privacy",
  "static",
  "assets",
  "public",
  "worker",
  "health",
  "_next",
  "favicon.ico",
  "robots.txt",
  "sitemap.xml",
]);

export function normalizeKeyword(raw) {
  return raw.trim().toLowerCase();
}

const INVALID_PATTERN =
  "Custom keyword must be 3-20 characters using only letters, numbers, and hyphens.";

export function validateCustomKeyword(raw) {
  const keyword = normalizeKeyword(raw);
  if (!KEYWORD_PATTERN.test(keyword)) {
    return { ok: false, reason: INVALID_PATTERN };
  }
  if (RESERVED_KEYWORDS.has(keyword)) {
    return { ok: false, reason: `"${keyword}" is a reserved word.` };
  }
  return { ok: true, keyword };
}