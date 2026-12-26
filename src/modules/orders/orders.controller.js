import { asyncHandler } from "../../utils/asyncHandler.js";
import { ordersService } from "./orders.service.js";

export const ordersController = {
  create: asyncHandler(async (req, res) => {
    res.status(201).json(await ordersService.create(req.user._id, req.body));
  }),

  listMine: asyncHandler(async (req, res) => {
    res.json(await ordersService.listMine(req.user));
  }),

  updateStatus: asyncHandler(async (req, res) => {
    res.json(await ordersService.updateStatus(req.user, req.params.id, req.body));
  }),

  cancel: asyncHandler(async (req, res) => {
    res.json(await ordersService.cancelByCustomer(req.user._id, req.params.id));
  }),

  paymentResult: asyncHandler(async (req, res) => {
    res.json(await ordersService.recordFailedOrCancelledPayment(req.user._id, req.params.id, req.params.result));
  })
};
