import { Router } from "express";
import Product from "../models/Product.js";
import Store from "../models/Store.js";
import { authenticate, authorize } from "../middleware/auth.js";
const router = Router();

router.get("/", async (req, res, next) => {
  try {
    res.set("Cache-Control", "no-store");
    const { search, category, page = 1, limit = 12 } = req.query;
    const query = {};
    if (search) query.name = { $regex: search, $options: "i" };
    if (category) query.category = category;
    const [products, total] = await Promise.all([
      Product.find(query).populate("store").skip((Number(page)-1)*Number(limit)).limit(Number(limit)).sort({ createdAt: -1 }),
      Product.countDocuments(query)
    ]);
    res.json({ products, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
  } catch (error) { next(error); }
});

router.get("/:id", async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id).populate("store");
    if (!product) return res.status(404).json({ message: "Product not found" });
    res.json(product);
  } catch (error) { next(error); }
});

router.get("/manager/mine", authenticate, authorize("manager"), async (req, res, next) => {
  try {
    const store = await Store.findOne({ manager: req.user._id });
    if (!store) return res.json([]);
    res.json(await Product.find({ store: store._id }).populate("store").sort({ createdAt: -1 }));
  } catch (error) { next(error); }
});

router.post("/", authenticate, authorize("manager", "admin"), async (req, res, next) => {
  try {
    let store = await Store.findOne({ manager: req.user._id });
    if (req.user.role === "admin" && req.body.store) store = await Store.findById(req.body.store);
    if (!store) return res.status(400).json({ message: "No assigned store found" });
    res.status(201).json(await Product.create({ ...req.body, store: store._id }));
  } catch (error) { next(error); }
});

router.patch("/:id", authenticate, authorize("manager", "admin"), async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: "Product not found" });
    if (req.user.role !== "admin" && String((await Store.findById(product.store)).manager) !== String(req.user._id)) return res.status(403).json({ message: "Forbidden" });
    Object.assign(product, req.body);
    await product.save();
    res.json(product);
  } catch (error) { next(error); }
});

router.delete("/:id", authenticate, authorize("manager", "admin"), async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: "Product not found" });
    if (req.user.role !== "admin") {
      const store = await Store.findById(product.store);
      if (!store || String(store.manager) !== String(req.user._id)) return res.status(403).json({ message: "Forbidden" });
    }
    await product.deleteOne();
    res.json({ message: "Product deleted" });
  } catch (error) { next(error); }
});
export default router;
