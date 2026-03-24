import { User } from "../models/userModel.js";

export const seedAdmin = async () => {
  const email    = process.env.ADMIN_EMAIL    || "admin@nexus.dev";
  const password = process.env.ADMIN_PASSWORD || "Admin@1234";
  const name     = process.env.ADMIN_NAME     || "System Admin";

  if (await User.findOne({ email })) return;

  const admin = new User({ name, email, password, role: "admin", isActive: true });
  await admin.save();
  console.log(`✅ Admin seeded → ${email}`);
};
