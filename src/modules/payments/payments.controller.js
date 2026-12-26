import { asyncHandler } from "../../utils/asyncHandler.js";
import { paymentsService } from "./payments.service.js";

export const paymentsController = {
  createCheckoutSession: asyncHandler(async (req, res) => {
    res.json(await paymentsService.createCheckoutSession(req.user, req.body.orderId));
  }),

  verifySession: asyncHandler(async (req, res) => {
    res.json(await paymentsService.verifySession(req.user._id, req.query.session_id));
  }),

  webhook: async (req, res) => {
    try {
      res.json(await paymentsService.handleWebhook(req.body, req.headers["stripe-signature"]));
    } catch (error) {
      res.status(error.status || 400).send(error.message);
    }
  }
};
