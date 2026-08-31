import { Router } from "express";

import { isValidShortcode } from "../lib/base62.js";
import { getLinkStats } from "../lib/stats.js";

const router = Router();

router.get("/:shortcode", async (req, res, next) => {
  try {
    const { shortcode } = req.params;
    if (!isValidShortcode(shortcode)) {
      return res.status(404).json({ error: "Not found" });
    }

    const stats = await getLinkStats(shortcode);
    if (!stats) {
      return res.status(404).json({ error: "Not found" });
    }

    return res.json(stats);
  } catch (err) {
    next(err);
  }
});

export default router;