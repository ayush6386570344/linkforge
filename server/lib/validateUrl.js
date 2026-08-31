import dns from "node:dns/promises";
import net from "node:net";

import { APP_URL } from "./config.js";

// SSRF guard: the redirect target must be a well-formed public http(s) URL.
// We reject anything that points at loopback, private/link-local ranges, or
// this app's own origin (which would create redirect loops).
//
// Known limitation: we resolve DNS once here, but the actual fetch happens
// later from the visitor's browser, so a TOCTOU DNS-rebinding style bypass is
// theoretically possible for server-side fetches. Since visitors browse to the
// target themselves, the practical risk here is limited to link quality, not
// internal network access.
export async function validateLongUrl(raw) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, reason: "Not a valid URL." };
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, reason: "Only http:// and https:// URLs are supported." };
  }

  const selfHost = new URL(APP_URL).host.toLowerCase();
  if (url.host.toLowerCase() === selfHost) {
    return { ok: false, reason: "Cannot shorten a link to this site itself." };
  }

  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (isLocalHostname(host) || isPrivateIp(host)) {
    return { ok: false, reason: "URLs pointing at local or private addresses are not allowed." };
  }

  let addresses;
  try {
    addresses = await dns.lookup(host, { all: true });
  } catch {
    return { ok: false, reason: "Could not resolve the URL's hostname." };
  }
  if (addresses.length === 0) {
    return { ok: false, reason: "Could not resolve the URL's hostname." };
  }
  for (const { address } of addresses) {
    if (isPrivateIp(address)) {
      return { ok: false, reason: "URLs pointing at local or private addresses are not allowed." };
    }
  }

  return { ok: true, url };
}

function isLocalHostname(host) {
  return (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host === "metadata.google.internal"
  );
}

function isPrivateIp(value) {
  if (net.isIPv4(value)) {
    const [a, b] = value.split(".").map(Number);
    return (
      a === 127 ||
      a === 10 ||
      a === 0 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  }
  if (net.isIPv6(value)) {
    const v = value.toLowerCase();
    return (
      v === "::1" ||
      v === "::" ||
      v.startsWith("fc") ||
      v.startsWith("fd") ||
      v.startsWith("fe80")
    );
  }
  return false;
}