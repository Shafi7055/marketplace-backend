import { Router } from "express";
import User from "../models/User.js";
import Store from "../models/Store.js";
import Product from "../models/Product.js";
import Order from "../models/Order.js";
import { authenticate, authorize } from "../middleware/auth.js";

const router = Router();

router.get("/admin", authenticate, authorize("admin"), async (_req, res, next) => {
  try {
    const [userStats, storeStats, productStats, orderStats] = await Promise.all([
      User.aggregate([
        {
          $group: {
            _id: "$role",
            count: { $sum: 1 }
          }
        }
      ]),
      Store.aggregate([{ $count: "total" }]),
      Product.aggregate([{ $count: "total" }]),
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
      ])
    ]);

    const roleMap = Object.fromEntries(userStats.map(r => [r._id, r.count]));
    const summary = orderStats[0]?.totals[0] || { orders: 0, pending: 0, delivered: 0, revenue: 0 };

    res.json({
      customers: roleMap.customer || 0,
      managers: roleMap.manager || 0,
      stores: storeStats[0]?.total || 0,
      products: productStats[0]?.total || 0,
      orders: summary.orders,
      pending: summary.pending,
      delivered: summary.delivered,
      revenue: summary.revenue,
      charts: {
        ordersByStatus: orderStats[0]?.byStatus || [],
        revenueByDay: orderStats[0]?.revenueByDay || []
      }
    });
  } catch (error) { next(error); }
});

router.get("/manager", authenticate, authorize("manager"), async (req, res, next) => {
  try {
    const store = await Store.findOne({ manager: req.user._id });
    if (!store) {
      return res.json({
        store: null,
        totalProducts: 0, available: 0, lowStock: 0, outOfStock: 0,
        totalOrders: 0, pending: 0, completed: 0, sales: 0,
        charts: { ordersByStatus: [], stockBreakdown: [] }
      });
    }

    const [productAgg, orderAgg] = await Promise.all([
      Product.aggregate([
        { $match: { store: store._id } },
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
      Order.aggregate([
        { $match: { store: store._id } },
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
      ])
    ]);

    const p = productAgg[0] || { totalProducts: 0, available: 0, lowStock: 0, outOfStock: 0 };
    const o = orderAgg[0]?.totals[0] || { totalOrders: 0, pending: 0, completed: 0, sales: 0 };

    res.json({
      store: { _id: store._id, name: store.name, address: store.address },
      totalProducts: p.totalProducts,
      available: p.available,
      lowStock: p.lowStock,
      outOfStock: p.outOfStock,
      totalOrders: o.totalOrders,
      pending: o.pending,
      completed: o.completed,
      sales: o.sales,
      charts: {
        ordersByStatus: orderAgg[0]?.byStatus || [],
        stockBreakdown: [
          { name: "Healthy Stock", count: Math.max(0, p.available - p.lowStock) },
          { name: "Low Stock", count: p.lowStock },
          { name: "Out of Stock", count: p.outOfStock }
        ]
      }
    });
  } catch (error) { next(error); }
});

router.get("/customer", authenticate, authorize("customer"), async (req, res, next) => {
  try {
    const [orderAgg] = await Order.aggregate([
      { $match: { customer: req.user._id } },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                totalOrders: { $sum: 1 },
                pendingOrders: { $sum: { $cond: [{ $in: ["$status", ["Pending", "Processing", "Confirm", "Ready for Delivery", "Out for Delivery"]] }, 1, 0] } },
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
    ]);

    const t = orderAgg?.totals[0] || { totalOrders: 0, pendingOrders: 0, completedOrders: 0, cancelledOrders: 0, totalSpent: 0 };
    res.json({
      totalOrders: t.totalOrders,
      pendingOrders: t.pendingOrders,
      completedOrders: t.completedOrders,
      cancelledOrders: t.cancelledOrders,
      totalSpent: t.totalSpent,
      charts: { ordersByStatus: orderAgg?.byStatus || [] }
    });
  } catch (error) { next(error); }
});

export default router;
