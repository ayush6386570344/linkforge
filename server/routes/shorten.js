import { Router } from "express";
import QRCode from "qrcode";

import {
  APP_URL,
  DEFAULT_EXPIRY_HOURS,
  MAX_EXPIRY_HOURS,
  MIN_EXPIRY_HOURS,
} from "../lib/config.js";
import {
  createCounterLink,
  createCustomKeywordLink,
  KeywordTakenError,
  shortcodeExists,
} from "../lib/links.js";
import { validateCustomKeyword } from "../lib/keywords.js";
import { checkRateLimit, getClientIp } from "../lib/rateLimit.js";
import { getRedis, linkKey } from "../lib/redis.js";
import { validateLongUrl } from "../lib/validateUrl.js";

const router = Router();

router.post("/", async (req, res, next) => {
  try {
    const ip = getClientIp(req);
    if (!(await checkRateLimit(ip))) {
      return res
        .status(429)
        .json({ error: "Too many requests. Slow down and try again shortly." });
    }

    const { longUrl, expiryHours, customKeyword } = req.body ?? {};

    if (typeof longUrl !== "string" || longUrl.trim().length === 0) {
      return res.status(400).json({ error: "`longUrl` is required." });
    }

    const validation = await validateLongUrl(longUrl.trim());
    if (!validation.ok) {
      return res.status(400).json({ error: validation.reason });
    }

    let hours = DEFAULT_EXPIRY_HOURS;
    if (expiryHours !== undefined && expiryHours !== null && expiryHours !== "") {
      hours = Number(expiryHours);
      if (!Number.isFinite(hours) || hours < MIN_EXPIRY_HOURS || hours > MAX_EXPIRY_HOURS) {
        return res.status(400).json({
          error: `\`expiryHours\` must be between ${MIN_EXPIRY_HOURS} and ${MAX_EXPIRY_HOURS}.`,
        });
      }
    }
    const expiresAt = new Date(Date.now() + hours * 3600_000);
    const ttlSeconds = Math.max(1, Math.round((expiresAt.getTime() - Date.now()) / 1000));

    let shortcode;
    let isCustom = false;

    if (customKeyword !== undefined && customKeyword !== null && customKeyword !== "") {
      if (typeof customKeyword !== "string") {
        return res.status(400).json({ error: "`customKeyword` must be a string." });
      }
      const keywordCheck = validateCustomKeyword(customKeyword);
      if (!keywordCheck.ok) {
        return res.status(400).json({ error: keywordCheck.reason });
      }
      const keyword = keywordCheck.keyword;

      // Fast path: Redis EXISTS. Durable truth: Postgres, because a Redis key
      // can expire while its analytics row lives on — reusing such a keyword
      // would merge two links' histories.
      const redis = getRedis();
      if ((await redis.exists(linkKey(keyword))) || (await shortcodeExists(keyword))) {
        return res
          .status(409)
          .json({ error: `Custom keyword "${keyword}" is already taken.` });
      }

      try {
        await createCustomKeywordLink({
          keyword,
          longUrl: validation.url.toString(),
          expiresAt,
        });
      } catch (err) {
        if (err instanceof KeywordTakenError) {
          return res.status(409).json({ error: err.message });
        }
        throw err;
      }
      shortcode = keyword;
      isCustom = true;
    } else {
      const link = await createCounterLink({
        longUrl: validation.url.toString(),
        expiresAt,
      });
      shortcode = link.shortcode;
    }

    // Redis's native TTL is what makes expired links stop resolving; no cleanup
    // job required.
    await getRedis().set(linkKey(shortcode), validation.url.toString(), "EX", ttlSeconds);

    const shortUrl = `${APP_URL}/${shortcode}`;
    const qrCodeDataUrl = await QRCode.toDataURL(shortUrl, { margin: 1, width: 256 });

    return res.status(201).json({
      shortUrl,
      expiresAt: expiresAt.toISOString(),
      statsUrl: `${APP_URL}/stats/${shortcode}`,
      qrCodeDataUrl,
      ...(isCustom && { customKeyword: true }),
    });
  } catch (err) {
    next(err);
  }
});

export default router;