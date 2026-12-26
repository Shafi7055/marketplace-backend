import User from "../models/User.js";
import { verifyToken } from "../utils/jwt.js";

export async function authenticate(req, res, next) {
  const token = req.headers.authorization?.replace("Bearer ", "");
  if (!token) return res.status(401).json({ message: "Authentication required" });
  try {
    const payload = verifyToken(token);
    req.user = await User.findById(payload.id).select("-password");
    if (!req.user || !req.user.active) return res.status(401).json({ message: "Invalid account" });
    next();
  } catch {
    res.status(401).json({ message: "Invalid or expired token" });
  }
}

export function authorize(...roles) {
  return (req, res, next) =>
    roles.includes(req.user.role)
      ? next()
      : res.status(403).json({ message: "Forbidden" });
}
