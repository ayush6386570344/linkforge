export const PORT = Number(process.env.PORT || 3000);
export const DATABASE_URL = requireEnv("DATABASE_URL");
export const PG_SCHEMA = process.env.PG_SCHEMA ?? "public";
export const REDIS_URL = process.env.REDIS_URL || "redis://127.0.0.1:6379";

export const APP_URL = (
  process.env.APP_URL ?? `http://localhost:${PORT}`
).replace(/\/+$/, "");

export const DEFAULT_EXPIRY_HOURS = 24;
export const MIN_EXPIRY_HOURS = 1;
export const MAX_EXPIRY_HOURS = 24 * 365;

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}