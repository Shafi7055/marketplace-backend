import User from "../../models/User.js";
import Store from "../../models/Store.js";
import Product from "../../models/Product.js";
import Order from "../../models/Order.js";

export const dashboardRepository = {
  countUsersByRole: () => User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
  countStores: () => Store.aggregate([{ $count: "total" }]),
  countProducts: () => Product.aggregate([{ $count: "total" }]),
  aggregateAdminOrders: () =>
    Order.aggregate([
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                orders: { $sum: 1 },
                pending: { $sum: { $cond: [{ $eq: ["$status", "Pending"] }, 1, 0] } },
                delivered: { $sum: { $cond: [{ $eq: ["$status", "Delivered"] }, 1, 0] } },
                revenue: { $sum: { $cond: [{ $eq: ["$paymentStatus", "Paid"] }, "$total", 0] } }
              }
            }
          ],
          byStatus: [
            { $group: { _id: "$status", count: { $sum: 1 } } },
            { $project: { _id: 0, status: "$_id", count: 1 } }
          ],
          revenueByDay: [
            { $match: { paymentStatus: "Paid" } },
            {
              $group: {
                _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                revenue: { $sum: "$total" },
                orders: { $sum: 1 }
              }
            },
            { $sort: { _id: 1 } },
            { $limit: 14 },
            { $project: { _id: 0, date: "$_id", revenue: 1, orders: 1 } }
          ]
        }
      }
    ]),

  findStoreByManager: managerId => Store.findOne({ manager: managerId }),

  aggregateManagerProducts: storeId =>
    Product.aggregate([
      { $match: { store: storeId } },
      {
        $group: {
          _id: null,
          totalProducts: { $sum: 1 },
          available: { $sum: { $cond: [{ $gt: ["$stock", 0] }, 1, 0] } },
          lowStock: { $sum: { $cond: [{ $and: [{ $gt: ["$stock", 0] }, { $lte: ["$stock", 10] }] }, 1, 0] } },
          outOfStock: { $sum: { $cond: [{ $eq: ["$stock", 0] }, 1, 0] } }
        }
      }
    ]),

  aggregateManagerOrders: storeId =>
    Order.aggregate([
      { $match: { store: storeId } },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                totalOrders: { $sum: 1 },
                pending: { $sum: { $cond: [{ $in: ["$status", ["Pending", "Processing"]] }, 1, 0] } },
                completed: { $sum: { $cond: [{ $eq: ["$status", "Delivered"] }, 1, 0] } },
                sales: { $sum: { $cond: [{ $eq: ["$paymentStatus", "Paid"] }, "$total", 0] } }
              }
            }
          ],
          byStatus: [
            { $group: { _id: "$status", count: { $sum: 1 } } },
            { $project: { _id: 0, status: "$_id", count: 1 } }
          ]
        }
      }
    ]),

  aggregateCustomerOrders: customerId =>
    Order.aggregate([
      { $match: { customer: customerId } },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                totalOrders: { $sum: 1 },
                pendingOrders: {
                  $sum: {
                    $cond: [
                      { $in: ["$status", ["Pending", "Processing", "Confirm", "Ready for Delivery", "Out for Delivery"]] },
                      1,
                      0
                    ]
                  }
                },
                completedOrders: { $sum: { $cond: [{ $eq: ["$status", "Delivered"] }, 1, 0] } },
                cancelledOrders: { $sum: { $cond: [{ $eq: ["$status", "Cancelled"] }, 1, 0] } },
                totalSpent: { $sum: { $cond: [{ $eq: ["$paymentStatus", "Paid"] }, "$total", 0] } }
              }
            }
          ],
          byStatus: [
            { $group: { _id: "$status", count: { $sum: 1 } } },
            { $project: { _id: 0, status: "$_id", count: 1 } }
          ]
        }
      }
    ])
};
