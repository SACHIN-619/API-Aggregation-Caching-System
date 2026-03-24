import { Log } from "../models/logModel.js";

export const persistLog = async ({
  userId = null, endpoint, status, source = "api",
  responseTime = 0, city = null, country = null,
  category = null, page = 1, limit = 8, errorMessage = null,
}) => {
  try {
    await Log.create({ userId, endpoint, status, source, responseTime,
      city, country, category, page, limit, errorMessage, timestamp: new Date() });
  } catch (err) {
    console.error("❌ [Logger]", err.message);
  }
};
