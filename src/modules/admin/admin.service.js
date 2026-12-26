import { ApiError } from "../../utils/apiError.js";
import { adminRepository } from "./admin.repository.js";

export const adminService = {
  listManagers: () => adminRepository.findManagers(),

  async toggleManagerStatus(id, active) {
    const user = await adminRepository.updateManagerStatus(id, Boolean(active));
    if (!user) throw new ApiError(404, "Store manager not found");
    return user;
  },

  listTransactions(status) {
    const filter = status ? { paymentStatus: status } : {};
    return adminRepository.findTransactions(filter);
  },

  listStores: () => adminRepository.findStores()
};
