export const notFound = (req, res) =>
  res.status(404).json({
    status:    "error",
    requestId: req.requestId,
    message:   `Not found: ${req.method} ${req.originalUrl}`,
  });

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  const code = err.status || err.statusCode || 500;
  console.error(`\x1b[31m[ERROR] ${req.method} ${req.originalUrl} — ${err.message}\x1b[0m`);
  if (process.env.NODE_ENV !== "production") console.error(err.stack);
  res.status(code).json({
    status:    "error",
    requestId: req.requestId,
    message:   err.message || "Internal server error",
    ...(process.env.NODE_ENV !== "production" && { stack: err.stack }),
  });
};
