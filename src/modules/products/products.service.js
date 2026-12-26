import mongoose from "mongoose";
import { ApiError } from "../../utils/apiError.js";
import { productsRepository } from "./products.repository.js";

function buildSortStage(sort) {
  if (sort === "price_asc") return { effectivePrice: 1, createdAt: -1 };
  if (sort === "price_desc") return { effectivePrice: -1, createdAt: -1 };
  if (sort === "discount") return { discountAmount: -1, createdAt: -1 };
  if (sort === "name_asc") return { name: 1 };
  return { createdAt: -1 };
}

export const productsService = {
  async list(queryParams) {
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
    } = queryParams;

    const match = {};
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

    if (category && String(category).trim()) match.category = String(category).trim();
    if (inStock === "true") match.stock = { $gt: 0 };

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

    if (conditions.length) match.$and = conditions;

    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safeLimit = Math.min(48, Math.max(1, parseInt(limit, 10) || 12));

    const [result, categories] = await Promise.all([
      productsRepository.searchCatalog({
        match,
        sortStage: buildSortStage(sort),
        skip: (safePage - 1) * safeLimit,
        limit: safeLimit
      }),
      productsRepository.distinctCategories()
    ]);

    const total = result[0]?.metadata[0]?.total || 0;
    const products = result[0]?.items || [];

    return {
      products,
      total,
      page: safePage,
      pages: Math.max(1, Math.ceil(total / safeLimit)),
      categories: categories.sort()
    };
  },

  async getById(id) {
    if (!mongoose.isValidObjectId(id)) throw new ApiError(400, "Invalid product ID");
    const product = await productsRepository.findByIdWithStore(id);
    if (!product) throw new ApiError(404, "Product not found");
    return product;
  },

  async getManagerProducts(managerId) {
    const store = await productsRepository.findStoreByManager(managerId);
    if (!store) return { store: null, products: [] };
    const products = await productsRepository.findByStore(store._id);
    return { store, products };
  },

  async create(user, body) {
    let store = await productsRepository.findStoreByManager(user._id);
    if (user.role === "admin" && body.store) store = await productsRepository.findStoreById(body.store);
    if (!store) throw new ApiError(400, "No assigned store found");

    const { name, description, image, category, unit, price, discountedPrice, stock } = body;
    const numericPrice = Number(price);
    const numericDiscount = discountedPrice !== "" && discountedPrice !== undefined && discountedPrice !== null
      ? Number(discountedPrice)
      : undefined;
    const numericStock = Number(stock);

    if (!name?.trim() || !category?.trim()) throw new ApiError(400, "Name and category are required");
    if (Number.isNaN(numericPrice) || numericPrice < 0) throw new ApiError(400, "Valid price is required");
    if (Number.isNaN(numericStock) || numericStock < 0) throw new ApiError(400, "Valid stock quantity is required");
    if (numericDiscount !== undefined && (Number.isNaN(numericDiscount) || numericDiscount < 0 || numericDiscount >= numericPrice)) {
      throw new ApiError(400, "Discounted price must be less than regular price");
    }

    return productsRepository.create({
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
  },

  async update(user, id, body) {
    if (!mongoose.isValidObjectId(id)) throw new ApiError(400, "Invalid product ID");
    const product = await productsRepository.findById(id);
    if (!product) throw new ApiError(404, "Product not found");

    if (user.role !== "admin") {
      const store = await productsRepository.findStoreById(product.store);
      if (!store || String(store.manager) !== String(user._id)) throw new ApiError(403, "Forbidden");
    }

    const allowedFields = ["name", "description", "image", "category", "unit", "price", "discountedPrice", "stock"];
    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        if (["price", "stock"].includes(field)) product[field] = Number(body[field]);
        else if (field === "discountedPrice") product[field] = body[field] === "" || body[field] === null ? undefined : Number(body[field]);
        else product[field] = String(body[field]).trim();
      }
    }

    if (product.discountedPrice !== undefined && product.discountedPrice >= product.price) {
      throw new ApiError(400, "Discounted price must be less than regular price");
    }

    return productsRepository.saveWithStore(product);
  },

  async remove(user, id) {
    if (!mongoose.isValidObjectId(id)) throw new ApiError(400, "Invalid product ID");
    const product = await productsRepository.findById(id);
    if (!product) throw new ApiError(404, "Product not found");

    if (user.role !== "admin") {
      const store = await productsRepository.findStoreById(product.store);
      if (!store || String(store.manager) !== String(user._id)) throw new ApiError(403, "Forbidden");
    }

    await productsRepository.remove(product);
    return { message: "Product deleted" };
  }
};
