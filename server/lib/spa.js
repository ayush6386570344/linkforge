import { readFile } from "node:fs/promises";

let config = { mode: "static", indexHtmlPath: null, vite: null, cachedDevHtml: null };

// Called by server/index.js at startup.
export function configureSpa({ mode, indexHtmlPath, vite }) {
  config = { mode, indexHtmlPath, vite, cachedDevHtml: null };
}

// Respond with the SPA bootstrap HTML so the React router can render the page
// for a path the server does not own (a shortcode that is expired, missing, or
// an unknown client route).
export async function sendSpa(res, { status = 200 } = {}) {
  if (config.mode === "static") {
    return void res.status(status).sendFile(config.indexHtmlPath);
  }

  if (!config.cachedDevHtml) {
    const source = await readFile(config.indexHtmlPath, "utf8");
    config.cachedDevHtml = await config.vite.transformIndexHtml("/index.html", source);
  }
  return void res.status(status).type("html").send(config.cachedDevHtml);
}