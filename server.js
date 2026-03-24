import { createRequire } from "module";
const require = createRequire(import.meta.url);
require("dotenv").config();   // sync, runs before everything else

import path             from "path";
import { fileURLToPath } from "url";
import express           from "express";
import cors              from "cors";
import rateLimit         from "express-rate-limit";

import connectDB, { disconnectDB } from "./config/db.js";
import { seedAdmin }               from "./utils/seedAdmin.js";
import apiRoutes                   from "./routes/apiRoutes.js";
import authRoutes                  from "./routes/authRoutes.js";
import adminRoutes                 from "./routes/adminRoutes.js";
import gatewayRoutes               from "./routes/gatewayRoutes.js";
import { requestLogger }           from "./middleware/requestLogger.js";
import { requestId }               from "./middleware/requestId.js";
import { notFound, errorHandler }  from "./middleware/errorHandler.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);

const app = express();

// ── Core middleware ────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(requestId);       // X-Request-ID on every response
app.use(requestLogger);

// ── Rate limiter ───────────────────────────────────────────────
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 60_000,
  max:      parseInt(process.env.RATE_LIMIT_MAX,        10) || 60,
  standardHeaders: true,
  legacyHeaders:   false,
  handler: (req, res) => res.status(429).json({
    status: "error", requestId: req.requestId,
    message: "Too many requests — slow down and try again in a minute.",
  }),
});
app.use("/api",    limiter);
app.use("/auth",   limiter);
app.use("/admin",  limiter);

// ── Static frontend ────────────────────────────────────────────
app.use(express.static(path.join(__dirname, "public")));

// ── Routes ─────────────────────────────────────────────────────
app.use("/api/v1",  gatewayRoutes);   // NEW: use-case gateway
app.use("/api",     apiRoutes);       // legacy /api/data (kept for compat)
app.use("/auth",    authRoutes);
app.use("/admin",   adminRoutes);

// ── SPA fallback ───────────────────────────────────────────────
app.get("/*", (req, res) =>
  res.sendFile(path.join(__dirname, "public", "index.html"))
);

app.use(notFound);
app.use(errorHandler);

// ── Boot ───────────────────────────────────────────────────────
await connectDB();
await seedAdmin();

const PORT   = parseInt(process.env.PORT, 10) || 5000;
const server = app.listen(PORT, () => {
  console.log("\n╔══════════════════════════════════════════════════╗");
  console.log(`║  🚀  http://localhost:${PORT}                          ║`);
  console.log(`║  🏥  GET  /api/health                             ║`);
  console.log(`║  🌐  GET  /api/v1/:usecase  (ApiKey required)     ║`);
  console.log(`║  📋  GET  /api/v1  (list all use cases)           ║`);
  console.log(`║  🔐  POST /auth/login | /auth/signup              ║`);
  console.log(`║  🛡️   GET  /admin/users  (JWT + admin)             ║`);
  console.log("╚══════════════════════════════════════════════════╝\n");
});

const shutdown = async (sig) => {
  console.log(`\n⚡ ${sig} — shutting down…`);
  server.close(async () => { await disconnectDB(); process.exit(0); });
  setTimeout(() => process.exit(1), 10_000);
};
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT",  () => shutdown("SIGINT"));
process.on("uncaughtException",  e => { console.error("💥 Uncaught:", e.message); process.exit(1); });
process.on("unhandledRejection", e => { console.error("💥 Rejection:", e); });
