import { executeUsecase }  from "../services/usecaseService.js";
import { USECASES, VALID_USECASES } from "../config/usecases.js";
import { cache }           from "../utils/cache.js";
import { persistLog }      from "../utils/logger.js";
import { buildResponse }   from "../utils/response.js";

/**
 * GET /api/v1/:usecase
 * ──────────────────────────────────────────────────────────────
 * Gateway entry point. Validates use case, checks cache,
 * executes modules, returns standardised envelope.
 *
 * Auth: ApiKey header (requireApiKey middleware sets req.user)
 */
export const handleUsecase = async (req, res, next) => {
  const startTime   = Date.now();
  const usecase     = req.params.usecase?.toLowerCase();
  const requestId   = req.requestId;
  const userId      = req.user?._id || null;

  // ── Validate use case ──────────────────────────────────────
  if (!VALID_USECASES.includes(usecase)) {
    return res.status(400).json(buildResponse({
      status:    "error",
      requestId,
      data:      {},
      errors:    [{ module: "gateway", reason: `Unknown use case "${usecase}". Valid: ${VALID_USECASES.join(", ")}` }],
      meta:      { validUsecases: VALID_USECASES },
    }));
  }

  // ── Parse params ───────────────────────────────────────────
  const params = {
    city:          (req.query.city     || process.env.DEFAULT_CITY    || "London").trim(),
    country:       (req.query.country  || process.env.DEFAULT_COUNTRY || "us").trim().toLowerCase(),
    category:      (req.query.category || "").trim().toLowerCase(),
    limit:         Math.min(parseInt(req.query.limit, 10) || 8, 10),
    page:          Math.max(parseInt(req.query.page,  10) || 1, 1),
    nextPageToken: req.query.nextPageToken || null,
    coins:         Math.min(parseInt(req.query.coins, 10) || 5, 10),
    symbols:       req.query.symbols ? req.query.symbols.split(",").map(s => s.trim().toUpperCase()) : [],
  };

  // ── Cache key ──────────────────────────────────────────────
  // Skip cache for paginated-cursor requests (ephemeral)
  const cacheKey = params.nextPageToken
    ? null
    : `uc:${usecase}:${params.city.toLowerCase()}:${params.country}:${params.category}:${params.limit}:${params.page}:${params.coins}`;

  // ── Cache hit ──────────────────────────────────────────────
  if (cacheKey) {
    const cached = cache.get(cacheKey);
    if (cached) {
      const responseTimeMs = Date.now() - startTime;
      persistLog({ userId, endpoint: `/api/v1/${usecase}`, status: cached.value.status,
        source: "cache", responseTime: responseTimeMs,
        city: params.city, country: params.country, category: params.category,
        page: params.page, limit: params.limit });

      return res.json(buildResponse({
        status:        cached.value.status.toLowerCase(),
        requestId,
        usecase,
        source:        "cache",
        responseTimeMs,
        data:          cached.value.data,
        errors:        cached.value.errors,
        meta: {
          cache:       { ageMs: cached.ageMs, ttlRemainingMs: cached.ttlRemainingMs },
          params,
          definition:  { label: USECASES[usecase].label, modules: USECASES[usecase].modules },
        },
      }));
    }
  }

  // ── Live execution ─────────────────────────────────────────
  try {
    const result         = await executeUsecase(usecase, params);
    const responseTimeMs = Date.now() - startTime;

    // Cache successes and partials — never cache full failures
    if (cacheKey && result.status !== "FAIL") cache.set(cacheKey, result);

    persistLog({
      userId, endpoint: `/api/v1/${usecase}`, status: result.status,
      source: "api", responseTime: responseTimeMs,
      city: params.city, country: params.country, category: params.category,
      page: params.page, limit: params.limit,
      errorMessage: result.errors.length
        ? result.errors.map(e => `${e.module}: ${e.reason}`).join("; ")
        : null,
    });

    const httpCode = result.status === "FAIL" ? 503 : 200;

    return res.status(httpCode).json(buildResponse({
      status:  result.status.toLowerCase(),
      requestId,
      usecase,
      source:  "api",
      responseTimeMs,
      data:    result.data,
      errors:  result.errors,
      meta: {
        params,
        definition: { label: USECASES[usecase].label, modules: USECASES[usecase].modules },
      },
    }));
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1
 * Returns the full use-case registry (public, no auth needed)
 * Useful for documentation and dynamic UI building.
 */
export const listUsecases = (req, res) => {
  res.json({
    status:    "success",
    timestamp: new Date().toISOString(),
    requestId: req.requestId,
    usecases:  USECASES,
  });
};
