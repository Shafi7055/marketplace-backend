import mongoose from "mongoose";
import { ApiError } from "../../utils/apiError.js";
import { ordersRepository } from "./orders.repository.js";

const VALID_STATUSES = [
  "Pending",
  "Processing",
  "Confirm",
  "Ready for Delivery",
  "Out for Delivery",
  "Delivered",
  "Cancelled"
];

export const ordersService = {
  async create(customerId, body) {
    const { store, items, address, paymentMethod = "cod" } = body;

    if (!mongoose.isValidObjectId(store)) {
      throw new ApiError(400, "Your cart has an invalid store. Remove unavailable items and add them again from the shop.");
    }
    if (!Array.isArray(items) || items.length === 0) {
      throw new ApiError(400, "Your cart is empty.");
    }
    if (items.some(item => !mongoose.isValidObjectId(item?.product))) {
      throw new ApiError(400, "Your cart contains an invalid product. Remove unavailable items and add them again from the shop.");
    }
    if (items.some(item => !Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1)) {
      throw new ApiError(400, "Each order item must have a quantity of at least one.");
    }
    if (!address?.name?.trim() || !address?.phone?.trim() || !address?.address?.trim() || !address?.city?.trim()) {
      throw new ApiError(400, "Complete delivery address details are required.");
    }

    const productIds = [...new Set(items.map(item => String(item.product)))];
    const availableProducts = await ordersRepository.findProductsInStore(productIds, store);
    if (availableProducts.length !== productIds.length) {
      throw new ApiError(400, "Some cart products are unavailable or belong to a different store. Update your cart and try again.");
    }

    const productMap = new Map(availableProducts.map(p => [String(p._id), p]));
    let subtotal = 0;
    let discount = 0;
    const verifiedItems = [];

    for (const item of items) {
      const dbProduct = productMap.get(String(item.product));
      const qty = Number(item.quantity);
      if (dbProduct.stock < qty) {
        throw new ApiError(400, `Only ${dbProduct.stock} unit(s) of ${dbProduct.name} are available.`);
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
      verifiedItems.map(item => ordersRepository.adjustProductStock(item.product, -item.quantity))
    );

    return ordersRepository.create({
      customer: customerId,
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
  },

  async listMine(user) {
    const query = user.role === "customer" ? { customer: user._id } : {};
    if (user.role === "manager") {
      const store = await ordersRepository.findStoreByManager(user._id);
      if (!store) return [];
      query.store = store._id;
    }
    return ordersRepository.findByQuery(query);
  },

  async updateStatus(user, id, body) {
    if (!mongoose.isValidObjectId(id)) throw new ApiError(400, "Invalid order ID");
    if (!VALID_STATUSES.includes(body.status)) throw new ApiError(400, "Invalid order status");

    const order = await ordersRepository.findById(id);
    if (!order) throw new ApiError(404, "Order not found");

    if (user.role === "manager") {
      const store = await ordersRepository.findStoreByManager(user._id);
      if (!store || String(order.store) !== String(store._id)) throw new ApiError(403, "Forbidden");
    }

    const previousStatus = order.status;
    order.status = body.status;

    if (body.paymentStatus && ["Paid", "Unpaid"].includes(body.paymentStatus)) {
      order.paymentStatus = body.paymentStatus;
      if (body.paymentStatus === "Paid" && !order.paidAt) order.paidAt = new Date();
    }

    if (previousStatus !== "Cancelled" && order.status === "Cancelled") {
      await Promise.all(
        order.items.map(item =>
          item.product ? ordersRepository.adjustProductStock(item.product, item.quantity) : Promise.resolve()
        )
      );
    }

    return ordersRepository.save(order);
  },

  async cancelByCustomer(customerId, id) {
    if (!mongoose.isValidObjectId(id)) throw new ApiError(400, "Invalid order ID");
    const order = await ordersRepository.findByIdAndCustomer(id, customerId);
    if (!order) throw new ApiError(404, "Order not found");
    if (!["Pending", "Processing"].includes(order.status)) {
      throw new ApiError(400, "Order can no longer be cancelled");
    }

    order.status = "Cancelled";
    await Promise.all(
      order.items.map(item =>
        item.product ? ordersRepository.adjustProductStock(item.product, item.quantity) : Promise.resolve()
      )
    );

    return ordersRepository.save(order);
  },

  async recordFailedOrCancelledPayment(customerId, id, result) {
    if (!mongoose.isValidObjectId(id)) throw new ApiError(400, "Invalid order ID");
    const order = await ordersRepository.findByIdAndCustomer(id, customerId);
    if (!order) throw new ApiError(404, "Order not found");
    if (!["fail", "cancel"].includes(result)) {
      throw new ApiError(400, "Paid confirmation is verified via Stripe webhook or session verification.");
    }
    order.paymentStatus = "Unpaid";
    return ordersRepository.save(order);
  }
};
