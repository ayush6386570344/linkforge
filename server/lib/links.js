import { base62Encode } from "./base62.js";
import { pool } from "./db.js";

export class KeywordTakenError extends Error {
  constructor(keyword) {
    super(`Custom keyword "${keyword}" is already taken.`);
  }
}

function isUniqueViolation(err) {
  return (
    typeof err === "object" &&
    err !== null &&
    err.code === "23505"
  );
}

// Counter-based shortcode generation: pull a guaranteed-unique integer from
// the links id sequence, then base62-encode it. No collision check needed by
// construction.
//
// Known trade-off: sequential ids make shortcodes guessable/enumerable
// (1 -> "1", 12345 -> "3d7"). That is acceptable for a public no-auth tool,
// since "security" here is obscurity of the shortcode only. Prefixing the
// counter with a per-deployment random offset (or XOR-ing it with a secret)
// would break enumeration without changing anything else.
export async function createCounterLink({ longUrl, expiresAt }) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const idRes = await pool.query(
      "SELECT nextval(pg_get_serial_sequence('links', 'id')) AS nextval"
    );
    const id = BigInt(idRes.rows[0].nextval);
    const shortcode = base62Encode(id);
    try {
      return await insertLink({ id, shortcode, longUrl, expiresAt, isCustomKeyword: false });
    } catch (err) {
      // A custom keyword may have claimed the code this counter value maps to.
      // Pull a fresh sequence value and try again.
      if (!isUniqueViolation(err)) throw err;
    }
  }
  throw new Error("Could not allocate a unique shortcode.");
}

export async function createCustomKeywordLink({ keyword, longUrl, expiresAt }) {
  try {
    return await insertLink({
      id: null,
      shortcode: keyword,
      longUrl,
      expiresAt,
      isCustomKeyword: true,
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw new KeywordTakenError(keyword);
    throw err;
  }
}

async function insertLink({ id, shortcode, longUrl, expiresAt, isCustomKeyword }) {
  const res = await pool.query(
    `INSERT INTO links (id, shortcode, long_url, is_custom_keyword, expires_at)
     VALUES (coalesce($1, nextval(pg_get_serial_sequence('links', 'id'))), $2, $3, $4, $5)
     RETURNING *`,
    [
      id === null ? null : id.toString(),
      shortcode,
      longUrl,
      isCustomKeyword,
      expiresAt,
    ]
  );
  return res.rows[0];
}

export async function getLinkByShortcode(shortcode) {
  const res = await pool.query("SELECT * FROM links WHERE shortcode = $1", [
    shortcode,
  ]);
  return res.rows[0] ?? null;
}

export async function resolveLink(shortcode) {
  const link = await getLinkByShortcode(shortcode);
  if (!link) return { state: "missing" };

  const remainingMs = link.expires_at.getTime() - Date.now();
  if (remainingMs <= 0) return { state: "expired", link };

  return {
    state: "live",
    link,
    ttlSeconds: Math.max(1, Math.round(remainingMs / 1000)),
  };
}

export async function shortcodeExists(shortcode) {
  const res = await pool.query(
    "SELECT 1 FROM links WHERE shortcode = $1 LIMIT 1",
    [shortcode]
  );
  return res.rowCount === 1;
}