import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String },
  googleId: { type: String, sparse: true },
  photoURL: { type: String, default: "" },
  role: { type: String, enum: ["customer", "manager", "admin"], default: "customer" },
  active: { type: Boolean, default: true }
}, { timestamps: true });

export default mongoose.model("User", userSchema);
