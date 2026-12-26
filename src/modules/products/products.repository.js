import Product from "../../models/Product.js";
import Store from "../../models/Store.js";

export const productsRepository = {
  searchCatalog({ match, sortStage, skip, limit }) {
    return Product.aggregate([
      { $match: match },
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
            { $skip: skip },
            { $limit: limit },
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
    ]);
  },

  distinctCategories: () => Product.distinct("category"),
  findById: id => Product.findById(id),
  findByIdWithStore: id => Product.findById(id).populate("store"),
  findByStore: storeId => Product.find({ store: storeId }).populate("store").sort({ createdAt: -1 }),
  findStoreByManager: managerId => Store.findOne({ manager: managerId }),
  findStoreById: id => Store.findById(id),
  create: async data => (await Product.create(data)).populate("store"),
  saveWithStore: async product => {
    await product.save();
    return product.populate("store");
  },
  remove: product => product.deleteOne()
};
