/**
 * Standard response envelope — used by every controller.
 *
 * Shape:
 * {
 *   status:    "success" | "partial" | "fail" | "error",
 *   timestamp: ISO string,
 *   requestId: string,
 *   usecase:   string | null,
 *   source:    "api" | "cache",
 *   responseTimeMs: number,
 *   data:      object,
 *   errors:    [],
 *   meta:      { cache?, params? }
 * }
 */
export const buildResponse = ({
  status,
  requestId,
  usecase      = null,
  source       = "api",
  responseTimeMs = 0,
  data         = {},
  errors       = [],
  meta         = {},
}) => ({
  status,
  timestamp:     new Date().toISOString(),
  requestId,
  usecase,
  source,
  responseTimeMs,
  data,
  errors,
  meta,
});
