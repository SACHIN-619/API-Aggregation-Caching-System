import { Router } from "express";
import { handleUsecase, listUsecases } from "../controllers/gatewayController.js";
import { requireApiKey } from "../middleware/auth.js";
import { validateUsecaseParams } from "../middleware/validateUsecase.js";

const router = Router();

// List all use cases — public, no auth
router.get("/",           listUsecases);

// Execute a use case — requires API key
router.get("/:usecase",   requireApiKey, validateUsecaseParams, handleUsecase);

export default router;
