import Order from "../../models/Order.js";
import Product from "../../models/Product.js";
import Store from "../../models/Store.js";

export const ordersRepository = {
  findProductsInStore: (productIds, storeId) => Product.find({ _id: { $in: productIds }, store: storeId }),
  adjustProductStock: (productId, delta) => Product.findByIdAndUpdate(productId, { $inc: { stock: delta } }),
  findStoreByManager: managerId => Store.findOne({ manager: managerId }),
  create: async data => (await Order.create(data)).populate("store", "name address"),
  findByQuery: query =>
    Order.find(query)
      .populate("customer", "name email photoURL")
      .populate("store", "name address")
      .populate("items.product", "name image unit")
      .sort({ createdAt: -1 }),
  findById: id => Order.findById(id),
  findByIdAndCustomer: (id, customerId) => Order.findOne({ _id: id, customer: customerId }),
  save: order => order.save()
};
