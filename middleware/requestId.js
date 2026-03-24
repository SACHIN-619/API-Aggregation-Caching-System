import crypto from "crypto";

/**
 * requestId middleware
 * Generates a unique X-Request-ID for every request.
 * Attaches it to req.requestId and the response header.
 * Used in all response envelopes for traceability.
 */
export const requestId = (req, res, next) => {
  const id = crypto.randomBytes(8).toString("hex");   // 16-char hex
  req.requestId = id;
  res.setHeader("X-Request-ID", id);
  next();
};
