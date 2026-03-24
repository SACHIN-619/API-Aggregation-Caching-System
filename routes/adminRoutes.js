import { Router } from "express";
import { getStats, getAllUsers, toggleUser, getAdminLogs } from "../controllers/adminController.js";
import { requireJWT, requireAdmin } from "../middleware/auth.js";

const router = Router();
router.use(requireJWT, requireAdmin);   // every admin route requires JWT + admin role

router.get  ("/stats",             getStats);
router.get  ("/users",             getAllUsers);
router.patch("/users/:id/toggle",  toggleUser);
router.get  ("/logs",              getAdminLogs);

export default router;
