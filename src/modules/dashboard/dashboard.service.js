import { dashboardRepository } from "./dashboard.repository.js";

export const dashboardService = {
  async getAdminSummary() {
    const [userStats, storeStats, productStats, orderStats] = await Promise.all([
      dashboardRepository.countUsersByRole(),
      dashboardRepository.countStores(),
      dashboardRepository.countProducts(),
      dashboardRepository.aggregateAdminOrders()
    ]);

    const roleMap = Object.fromEntries(userStats.map(r => [r._id, r.count]));
    const summary = orderStats[0]?.totals[0] || { orders: 0, pending: 0, delivered: 0, revenue: 0 };

    return {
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
    };
  },

  async getManagerSummary(managerId) {
    const store = await dashboardRepository.findStoreByManager(managerId);
    if (!store) {
      return {
        store: null,
        totalProducts: 0, available: 0, lowStock: 0, outOfStock: 0,
        totalOrders: 0, pending: 0, completed: 0, sales: 0,
        charts: { ordersByStatus: [], stockBreakdown: [] }
      };
    }

    const [productAgg, orderAgg] = await Promise.all([
      dashboardRepository.aggregateManagerProducts(store._id),
      dashboardRepository.aggregateManagerOrders(store._id)
    ]);

    const p = productAgg[0] || { totalProducts: 0, available: 0, lowStock: 0, outOfStock: 0 };
    const o = orderAgg[0]?.totals[0] || { totalOrders: 0, pending: 0, completed: 0, sales: 0 };

    return {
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
    };
  },

  async getCustomerSummary(customerId) {
    const [orderAgg] = await dashboardRepository.aggregateCustomerOrders(customerId);
    const t = orderAgg?.totals[0] || {
      totalOrders: 0, pendingOrders: 0, completedOrders: 0, cancelledOrders: 0, totalSpent: 0
    };

    return {
      totalOrders: t.totalOrders,
      pendingOrders: t.pendingOrders,
      completedOrders: t.completedOrders,
      cancelledOrders: t.cancelledOrders,
      totalSpent: t.totalSpent,
      charts: { ordersByStatus: orderAgg?.byStatus || [] }
    };
  }
};
