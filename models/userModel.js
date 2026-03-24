import mongoose from "mongoose";
import bcrypt    from "bcryptjs";
import crypto    from "crypto";

const userSchema = new mongoose.Schema({
  name:         { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
  // unique:true already creates an index — do NOT add schema.index({email:1}) separately
  email:        { type: String, required: true, unique: true, lowercase: true, trim: true },
  password:     { type: String, required: true, minlength: 6, select: false },
  role:         { type: String, enum: ["user", "admin"], default: "user" },
  isActive:     { type: Boolean, default: true },
  apiKeyHash:   { type: String, default: null, select: false },
  apiKeyPrefix: { type: String, default: null },
  apiCallCount: { type: Number, default: 0 },
  lastApiCall:  { type: Date,   default: null },
}, { timestamps: true, versionKey: false });

// Hash password before save
userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};

userSchema.methods.generateApiKey = function () {
  const raw    = crypto.randomBytes(32).toString("hex");
  const prefix = raw.slice(0, 8);
  const hash   = crypto
    .createHmac("sha256", process.env.API_KEY_SECRET || "fallback")
    .update(raw)
    .digest("hex");
  this.apiKeyHash   = hash;
  this.apiKeyPrefix = prefix;
  return raw;
};

userSchema.methods.verifyApiKey = function (raw) {
  if (!this.apiKeyHash) return false;
  const hash = crypto
    .createHmac("sha256", process.env.API_KEY_SECRET || "fallback")
    .update(raw)
    .digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(this.apiKeyHash));
  } catch { return false; }
};

// Only index apiKeyPrefix — email index is handled by unique:true above
userSchema.index({ apiKeyPrefix: 1 });

export const User = mongoose.model("User", userSchema);
