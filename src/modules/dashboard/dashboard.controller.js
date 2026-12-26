import { asyncHandler } from "../../utils/asyncHandler.js";
import { dashboardService } from "./dashboard.service.js";

export const dashboardController = {
  admin: asyncHandler(async (_req, res) => {
    res.json(await dashboardService.getAdminSummary());
  }),

  manager: asyncHandler(async (req, res) => {
    res.json(await dashboardService.getManagerSummary(req.user._id));
  }),

  customer: asyncHandler(async (req, res) => {
    res.json(await dashboardService.getCustomerSummary(req.user._id));
  })
};
