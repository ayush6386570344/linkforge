# LinkForge (JavaScript edition)

A no-login URL shortener with public per-link analytics — rewritten from the
TypeScript/Next.js original as plain JavaScript: an **Express** API and
**React** single-page app. Paste a URL, optionally pick an expiry and a custom
keyword, and get back a short link, a QR code, and a live stats page. Think
mini-Bitly: access to a link's analytics is gated only by knowing its shortcode
— no accounts by design.

## Features

- **Instant short links** — default expiry of 24 hours, configurable from 1 hour to 1 year
- **Custom keywords** — claim `linkforge.app/my-launch` (3–20 chars, letters/numbers/hyphens)
- **Public analytics** — clicks over time, top referrers, country breakdown; survives link expiry
- **QR codes** — generated server-side on creation, returned as a data URL
- **Fast redirects** — served from Redis with a Postgres fallback; click logging is fully async

## Architecture

```
                 ┌──────────────────────┐
  POST /api/shorten ─▶ Redis SET (TTL) ─┐│
         │            Postgres insert   ││  hot path: Redis GET → 307
         ▼                              ▼▼
   BullMQ queue  ◀──  GET /:shortcode ──┘
         │                  │ miss
         ▼                  ▼
   click worker ──▶  Postgres lookup
   INSERT clicks     (live → heal cache + redirect,
   UPDATE counters    expired → SPA /expired/:code,
                      missing → SPA 404 page)
```

- **Redis** is the hot-path `shortcode → longUrl` store. Keys carry the link's TTL, so an
  expired link stops resolving the moment its key lapses — no cleanup job involved.
- **Postgres** is the durable record: one `links` row per short link (kept forever for
  stats history) and raw `clicks` written by the worker.
- **BullMQ worker** is a separate Node process that consumes click events, so a database
  write never sits between a visitor and their redirect. The redirect handler only waits
  for the enqueue (a single fast Redis roundtrip), never for the insert.

## Tech stack

Node.js · Express · React (Vite) · React Router · Tailwind CSS · PostgreSQL (`pg`) ·
Redis (`ioredis`) · BullMQ · Recharts · `qrcode`

## Getting started

Prerequisites: Node 20.9+, a running Postgres, and a running Redis.

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# then edit DATABASE_URL / REDIS_URL / APP_URL to match your setup

# 3. Create tables (idempotent)
npm run db:init

# 4. Run the web app
npm run dev

# 5. In a second terminal, run the click worker
npm run worker        # or: npm run worker:dev (watch mode)
```

The app and the worker are **two separate processes** sharing one Redis: the Express
server enqueues click events; the worker drains the queue into Postgres. If the worker is
down, redirects keep working — jobs simply wait in the queue until it comes back.

In development `npm run dev` mounts Vite's middleware inside Express, so there is a single
origin (`http://localhost:3000`): the API, the React app (with HMR), and the redirect
handler all live on the same host — no proxy, no CORS.

### Production

```bash
npm run build:client   # builds the React app into client/dist
npm start              # NODE_ENV=production: Express serves the API + static app
npm run worker         # click worker, same as dev
```

### Environment variables

| Variable       | Purpose                                                            |
| -------------- | ------------------------------------------------------------------ |
| `PORT`         | TCP port the Express server listens on (default `3000`)             |
| `DATABASE_URL` | Postgres connection string                                          |
| `PG_SCHEMA`    | Schema holding the LinkForge tables (default `public`)              |
| `REDIS_URL`    | Redis used for the link cache, rate limiting, and the BullMQ queue  |
| `APP_URL`      | Public origin, used to build short URLs and reject self-referencing targets |

## API

| Route                 | Description                                                                             |
| --------------------- | --------------------------------------------------------------------------------------- |
| `POST /api/shorten`   | Body `{ longUrl, expiryHours?, customKeyword? }` → `{ shortUrl, expiresAt, statsUrl, qrCodeDataUrl }` |
| `GET /:shortcode`     | Redirects to the target (temporary 307); live links go straight to Redis                 |
| `GET /api/stats/:shortcode` | Click count, time series, top referrers, countries — public by design                  |
| `GET /stats/:shortcode`     | Analytics dashboard (Recharts) — served by the React SPA                               |

Rate limiting: 40 requests per IP per 5-second window on `POST /api/shorten`; tripping it
sets a 60-second cooldown that rejects requests immediately with `429`.

## Design decisions

**Counter-based base62 codes instead of random codes + collision retry.**
Each link's id comes from a Postgres sequence, and the shortcode is just that integer
base62-encoded (`1 → "1"`, `12345 → "3d7"`). Uniqueness is guaranteed by construction, so
there is no read-modify-write race and no retry loop on collisions. The trade-off is that
sequential ids are enumerable — acceptable for a public tool whose links are meant to be
shared anyway (the shortcode was never a secret).

**Redis TTL instead of a cleanup cron.**
Expiry lives on the Redis key itself, so the Redis expiry subsystem does the work for free.
The Postgres row is deliberately *not* deleted when the Redis key lapses: analytics must
survive expiry, so "expired" means only "no longer redirects", and the redirect handler
consults Postgres to distinguish an expired link from an unknown one.

**Single-origin SPA, shortcodes owned by the server.**
The React app handles `/`, `/stats/:shortcode`, and `/expired/:shortcode`; Express owns
`/api/*` and every other single-segment GET (a candidate short link), so a redirect never
waits on client JavaScript. Expired links get a 307 to the SPA's expired page; missing
links get the SPA back at the original URL with a `404` status. Custom keywords collide
with client routes only if hand-picked, so reserved words (`stats`, `expired`,
`not-found`, …) are rejected at creation time.

**Fixed-window rate limiting vs. sliding window.**
The limiter is a Redis `INCR` counter with a 5-second expiry; tripping it sets a blocked
key with a 60-second cooldown — two commands on the hot path and trivially correct. Its
known weakness is edge bursting (up to 2× the limit across a window boundary), the right
cost/accuracy trade-off for protecting a form endpoint from abuse.

Redirects use a temporary redirect (307), and stats pages are intentionally unauthenticated,
matching the product's threat model: knowing the shortcode *is* the capability.