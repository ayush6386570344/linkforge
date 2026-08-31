import "dotenv/config";

import Redis from "ioredis";
import { Worker } from "bullmq";

import { REDIS_URL } from "./lib/config.js";
import { pool } from "./lib/db.js";

const connection = new Redis(REDIS_URL, {
  // Required by BullMQ: blocking commands must not fail on connection drops.
  maxRetriesPerRequest: null,
});

const worker = new Worker(
  "clicks",
  async (job) => {
    const { shortcode, referrer, country } = job.data;

    const linkRes = await pool.query("SELECT id FROM links WHERE shortcode = $1", [
      shortcode,
    ]);
    const link = linkRes.rows[0];
    if (!link) {
      // The link row is gone; nothing to attribute the click to.
      return;
    }

    await pool.query(
      "INSERT INTO clicks (link_id, referrer, country) VALUES ($1, $2, $3)",
      [link.id, referrer ?? null, country ?? null]
    );
    await pool.query(
      "UPDATE links SET click_count = click_count + 1 WHERE id = $1",
      [link.id]
    );
  },
  {
    connection,
    concurrency: 10,
  }
);

worker.on("completed", (job) => {
  console.log(`[clickWorker] recorded click for /${job.data.shortcode}`);
});

worker.on("failed", (job, err) => {
  console.error(`[clickWorker] job ${job?.id ?? "?"} failed: ${err.message}`);
});

async function shutdown() {
  console.log("[clickWorker] shutting down…");
  await worker.close();
  connection.disconnect();
  await pool.end();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

console.log("[clickWorker] listening on queue 'clicks'");