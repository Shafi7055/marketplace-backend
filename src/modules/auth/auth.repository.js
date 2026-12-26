import User from "../../models/User.js";
import Store from "../../models/Store.js";

export const authRepository = {
  findUserByEmail: email => User.findOne({ email }),
  createUser: data => User.create(data),
  updateUserById: (id, updates) => User.findByIdAndUpdate(id, updates, { new: true }).select("-password"),
  createStore: data => Store.create(data),
  updateStoreByManager: (managerId, updates) => Store.findOneAndUpdate({ manager: managerId }, updates, { new: true })
};
