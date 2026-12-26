import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Store from "../models/Store.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

const tokenFor = user => jwt.sign(
  { id: user._id, role: user.role },
  process.env.JWT_SECRET,
  { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
);

const publicUser = user => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  photoURL: user.photoURL || "",
  active: user.active
});

router.post("/register", async (req, res, next) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const photoURL = String(req.body.photoURL || "").trim();
    const role = req.body.role === "manager" ? "manager" : "customer";

    if (!name) return res.status(400).json({ message: "Name is required" });
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ message: "A valid email is required" });
    if (!/^(?=.*[a-z])(?=.*[A-Z]).{6,}$/.test(password)) {
      return res.status(400).json({ message: "Password must be at least 6 characters with uppercase and lowercase letters" });
    }
    if (await User.findOne({ email })) return res.status(409).json({ message: "Email already registered" });

    const user = await User.create({
      name,
      email,
      password: await bcrypt.hash(password, 12),
      photoURL,
      role
    });

    if (role === "manager") {
      await Store.create({
        name: `${name}'s Market`,
        address: "Update store address",
        manager: user._id
      });
    }

    res.status(201).json({ message: "Registration successful", user: publicUser(user) });
  } catch (error) { next(error); }
});

router.post("/login", async (req, res, next) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const user = await User.findOne({ email });
    if (!user || !user.password || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }
    if (!user.active) return res.status(403).json({ message: "Your account has been deactivated. Please contact support." });
    res.json({ token: tokenFor(user), user: publicUser(user) });
  } catch (error) { next(error); }
});

router.post("/google", async (req, res, next) => {
  try {
    const credential = String(req.body.credential || "").trim();
    const requestedRole = req.body.role === "manager" ? "manager" : "customer";
    if (!credential) return res.status(400).json({ message: "Google credential token is required" });

    const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
    const payload = await verifyRes.json();
    if (!verifyRes.ok || !payload.email || payload.email_verified !== "true") {
      return res.status(401).json({ message: "Invalid Google authentication token" });
    }
    if (process.env.GOOGLE_CLIENT_ID && payload.aud !== process.env.GOOGLE_CLIENT_ID) {
      return res.status(401).json({ message: "Google client ID mismatch" });
    }

    const email = payload.email.toLowerCase();
    let user = await User.findOne({ email });
    if (!user) {
      user = await User.create({
        name: payload.name || email.split("@")[0],
        email,
        googleId: payload.sub,
        photoURL: payload.picture || "",
        role: requestedRole
      });
      if (requestedRole === "manager") {
        await Store.create({
          name: `${user.name}'s Market`,
          address: "Update store address",
          manager: user._id
        });
      }
    } else if (!user.googleId) {
      user.googleId = payload.sub;
      if (!user.photoURL && payload.picture) user.photoURL = payload.picture;
      await user.save();
    }

    if (!user.active) return res.status(403).json({ message: "Your account has been deactivated. Please contact support." });
    res.json({ token: tokenFor(user), user: publicUser(user) });
  } catch (error) { next(error); }
});

router.post("/forgot-password", async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
    return res.status(400).json({ message: "Please enter a valid email address." });
  }
  return res.json({
    message: "If an account exists for that email, a password reset link would be sent. Please contact an administrator if email delivery is not configured."
  });
});

router.get("/me", authenticate, (req, res) => res.json({ user: publicUser(req.user) }));

router.patch("/profile", authenticate, async (req, res, next) => {
  try {
    const updates = {};
    if (req.body.name !== undefined) {
      const name = String(req.body.name).trim();
      if (!name) return res.status(400).json({ message: "Name cannot be empty" });
      updates.name = name;
    }
    if (req.body.photoURL !== undefined) {
      updates.photoURL = String(req.body.photoURL).trim();
    }
    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true }).select("-password");
    if (req.user.role === "manager" && req.body.storeName !== undefined) {
      const storeName = String(req.body.storeName).trim();
      const storeAddress = req.body.storeAddress !== undefined ? String(req.body.storeAddress).trim() : undefined;
      if (storeName) {
        const storeUpdate = { name: storeName };
        if (storeAddress !== undefined) storeUpdate.address = storeAddress;
        await Store.findOneAndUpdate({ manager: req.user._id }, storeUpdate);
      }
    }
    res.json({ user: publicUser(user) });
  } catch (error) { next(error); }
});

export default router;
