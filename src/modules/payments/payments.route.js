import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.middleware.js";
import { paymentsController } from "./payments.controller.js";

const router = Router();

router.post("/checkout-session", authenticate, authorize("customer", "admin"), paymentsController.createCheckoutSession);
router.get("/verify-session", authenticate, authorize("customer"), paymentsController.verifySession);

export default router;
