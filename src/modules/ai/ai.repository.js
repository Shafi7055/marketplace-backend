import Product from "../../models/Product.js";

export const aiRepository = {
  getCatalogSnapshot: (limit = 40) =>
    Product.find().populate("store", "name").limit(limit).lean()
};
