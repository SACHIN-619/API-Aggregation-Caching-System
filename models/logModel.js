import mongoose from "mongoose";

const logSchema = new mongoose.Schema({
  userId:       { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  endpoint:     { type: String, required: true, trim: true },
  status:       { type: String, enum: ["SUCCESS", "PARTIAL", "FAIL"], required: true },
  source:       { type: String, enum: ["api", "cache"], default: "api" },
  responseTime: { type: Number, default: 0 },
  city:         { type: String, default: null },
  country:      { type: String, default: null },
  category:     { type: String, default: null },
  page:         { type: Number, default: 1 },
  limit:        { type: Number, default: 8 },
  errorMessage: { type: String, default: null },
  timestamp:    { type: Date,   default: Date.now },
}, { versionKey: false });

logSchema.index({ timestamp: -1 });
logSchema.index({ userId: 1, timestamp: -1 });
logSchema.index({ status: 1, timestamp: -1 });

export const Log = mongoose.model("Log", logSchema);
