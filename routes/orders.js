import { Router } from "express";
import mongoose from "mongoose";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import Store from "../models/Store.js";
import { authenticate, authorize } from "../middleware/auth.js";

const router = Router();
const VALID_STATUSES = ["Pending", "Processing", "Confirm", "Ready for Delivery", "Out for Delivery", "Delivered", "Cancelled"];

router.post("/", authenticate, authorize("customer"), async (req, res, next) => {
  try {
    const { store, items, address, paymentMethod = "cod" } = req.body;
    if (!mongoose.isValidObjectId(store)) {
      return res.status(400).json({ message: "Your cart has an invalid store. Remove unavailable items and add them again from the shop." });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "Your cart is empty." });
    }
    if (items.some(item => !mongoose.isValidObjectId(item?.product))) {
      return res.status(400).json({ message: "Your cart contains an invalid product. Remove unavailable items and add them again from the shop." });
    }
    if (items.some(item => !Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1)) {
      return res.status(400).json({ message: "Each order item must have a quantity of at least one." });
    }
    if (!address?.name?.trim() || !address?.phone?.trim() || !address?.address?.trim() || !address?.city?.trim()) {
      return res.status(400).json({ message: "Complete delivery address details are required." });
    }

    const productIds = [...new Set(items.map(item => String(item.product)))];
    const availableProducts = await Product.find({ _id: { $in: productIds }, store });
    if (availableProducts.length !== productIds.length) {
      return res.status(400).json({ message: "Some cart products are unavailable or belong to a different store. Update your cart and try again." });
    }

    const productMap = new Map(availableProducts.map(p => [String(p._id), p]));
    let subtotal = 0;
    let discount = 0;
    const verifiedItems = [];

    for (const item of items) {
      const dbProduct = productMap.get(String(item.product));
      const qty = Number(item.quantity);
      if (dbProduct.stock < qty) {
        return res.status(400).json({ message: `Only ${dbProduct.stock} unit(s) of ${dbProduct.name} are available.` });
      }
      const hasDiscount = dbProduct.discountedPrice > 0 && dbProduct.discountedPrice < dbProduct.price;
      const unitPrice = hasDiscount ? dbProduct.discountedPrice : dbProduct.price;
      subtotal += unitPrice * qty;
      if (hasDiscount) discount += (dbProduct.price - dbProduct.discountedPrice) * qty;
      verifiedItems.push({
        product: dbProduct._id,
        name: dbProduct.name,
        price: unitPrice,
        regularPrice: dbProduct.price,
        unit: dbProduct.unit,
        quantity: qty
      });
    }

    const deliveryCharge = subtotal >= 1000 ? 0 : 60;
    const total = subtotal + deliveryCharge;

    await Promise.all(
      verifiedItems.map(item =>
        Product.findByIdAndUpdate(item.product, { $inc: { stock: -item.quantity } })
      )
    );

    const order = await Order.create({
      customer: req.user._id,
      store,
      items: verifiedItems,
      address: {
        name: String(address.name).trim(),
        phone: String(address.phone).trim(),
        address: String(address.address).trim(),
        city: String(address.city).trim(),
        postalCode: String(address.postalCode || "").trim()
      },
      subtotal,
      discount,
      deliveryCharge,
      total,
      paymentMethod: paymentMethod === "stripe" ? "stripe" : "cod"
    });

    res.status(201).json(await order.populate("store", "name address"));
  } catch (error) { next(error); }
});

router.get("/mine", authenticate, async (req, res, next) => {
  try {
    const query = req.user.role === "customer" ? { customer: req.user._id } : {};
    if (req.user.role === "manager") {
      const store = await Store.findOne({ manager: req.user._id });
      if (!store) return res.json([]);
      query.store = store._id;
    }
    res.json(
      await Order.find(query)
        .populate("customer", "name email photoURL")
        .populate("store", "name address")
        .populate("items.product", "name image unit")
        .sort({ createdAt: -1 })
    );
  } catch (error) { next(error); }
});

router.patch("/:id/status", authenticate, authorize("manager", "admin"), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid order ID" });
    if (!VALID_STATUSES.includes(req.body.status)) return res.status(400).json({ message: "Invalid order status" });

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: "Order not found" });
    if (req.user.role === "manager") {
      const store = await Store.findOne({ manager: req.user._id });
      if (!store || String(order.store) !== String(store._id)) return res.status(403).json({ message: "Forbidden" });
    }

    const previousStatus = order.status;
    order.status = req.body.status;
    if (req.body.paymentStatus && ["Paid", "Unpaid"].includes(req.body.paymentStatus)) {
      order.paymentStatus = req.body.paymentStatus;
      if (req.body.paymentStatus === "Paid" && !order.paidAt) order.paidAt = new Date();
    }
    if (previousStatus !== "Cancelled" && order.status === "Cancelled") {
      await Promise.all(
        order.items.map(item =>
          item.product ? Product.findByIdAndUpdate(item.product, { $inc: { stock: item.quantity } }) : Promise.resolve()
        )
      );
    }
    await order.save();
    res.json(order);
  } catch (error) { next(error); }
});

router.patch("/:id/cancel", authenticate, authorize("customer"), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid order ID" });
    const order = await Order.findOne({ _id: req.params.id, customer: req.user._id });
    if (!order) return res.status(404).json({ message: "Order not found" });
    if (!["Pending", "Processing"].includes(order.status)) {
      return res.status(400).json({ message: "Order can no longer be cancelled" });
    }
    order.status = "Cancelled";
    await Promise.all(
      order.items.map(item =>
        item.product ? Product.findByIdAndUpdate(item.product, { $inc: { stock: item.quantity } }) : Promise.resolve()
      )
    );
    await order.save();
    res.json(order);
  } catch (error) { next(error); }
});

router.post("/:id/payment/:result", authenticate, authorize("customer"), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid order ID" });
    const order = await Order.findOne({ _id: req.params.id, customer: req.user._id });
    if (!order) return res.status(404).json({ message: "Order not found" });
    if (!["fail", "cancel"].includes(req.params.result)) {
      return res.status(400).json({ message: "Paid confirmation is verified via Stripe webhook or session verification." });
    }
    order.paymentStatus = "Unpaid";
    await order.save();
    res.json(order);
  } catch (error) { next(error); }
});

export default router;
