import { aggregateData } from "../services/apiService.js";
import { cache }         from "../utils/cache.js";
import { persistLog }    from "../utils/logger.js";
import { Log }           from "../models/logModel.js";

/* ── GET /api/data ───────────────────────────────────────────────────────────
   Query params: city, country, category, limit, page, nextPageToken
   Auth: ApiKey header (requireApiKey middleware sets req.user)
────────────────────────────────────────────────────────────────────────────── */
export const getAggregatedData = async (req, res, next) => {
  const startTime = Date.now();
  const userId    = req.user?._id || null;

  const city          = (req.query.city     || process.env.DEFAULT_CITY    || "London").trim();
  const country       = (req.query.country  || process.env.DEFAULT_COUNTRY || "us").trim().toLowerCase();
  const category      = (req.query.category || "").trim().toLowerCase();
  const limit         = Math.min(parseInt(req.query.limit, 10) || 8, 10);   // NewsData free cap
  const page          = Math.max(parseInt(req.query.page,  10) || 1, 1);
  const nextPageToken = req.query.nextPageToken || null;

  // Cache key: unique per param combination.
  // Skip cache when nextPageToken is set (cursor-paged results are ephemeral).
  const cacheKey = nextPageToken
    ? null
    : `agg:${city.toLowerCase()}:${country}:${category}:${limit}:${page}`;

  // ── Cache hit ──────────────────────────────────────────────────────────────
  if (cacheKey) {
    const cached = cache.get(cacheKey);
    if (cached) {
      const responseTime = Date.now() - startTime;
      persistLog({ userId, endpoint: "/api/data", status: cached.value.status.toUpperCase(),
        source: "cache", responseTime, city, country, category, page, limit });
      return res.json({
        status: cached.value.status, source: "cache", responseTime,
        cache:  { ageMs: cached.ageMs, ttlRemainingMs: cached.ttlRemainingMs },
        params: { city, country, category, limit, page },
        data:   cached.value.data,
        errors: cached.value.errors,
      });
    }
  }

  // ── Live fetch ─────────────────────────────────────────────────────────────
  try {
    const aggregated   = await aggregateData({ city, country, category, limit, page, nextPageToken });
    const responseTime = Date.now() - startTime;

    // Only cache first-page, non-failure results
    if (cacheKey && aggregated.status !== "FAIL") cache.set(cacheKey, aggregated);

    persistLog({
      userId, endpoint: "/api/data", status: aggregated.status,
      source: "api", responseTime, city, country, category, page, limit,
      errorMessage: aggregated.errors.length
        ? aggregated.errors.map(e => `${e.api}: ${e.reason}`).join("; ")
        : null,
    });

    return res.status(aggregated.status === "FAIL" ? 503 : 200).json({
      status:  aggregated.status.toLowerCase(),
      source:  "api",
      responseTime,
      params:  { city, country, category, limit, page },
      data:    aggregated.data,
      errors:  aggregated.errors,
    });
  } catch (err) { next(err); }
};

/* ── GET /api/health ─────────────────────────────────────────────────────── */
export const healthCheck = (req, res) => {
  const mem = process.memoryUsage();
  res.json({
    status: "ok",
    uptime: `${process.uptime().toFixed(1)}s`,
    timestamp: new Date().toISOString(),
    cache: cache.stats(),
    memory: {
      heapUsedMB:  (mem.heapUsed  / 1024 / 1024).toFixed(2),
      heapTotalMB: (mem.heapTotal / 1024 / 1024).toFixed(2),
    },
  });
};

/* ── GET /api/logs  (user's own logs) ───────────────────────────────────── */
export const getMyLogs = async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
    const page  = Math.max(parseInt(req.query.page,  10) || 1, 1);
    const skip  = (page - 1) * limit;
    const filter = { userId: req.user._id };
    if (req.query.status) {
      const s = req.query.status.toUpperCase();
      if (["SUCCESS","PARTIAL","FAIL"].includes(s)) filter.status = s;
    }
    const [logs, total] = await Promise.all([
      Log.find(filter).sort({ timestamp: -1 }).skip(skip).limit(limit).lean(),
      Log.countDocuments(filter),
    ]);
    res.json({ status: "success", total, page, totalPages: Math.ceil(total/limit), logs });
  } catch (err) { next(err); }
};

/* ── DELETE /api/cache ───────────────────────────────────────────────────── */
export const flushCache = (req, res) => {
  cache.flush();
  res.json({ status: "success", message: "Cache flushed.", stats: cache.stats() });
};
