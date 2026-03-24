import { Router } from "express";
import { getAggregatedData, healthCheck, getMyLogs, flushCache } from "../controllers/apiController.js";
import { requireApiKey, requireJWT, requireAdmin } from "../middleware/auth.js";
import { validateDataQuery } from "../middleware/validate.js";

const router = Router();

router.get   ("/health",  healthCheck);                                       // public
router.get   ("/data",    requireApiKey, validateDataQuery, getAggregatedData); // API key
router.get   ("/logs",    requireJWT, getMyLogs);                             // JWT — own logs
router.delete("/cache",   requireJWT, requireAdmin, flushCache);              // admin only

export default router;
