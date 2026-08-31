import { Queue } from "bullmq";

import { REDIS_URL } from "./config.js";

function redisConnection() {
  const url = new URL(REDIS_URL);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    ...(url.password && { password: url.password }),
    ...(url.username && url.username !== "default" && { username: url.username }),
    // Cloud providers like Upstash use rediss:// URLs; ioredis would pick up
    // TLS from the scheme, but this hand-built connection object needs it
    // spelled out.
    ...(url.protocol === "rediss:" && { tls: { rejectUnauthorized: false } }),
    // Required by BullMQ: blocking commands must not fail on connection drops.
    maxRetriesPerRequest: null,
  };
}

const globalForQueue = globalThis;

// Lazily instantiated so importing this module never opens a Redis connection
// at import time. BullMQ gets its own connection rather than sharing the cache
// client, because it relies on blocking commands.
export function getClickQueue() {
  if (!globalForQueue.clickQueue) {
    globalForQueue.clickQueue = new Queue("clicks", {
      connection: redisConnection(),
    });
  }
  return globalForQueue.clickQueue;
}

export async function enqueueClick(job) {
  await getClickQueue().add("click", job, {
    attempts: 3,
    backoff: { type: "exponential", delay: 1000 },
    removeOnComplete: 1000,
    removeOnFail: 5000,
  });
}