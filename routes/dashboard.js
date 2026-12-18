import { Router } from "express";
import User from "../models/User.js";
import Store from "../models/Store.js";
import Product from "../models/Product.js";
import Order from "../models/Order.js";
import { authenticate, authorize } from "../middleware/auth.js";
const router = Router();

router.get("/admin", authenticate, authorize("admin"), async (_req, res, next) => {
  try {
    const [customers, managers, stores, products, orders, pending, delivered, revenue] = await Promise.all([
      User.countDocuments({ role: "customer" }), User.countDocuments({ role: "manager" }), Store.countDocuments(),
      Product.countDocuments(), Order.countDocuments(), Order.countDocuments({ status: "Pending" }),
      Order.countDocuments({ status: "Delivered" }),
      Order.aggregate([{ $match: { paymentStatus: "Paid" } }, { $group: { _id: null, total: { $sum: "$total" } } }])
    ]);
    res.json({ customers, managers, stores, products, orders, pending, delivered, revenue: revenue[0]?.total || 0 });
  } catch (error) { next(error); }
});

router.get("/manager", authenticate, authorize("manager"), async (req, res, next) => {
  try {
    const store = await Store.findOne({ manager: req.user._id });
    if (!store) return res.json({ totalProducts: 0, available: 0, lowStock: 0, outOfStock: 0, totalOrders: 0, pending: 0, completed: 0, sales: 0 });
    const [totalProducts, available, lowStock, outOfStock, totalOrders, pending, completed, sales] = await Promise.all([
      Product.countDocuments({ store: store._id }), Product.countDocuments({ store: store._id, stock: { $gt: 0 } }),
      Product.countDocuments({ store: store._id, stock: { $gt: 0, $lte: 5 } }), Product.countDocuments({ store: store._id, stock: 0 }),
      Order.countDocuments({ store: store._id }), Order.countDocuments({ store: store._id, status: "Pending" }),
      Order.countDocuments({ store: store._id, status: "Delivered" }), Order.aggregate([{ $match: { store: store._id, paymentStatus: "Paid" } }, { $group: { _id: null, total: { $sum: "$total" } } }])
    ]);
    res.json({ totalProducts, available, lowStock, outOfStock, totalOrders, pending, completed, sales: sales[0]?.total || 0 });
  } catch (error) { next(error); }
});
export default router;
