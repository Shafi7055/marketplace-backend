import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true },
  photoURL: String,
  role: { type: String, enum: ["customer", "manager", "admin"], default: "customer" },
  active: { type: Boolean, default: true }
}, { timestamps: true });

export default mongoose.model("User", userSchema);
