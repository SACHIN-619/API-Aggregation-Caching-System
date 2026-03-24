/**
 * USE-CASE REGISTRY
 * ─────────────────
 * This is the core of the Gateway Aggregation Pattern.
 *
 * Each use case defines:
 *   label       — display name shown in UI and docs
 *   description — one-line description
 *   modules     — which service modules to call
 *   params      — which query params this use case accepts
 *
 * To add a new use case:
 *   1. Create services/yourService.js
 *   2. Add an entry below
 *   3. Register the service in usecaseService.js
 *   Nothing else needs to change.
 *
 * Route: GET /api/v1/:usecase
 * Examples:
 *   GET /api/v1/general?city=Delhi&country=in
 *   GET /api/v1/finance?coins=5
 *   GET /api/v1/developer?city=Tokyo&country=jp&category=technology
 */
export const USECASES = {
  general: {
    label:       "General Info",
    description: "Weather conditions + top news headlines for any city/country",
    modules:     ["weather", "news"],
    params:      ["city", "country", "category", "limit", "page"],
    example:     "/api/v1/general?city=Delhi&country=in&category=general",
  },

  finance: {
    label:       "Finance",
    description: "Live crypto prices + stock market quotes",
    modules:     ["crypto", "stocks"],
    params:      ["coins", "symbols"],
    example:     "/api/v1/finance?coins=5",
  },

  developer: {
    label:       "Developer",
    description: "Full data pipeline — all available modules combined",
    modules:     ["weather", "news", "crypto"],
    params:      ["city", "country", "category", "limit", "coins"],
    example:     "/api/v1/developer?city=Tokyo&country=jp&category=technology&coins=3",
  },
};

// Flat list for validation
export const VALID_USECASES = Object.keys(USECASES);
