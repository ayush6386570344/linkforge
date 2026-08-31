import { pool } from "./db.js";
import { getLinkByShortcode } from "./links.js";

// Bucket clicks by hour for fresh links and by day once the link is older
// than three days, so the chart stays readable over time.
function pickGranularity(createdAt) {
  const ageMs = Date.now() - createdAt.getTime();
  return ageMs <= 72 * 60 * 60 * 1000 ? "hour" : "day";
}

function truncateTo(d, granularity) {
  const t = new Date(d);
  if (granularity === "day") {
    t.setUTCHours(0, 0, 0, 0);
  } else {
    t.setUTCMinutes(0, 0, 0);
  }
  return t;
}

function fillBuckets(rows, granularity, from) {
  const counts = new Map();
  for (const row of rows) {
    counts.set(truncateTo(row.bucket, granularity).toISOString(), Number(row.count));
  }

  const out = [];
  const stepMs = granularity === "hour" ? 3600_000 : 86_400_000;
  const end = truncateTo(new Date(), granularity).getTime();
  let cursor = truncateTo(from, granularity).getTime();
  while (cursor <= end) {
    const iso = new Date(cursor).toISOString();
    out.push({ bucket: iso, count: counts.get(iso) ?? 0 });
    cursor += stepMs;
  }
  return out;
}

export async function getLinkStats(shortcode) {
  const link = await getLinkByShortcode(shortcode);
  if (!link) return null;
  return buildStats(link);
}

async function buildStats(link) {
  const granularity = pickGranularity(link.created_at);

  // date_trunc's field argument can't be a bind parameter; it comes from a
  // fixed whitelist above, never from user input.
  const seriesRes = await pool.query(
    `SELECT date_trunc('${granularity}', clicked_at) AS bucket, count(*) AS count
     FROM clicks WHERE link_id = $1 GROUP BY 1 ORDER BY 1`,
    [link.id]
  );

  // Collapse referrer URLs to their hostname so the same site isn't split
  // across paths; empty referrers are direct traffic.
  const referrerRes = await pool.query(
    `SELECT coalesce(nullif(substring(referrer from '^[a-z]+://([^/?#]+)'), ''), 'Direct') AS name,
            count(*) AS count
     FROM clicks WHERE link_id = $1
     GROUP BY 1 ORDER BY count(*) DESC LIMIT 5`,
    [link.id]
  );

  const countryRes = await pool.query(
    `SELECT coalesce(country, '??') AS name, count(*) AS count
     FROM clicks WHERE link_id = $1
     GROUP BY 1 ORDER BY count(*) DESC LIMIT 10`,
    [link.id]
  );

  return {
    link: {
      shortcode: link.shortcode,
      longUrl: link.long_url,
      isCustomKeyword: link.is_custom_keyword,
      createdAt: link.created_at.toISOString(),
      expiresAt: link.expires_at.toISOString(),
      expired: link.expires_at.getTime() <= Date.now(),
      clickCount: link.click_count,
    },
    granularity,
    clicksOverTime: fillBuckets(seriesRes.rows, granularity, link.created_at),
    topReferrers: referrerRes.rows.map((r) => ({ name: r.name, count: Number(r.count) })),
    countries: countryRes.rows.map((r) => ({ name: r.name, count: Number(r.count) })),
  };
}