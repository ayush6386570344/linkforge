-- links: one row per created short link.
-- Rows are kept forever so analytics survive after the Redis key expires.
CREATE TABLE IF NOT EXISTS links (
  id BIGSERIAL PRIMARY KEY,
  shortcode VARCHAR(16) UNIQUE NOT NULL,
  long_url TEXT NOT NULL,
  is_custom_keyword BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  click_count INTEGER NOT NULL DEFAULT 0
);

-- clicks: raw click events, written by the background worker (not on the hot path)
CREATE TABLE IF NOT EXISTS clicks (
  id BIGSERIAL PRIMARY KEY,
  link_id BIGINT NOT NULL REFERENCES links(id),
  clicked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  referrer TEXT,
  country VARCHAR(2)
);

CREATE INDEX IF NOT EXISTS idx_clicks_link_id ON clicks(link_id);
CREATE INDEX IF NOT EXISTS idx_links_shortcode ON links(shortcode);
