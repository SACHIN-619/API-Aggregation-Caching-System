import { USECASES }                      from "../config/usecases.js";
import { fetchWeather, WEATHER_FALLBACK } from "./weatherService.js";
import { fetchNews,    NEWS_FALLBACK    } from "./newsService.js";
import { fetchCrypto,  CRYPTO_FALLBACK  } from "./cryptoService.js";
import { fetchStocks,  STOCK_FALLBACK   } from "./stockService.js";

/**
 * MODULE REGISTRY
 * Maps module key → { fn, fallback }
 *
 * To add a new module: add one entry here + create its service file.
 * No other files need to change.
 */
const MODULE_REGISTRY = {
  weather: {
    fn:       (params) => fetchWeather(params.city),
    fallback: WEATHER_FALLBACK,
  },
  news: {
    fn:       (params) => fetchNews({
      country:       params.country,
      category:      params.category,
      limit:         params.limit,
      page:          params.page,
      nextPageToken: params.nextPageToken,
    }),
    fallback: NEWS_FALLBACK,
  },
  crypto: {
    fn:       (params) => fetchCrypto(params.coins || 5),
    fallback: CRYPTO_FALLBACK,
  },
  stocks: {
    fn:       (params) => fetchStocks(params.symbols || []),
    fallback: STOCK_FALLBACK,
  },
};

/**
 * executeUsecase
 * ──────────────
 * Looks up the use-case definition, then calls only the modules
 * that belong to that use case — concurrently via Promise.allSettled.
 *
 * One module failure never blocks the others.
 *
 * @param {string} usecase - "general" | "finance" | "developer"
 * @param {object} params  - validated query params from the controller
 * @returns {{ status, data, errors }}
 */
export const executeUsecase = async (usecase, params = {}) => {
  const definition = USECASES[usecase];
  if (!definition) {
    return {
      status: "FAIL",
      data:   {},
      errors: [{ module: usecase, reason: `Use case "${usecase}" is not supported.` }],
    };
  }

  // Run all modules in parallel
  const settled = await Promise.allSettled(
    definition.modules.map(key => {
      const module = MODULE_REGISTRY[key];
      if (!module) return Promise.reject(new Error(`Module "${key}" has no registered handler`));
      return module.fn(params);
    })
  );

  const data   = {};
  const errors = [];

  settled.forEach((result, i) => {
    const key    = definition.modules[i];
    const module = MODULE_REGISTRY[key];

    if (result.status === "fulfilled") {
      data[key] = result.value;
    } else {
      errors.push({ module: key, reason: result.reason?.message ?? "Unknown error" });
      data[key] = module?.fallback ?? null;
    }
  });

  let status = "SUCCESS";
  if (errors.length === definition.modules.length) status = "FAIL";
  else if (errors.length > 0)                      status = "PARTIAL";

  return { status, data, errors };
};
