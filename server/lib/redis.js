import Redis from "ioredis";

import { REDIS_URL } from "./config.js";

const globalForRedis = globalThis;

function createClient() {
  return new Redis(REDIS_URL, {
    lazyConnect: true,
    maxRetriesPerRequest: 2,
  });
}

export function getRedis() {
  if (!globalForRedis.redis) {
    globalForRedis.redis = createClient();
  }
  return globalForRedis.redis;
}

export function linkKey(shortcode) {
  return `link:${shortcode}`;
}