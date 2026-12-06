import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { Admin } from "./models.js";
if (
  !process.env.MONGO_URI ||
  !process.env.ADMIN_EMAIL ||
  !process.env.ADMIN_PASSWORD ||
  process.env.ADMIN_PASSWORD.length < 12
) {
  console.error(
    "Set MONGO_URI, ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters)",
  );
  process.exit(1);
}
try {
  await mongoose.connect(process.env.MONGO_URI);
  const email = process.env.ADMIN_EMAIL.toLowerCase().trim();
  const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
  await Admin.findOneAndUpdate(
    { email },
    { $set: { passwordHash } },
    { upsert: true, new: true },
  );
  console.log("Admin ready:", email);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
