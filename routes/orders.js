import { Router } from "express";
import Order from "../models/Order.js";
import Store from "../models/Store.js";
import { authenticate, authorize } from "../middleware/auth.js";
const router = Router();

router.post("/", authenticate, authorize("customer"), async (req, res, next) => {
  try {
    const { store, items, address, total } = req.body;
    const order = await Order.create({ customer: req.user._id, store, items, address, total });
    res.status(201).json(order);
  } catch (error) { next(error); }
});
router.get("/mine", authenticate, async (req, res, next) => {
  try {
    const query = req.user.role === "customer" ? { customer: req.user._id } : {};
    if (req.user.role === "manager") query.store = (await Store.findOne({ manager: req.user._id }))?._id;
    res.json(await Order.find(query).populate("customer", "name email").populate("store").populate("items.product").sort({ createdAt: -1 }));
  } catch (error) { next(error); }
});
router.patch("/:id/status", authenticate, authorize("manager", "admin"), async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: "Order not found" });
    if (req.user.role === "manager" && String(order.store) !== String((await Store.findOne({ manager: req.user._id }))?._id)) return res.status(403).json({ message: "Forbidden" });
    order.status = req.body.status;
    if (req.body.paymentStatus) order.paymentStatus = req.body.paymentStatus;
    await order.save();
    res.json(order);
  } catch (error) { next(error); }
});
export default router;
