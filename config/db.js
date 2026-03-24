import mongoose from "mongoose";

/**
 * connectDB — connects to MongoDB with retry logic.
 *
 * MONGO_URI is read from process.env (loaded via npm start --env-file=.env).
 * If env loading fails for any reason, falls back to local default.
 */
const connectDB = async (retries = 3, delayMs = 2000) => {
  // Explicit fallback so the server never crashes due to missing env
  const uri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/nexusDB";

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const conn = await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
      });
      console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
      return;
    } catch (err) {
      console.error(`❌ MongoDB attempt ${attempt}/${retries}: ${err.message}`);
      if (attempt < retries) {
        console.log(`   Retrying in ${delayMs}ms...`);
        await new Promise(r => setTimeout(r, delayMs));
      }
    }
  }
  console.error("❌ Could not connect to MongoDB after all attempts. Exiting.");
  process.exit(1);
};

export const disconnectDB = async () => {
  try {
    await mongoose.connection.close();
    console.log("✅ MongoDB disconnected");
  } catch (e) {
    console.error("❌ Disconnect error:", e.message);
  }
};

export default connectDB;
