import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { authenticate } from "../middleware/auth.js";
const router = Router();
const tokenFor = user => jwt.sign(
  { id: user._id, role: user.role },
  process.env.JWT_SECRET,
  { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
);

router.post("/register", async (req, res, next) => {
  try {
    const { name, email, password, photoURL, role } = req.body;
    if (!/^(?=.*[a-z])(?=.*[A-Z]).{6,}$/.test(password || "")) return res.status(400).json({ message: "Password must be 6+ characters with uppercase and lowercase letters" });
    if (await User.findOne({ email })) return res.status(409).json({ message: "Email already registered" });
    const user = await User.create({ name, email, password: await bcrypt.hash(password, 12), photoURL, role: role === "manager" ? "manager" : "customer" });
    res.status(201).json({ message: "Registration successful" });
  } catch (error) { next(error); }
});

router.post("/login", async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.body.email?.toLowerCase() });
    if (!user || !(await bcrypt.compare(req.body.password || "", user.password))) return res.status(401).json({ message: "Invalid email or password" });
    if (!user.active) return res.status(403).json({ message: "Account inactive" });
    res.json({ token: tokenFor(user), user: { id: user._id, name: user.name, email: user.email, role: user.role, photoURL: user.photoURL } });
  } catch (error) { next(error); }
});

router.get("/me", authenticate, (req, res) => res.json({ user: req.user }));
router.patch("/profile", authenticate, async (req, res, next) => {
  try {
    const user = await req.user.constructor.findByIdAndUpdate(req.user._id, { name: req.body.name, photoURL: req.body.photoURL }, { new: true }).select("-password");
    res.json({ user });
  } catch (error) { next(error); }
});
export default router;
