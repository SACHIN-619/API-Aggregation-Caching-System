import { User } from "../models/userModel.js";
import { Log  } from "../models/logModel.js";

/* ── GET /admin/stats ────────────────────────────────────────────────────── */
export const getStats = async (req, res, next) => {
  try {
    const [totalUsers, activeUsers, totalLogs, statusCounts] = await Promise.all([
      User.countDocuments({ role: "user" }),
      User.countDocuments({ role: "user", isActive: true }),
      Log.countDocuments(),
      Log.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    ]);
    const s = { SUCCESS: 0, PARTIAL: 0, FAIL: 0 };
    statusCounts.forEach(x => { s[x._id] = x.count; });
    res.json({ status: "success", stats: { totalUsers, activeUsers, totalLogs, ...s } });
  } catch (err) { next(err); }
};

/* ── GET /admin/users ────────────────────────────────────────────────────── */
export const getAllUsers = async (req, res, next) => {
  try {
    const page  = Math.max(parseInt(req.query.page,  10) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
    const skip  = (page - 1) * limit;
    const [users, total] = await Promise.all([
      User.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      User.countDocuments(),
    ]);
    res.json({ status: "success", total, page, totalPages: Math.ceil(total / limit), users });
  } catch (err) { next(err); }
};

/* ── PATCH /admin/users/:id/toggle ──────────────────────────────────────── */
export const toggleUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user)            return res.status(404).json({ status: "error", message: "User not found." });
    if (user.role === "admin") return res.status(403).json({ status: "error", message: "Cannot disable an admin." });
    user.isActive = !user.isActive;
    await user.save();
    res.json({ status: "success", message: `User ${user.isActive ? "enabled" : "disabled"}.`, isActive: user.isActive });
  } catch (err) { next(err); }
};

/* ── GET /admin/logs ─────────────────────────────────────────────────────── */
export const getAdminLogs = async (req, res, next) => {
  try {
    const page  = Math.max(parseInt(req.query.page,  10) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit, 10) || 25, 100);
    const skip  = (page - 1) * limit;
    const filter = {};
    if (req.query.status) {
      const s = req.query.status.toUpperCase();
      if (["SUCCESS","PARTIAL","FAIL"].includes(s)) filter.status = s;
    }
    if (req.query.userId) filter.userId = req.query.userId;

    const [logs, total] = await Promise.all([
      Log.find(filter).sort({ timestamp: -1 }).skip(skip).limit(limit)
         .populate("userId", "name email").lean(),
      Log.countDocuments(filter),
    ]);
    res.json({ status: "success", total, page, totalPages: Math.ceil(total / limit), logs });
  } catch (err) { next(err); }
};
