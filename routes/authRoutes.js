import { Router } from "express";
import { signup, login, getMe, generateApiKey } from "../controllers/authController.js";
import { requireJWT }     from "../middleware/auth.js";
import { validateSignup } from "../middleware/validate.js";

const router = Router();

router.post("/signup",       validateSignup, signup);
router.post("/login",        login);
router.get ("/me",           requireJWT, getMe);
router.post("/generate-key", requireJWT, generateApiKey);

export default router;
