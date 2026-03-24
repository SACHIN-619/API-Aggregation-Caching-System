import { VALID_USECASES } from "../config/usecases.js";

const NEWS_CATEGORIES = ["business","entertainment","general","health","science","sports","technology"];

/**
 * validateUsecaseParams
 * ─────────────────────
 * Validates all query parameters accepted by the gateway endpoint.
 * Returns 400 with a clear message on the first invalid param.
 */
export const validateUsecaseParams = (req, res, next) => {
  const { city, country, category, limit, page, coins } = req.query;
  const usecase = req.params.usecase?.toLowerCase();

  // Unknown use cases are handled in the controller with a 400 — skip here
  if (!VALID_USECASES.includes(usecase)) return next();

  if (city !== undefined) {
    const c = city.trim();
    if (c.length < 2 || c.length > 100)
      return res.status(400).json({ status:"error", message:"'city' must be 2–100 characters.", requestId: req.requestId });
    if (/^\d+$/.test(c))
      return res.status(400).json({ status:"error", message:"'city' cannot be purely numeric.", requestId: req.requestId });
  }

  if (country !== undefined && !/^[a-zA-Z]{2}$/.test(country))
    return res.status(400).json({ status:"error", message:"'country' must be a 2-letter ISO code (e.g. 'us').", requestId: req.requestId });

  if (category !== undefined && category !== "" && !NEWS_CATEGORIES.includes(category.toLowerCase()))
    return res.status(400).json({ status:"error", message:`'category' must be one of: ${NEWS_CATEGORIES.join(", ")}.`, requestId: req.requestId });

  if (limit !== undefined) {
    const n = parseInt(limit, 10);
    if (isNaN(n) || n < 1 || n > 10)
      return res.status(400).json({ status:"error", message:"'limit' must be 1–10.", requestId: req.requestId });
  }

  if (page !== undefined) {
    const n = parseInt(page, 10);
    if (isNaN(n) || n < 1)
      return res.status(400).json({ status:"error", message:"'page' must be >= 1.", requestId: req.requestId });
  }

  if (coins !== undefined) {
    const n = parseInt(coins, 10);
    if (isNaN(n) || n < 1 || n > 10)
      return res.status(400).json({ status:"error", message:"'coins' must be 1–10.", requestId: req.requestId });
  }

  next();
};
