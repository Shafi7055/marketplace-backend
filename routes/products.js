import { Router } from "express";
import mongoose from "mongoose";
import Product from "../models/Product.js";
import Store from "../models/Store.js";
import { authenticate, authorize } from "../middleware/auth.js";

const router = Router();

router.get("/", async (req, res, next) => {
  try {
    res.set("Cache-Control", "no-store");
    const {
      search,
      category,
      minPrice,
      maxPrice,
      inStock,
      discounted,
      sort = "newest",
      page = 1,
      limit = 12
    } = req.query;

    const query = {};
    const conditions = [];

    if (search && String(search).trim()) {
      const term = String(search).trim();
      conditions.push({
        $or: [
          { name: { $regex: term, $options: "i" } },
          { description: { $regex: term, $options: "i" } },
          { category: { $regex: term, $options: "i" } }
        ]
      });
    }

    if (category && String(category).trim()) {
      query.category = String(category).trim();
    }

    if (inStock === "true") {
      query.stock = { $gt: 0 };
    }

    if (discounted === "true") {
      conditions.push({
        discountedPrice: { $gt: 0 },
        $expr: { $lt: ["$discountedPrice", "$price"] }
      });
    }

    if (minPrice !== undefined && minPrice !== "" && !Number.isNaN(Number(minPrice))) {
      conditions.push({
        $expr: {
          $gte: [
            { $cond: [{ $and: [{ $gt: ["$discountedPrice", 0] }, { $lt: ["$discountedPrice", "$price"] }] }, "$discountedPrice", "$price"] },
            Number(minPrice)
          ]
        }
      });
    }

    if (maxPrice !== undefined && maxPrice !== "" && !Number.isNaN(Number(maxPrice))) {
      conditions.push({
        $expr: {
          $lte: [
            { $cond: [{ $and: [{ $gt: ["$discountedPrice", 0] }, { $lt: ["$discountedPrice", "$price"] }] }, "$discountedPrice", "$price"] },
            Number(maxPrice)
          ]
        }
      });
    }

    if (conditions.length) {
      query.$and = conditions;
    }

    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safeLimit = Math.min(48, Math.max(1, parseInt(limit, 10) || 12));

    let sortStage = { createdAt: -1 };
    if (sort === "price_asc") sortStage = { effectivePrice: 1, createdAt: -1 };
    else if (sort === "price_desc") sortStage = { effectivePrice: -1, createdAt: -1 };
    else if (sort === "discount") sortStage = { discountAmount: -1, createdAt: -1 };
    else if (sort === "name_asc") sortStage = { name: 1 };

    const [result, categories] = await Promise.all([
      Product.aggregate([
        { $match: query },
        {
          $addFields: {
            effectivePrice: {
              $cond: [
                { $and: [{ $gt: ["$discountedPrice", 0] }, { $lt: ["$discountedPrice", "$price"] }] },
                "$discountedPrice",
                "$price"
              ]
            },
            discountAmount: {
              $cond: [
                { $and: [{ $gt: ["$discountedPrice", 0] }, { $lt: ["$discountedPrice", "$price"] }] },
                { $subtract: ["$price", "$discountedPrice"] },
                0
              ]
            }
          }
        },
        {
          $facet: {
            metadata: [{ $count: "total" }],
            items: [
              { $sort: sortStage },
              { $skip: (safePage - 1) * safeLimit },
              { $limit: safeLimit },
              {
                $lookup: {
                  from: "stores",
                  localField: "store",
                  foreignField: "_id",
                  as: "store"
                }
              },
              { $unwind: { path: "$store", preserveNullAndEmptyArrays: true } }
            ]
          }
        }
      ]),
      Product.distinct("category")
    ]);

    const total = result[0]?.metadata[0]?.total || 0;
    const products = result[0]?.items || [];

    res.json({
      products,
      total,
      page: safePage,
      pages: Math.max(1, Math.ceil(total / safeLimit)),
      categories: categories.sort()
    });
  } catch (error) { next(error); }
});

router.get("/manager/mine", authenticate, authorize("manager"), async (req, res, next) => {
  try {
    const store = await Store.findOne({ manager: req.user._id });
    if (!store) return res.json({ store: null, products: [] });
    const products = await Product.find({ store: store._id }).populate("store").sort({ createdAt: -1 });
    res.json({ store, products });
  } catch (error) { next(error); }
});

router.get("/:id", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid product ID" });
    const product = await Product.findById(req.params.id).populate("store");
    if (!product) return res.status(404).json({ message: "Product not found" });
    res.json(product);
  } catch (error) { next(error); }
});

router.post("/", authenticate, authorize("manager", "admin"), async (req, res, next) => {
  try {
    let store = await Store.findOne({ manager: req.user._id });
    if (req.user.role === "admin" && req.body.store) store = await Store.findById(req.body.store);
    if (!store) return res.status(400).json({ message: "No assigned store found" });

    const { name, description, image, category, unit, price, discountedPrice, stock } = req.body;
    const numericPrice = Number(price);
    const numericDiscount = discountedPrice !== "" && discountedPrice !== undefined ? Number(discountedPrice) : undefined;
    const numericStock = Number(stock);

    if (!name?.trim() || !category?.trim()) return res.status(400).json({ message: "Name and category are required" });
    if (Number.isNaN(numericPrice) || numericPrice < 0) return res.status(400).json({ message: "Valid price is required" });
    if (Number.isNaN(numericStock) || numericStock < 0) return res.status(400).json({ message: "Valid stock quantity is required" });
    if (numericDiscount !== undefined && (Number.isNaN(numericDiscount) || numericDiscount < 0 || numericDiscount >= numericPrice)) {
      return res.status(400).json({ message: "Discounted price must be less than regular price" });
    }

    const created = await Product.create({
      name: name.trim(),
      description: String(description || "").trim(),
      image: String(image || "").trim(),
      category: category.trim(),
      unit: String(unit || "piece").trim(),
      price: numericPrice,
      discountedPrice: numericDiscount,
      stock: numericStock,
      store: store._id
    });
    res.status(201).json(await created.populate("store"));
  } catch (error) { next(error); }
});

router.patch("/:id", authenticate, authorize("manager", "admin"), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid product ID" });
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: "Product not found" });
    if (req.user.role !== "admin") {
      const store = await Store.findById(product.store);
      if (!store || String(store.manager) !== String(req.user._id)) return res.status(403).json({ message: "Forbidden" });
    }

    const allowedFields = ["name", "description", "image", "category", "unit", "price", "discountedPrice", "stock"];
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        if (["price", "stock"].includes(field)) product[field] = Number(req.body[field]);
        else if (field === "discountedPrice") product[field] = req.body[field] === "" || req.body[field] === null ? undefined : Number(req.body[field]);
        else product[field] = String(req.body[field]).trim();
      }
    }
    if (product.discountedPrice !== undefined && product.discountedPrice >= product.price) {
      return res.status(400).json({ message: "Discounted price must be less than regular price" });
    }
    await product.save();
    res.json(await product.populate("store"));
  } catch (error) { next(error); }
});

router.delete("/:id", authenticate, authorize("manager", "admin"), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid product ID" });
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
