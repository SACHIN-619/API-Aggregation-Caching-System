import { verifyToken } from "../utils/jwt.js";
import { User }        from "../models/userModel.js";

/** requireJWT — Bearer token guard. Sets req.user on success. */
export const requireJWT = async (req, res, next) => {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer "))
    return res.status(401).json({ status: "error", message: "No token provided." });
  try {
    const payload = verifyToken(header.slice(7));
    const user    = await User.findById(payload.id).select("-password -apiKeyHash");
    if (!user)          return res.status(401).json({ status: "error", message: "User not found." });
    if (!user.isActive) return res.status(403).json({ status: "error", message: "Account is disabled." });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ status: "error", message: "Invalid or expired token." });
  }
};

/** requireAdmin — must follow requireJWT. */
export const requireAdmin = (req, res, next) => {
  if (req.user?.role !== "admin")
    return res.status(403).json({ status: "error", message: "Admin access required." });
  next();
};

/**
 * requireApiKey — Authorization: ApiKey <raw-key>
 * Looks up user by 8-char prefix (indexed), then HMAC-verifies full key.
 */
export const requireApiKey = async (req, res, next) => {
  const header = req.headers.authorization || "";
  if (!header.startsWith("ApiKey "))
    return res.status(401).json({ status: "error", message: 'Use: Authorization: ApiKey <your-key>' });

  const raw    = header.slice(7).trim();
  if (raw.length < 8)
    return res.status(401).json({ status: "error", message: "Invalid API key format." });

  const prefix = raw.slice(0, 8);
  try {
    const user = await User.findOne({ apiKeyPrefix: prefix }).select("+apiKeyHash");
    if (!user || !user.verifyApiKey(raw))
      return res.status(401).json({ status: "error", message: "Invalid API key." });
    if (!user.isActive)
      return res.status(403).json({ status: "error", message: "Account is disabled." });

    // Fire-and-forget usage tracking
    User.findByIdAndUpdate(user._id, {
      $inc: { apiCallCount: 1 }, $set: { lastApiCall: new Date() }
    }).catch(() => {});

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
};
