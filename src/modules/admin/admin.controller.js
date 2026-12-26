import { asyncHandler } from "../../utils/asyncHandler.js";
import { adminService } from "./admin.service.js";

export const adminController = {
  listManagers: asyncHandler(async (_req, res) => {
    res.json(await adminService.listManagers());
  }),

  updateManagerStatus: asyncHandler(async (req, res) => {
    res.json(await adminService.toggleManagerStatus(req.params.id, req.body.active));
  }),

  listTransactions: asyncHandler(async (req, res) => {
    res.json(await adminService.listTransactions(req.query.status));
  }),

  listStores: asyncHandler(async (_req, res) => {
    res.json(await adminService.listStores());
  })
};
