import { Router } from "express";
import User from "../models/User.js";
import Store from "../models/Store.js";
import Order from "../models/Order.js";
import { authenticate, authorize } from "../middleware/auth.js";
const router = Router();
router.use(authenticate, authorize("admin"));

router.get("/managers", async (_req, res, next) => {
  try { res.json(await User.find({ role: "manager" }).select("-password").sort({ createdAt: -1 })); }
  catch (error) { next(error); }
});

router.patch("/managers/:id/status", async (req, res, next) => {
  try {
    const user = await User.findOneAndUpdate({ _id: req.params.id, role: "manager" }, { active: Boolean(req.body.active) }, { new: true }).select("-password");
    if (!user) return res.status(404).json({ message: "Store manager not found" });
    res.json(user);
  } catch (error) { next(error); }
});

router.get("/transactions", async (req, res, next) => {
  try {
    const filter = req.query.status ? { paymentStatus: req.query.status } : {};
    res.json(await Order.find(filter).populate("customer", "name email").populate("store", "name").sort({ createdAt: -1 }));
  } catch (error) { next(error); }
});

router.get("/stores", async (_req, res, next) => {
  try { res.json(await Store.find().populate("manager", "name email").sort({ name: 1 })); }
  catch (error) { next(error); }
});

export default router;
