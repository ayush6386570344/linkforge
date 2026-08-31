import "dotenv/config";

import express from "express";
import { createServer as createHttpServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { APP_URL, PORT } from "./lib/config.js";
import { configureSpa } from "./lib/spa.js";
import { shortcodeHandler } from "./routes/redirect.js";
import shortenRouter from "./routes/shorten.js";
import statsRouter from "./routes/stats.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDir = path.resolve(__dirname, "..", "client");
const isProd = process.env.NODE_ENV === "production";

const app = express();
app.use(express.json());

// API handled here; single-segment GET other than /api routes is a candidate
// short link (live redirect, expired/missing hand-off to the SPA below).
app.use("/api/shorten", shortenRouter);
app.use("/api/stats", statsRouter);
app.get("/:shortcode", shortcodeHandler);

const httpServer = createHttpServer(app);

if (isProd) {
  // One origin in production: Express serves the built React app, so short
  // links and the stats/expired pages live on the same host as the API.
  const distDir = path.join(clientDir, "dist");
  app.use(express.static(distDir));
  app.get("*", (_req, res) => res.sendFile(path.join(distDir, "index.html")));
  configureSpa({ mode: "static", indexHtmlPath: path.join(distDir, "index.html") });
} else {
  // In development the React app is served through Vite's middleware, mounted
  // on the same Express port (no CORS, no proxy, single origin). HMR rides the
  // same HTTP server.
  const { createServer } = await import("vite");
  const vite = await createServer({
    root: clientDir,
    appType: "spa",
    server: { middlewareMode: true, hmr: { server: httpServer } },
  });
  app.use(vite.middlewares);
  configureSpa({ mode: "dev", indexHtmlPath: path.join(clientDir, "index.html"), vite });
}

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Request body must be JSON." });
  }
  console.error(err);
  return res.status(500).json({ error: "Internal server error." });
});

httpServer.listen(PORT, () => {
  console.log(`[linkforge] listening on ${APP_URL}`);
});