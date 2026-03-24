import { User }      from "../models/userModel.js";
import { signToken } from "../utils/jwt.js";

/* ── POST /auth/signup ───────────────────────────────────────────────────── */
export const signup = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    if (await User.findOne({ email: email.toLowerCase() }))
      return res.status(409).json({ status: "error", message: "Email already registered." });

    const user  = await User.create({ name: name.trim(), email: email.toLowerCase(), password });
    const token = signToken({ id: user._id, role: user.role });

    res.status(201).json({
      status: "success",
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
    });
  } catch (err) { next(err); }
};

/* ── POST /auth/login ────────────────────────────────────────────────────── */
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ status: "error", message: "Email and password required." });

    const user = await User.findOne({ email: email.toLowerCase() }).select("+password");
    if (!user || !(await user.comparePassword(password)))
      return res.status(401).json({ status: "error", message: "Invalid email or password." });

    if (!user.isActive)
      return res.status(403).json({ status: "error", message: "Account disabled. Contact admin." });

    const token = signToken({ id: user._id, role: user.role });

    res.json({
      status: "success",
      token,
      user: {
        id:           user._id,
        name:         user.name,
        email:        user.email,
        role:         user.role,
        apiKeyPrefix: user.apiKeyPrefix,
        apiCallCount: user.apiCallCount,
      },
    });
  } catch (err) { next(err); }
};

/* ── GET /auth/me ────────────────────────────────────────────────────────── */
export const getMe = (req, res) => {
  const u = req.user;
  res.json({
    status: "success",
    user: {
      id: u._id, name: u.name, email: u.email,
      role: u.role, isActive: u.isActive,
      apiKeyPrefix: u.apiKeyPrefix,
      apiCallCount: u.apiCallCount,
      lastApiCall:  u.lastApiCall,
      createdAt:    u.createdAt,
    },
  });
};

/* ── POST /auth/generate-key ─────────────────────────────────────────────── */
export const generateApiKey = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select("+apiKeyHash");
    const raw  = user.generateApiKey();   // sets hash + prefix on doc
    await user.save();

    res.json({
      status:  "success",
      message: "API key generated. Copy it now — it will NOT be shown again.",
      apiKey:  raw,
      prefix:  user.apiKeyPrefix,
    });
  } catch (err) { next(err); }
};
