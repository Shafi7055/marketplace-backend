import User from "../../models/User.js";
import Store from "../../models/Store.js";
import Order from "../../models/Order.js";

export const adminRepository = {
  findManagers: () => User.find({ role: "manager" }).select("-password").sort({ createdAt: -1 }),
  updateManagerStatus: (id, active) =>
    User.findOneAndUpdate({ _id: id, role: "manager" }, { active }, { new: true }).select("-password"),
  findTransactions: filter =>
    Order.find(filter)
      .populate("customer", "name email")
      .populate("store", "name")
      .sort({ createdAt: -1 }),
  findStores: () => Store.find().populate("manager", "name email").sort({ name: 1 })
};
