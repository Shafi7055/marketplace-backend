import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.middleware.js";
import { ordersController } from "./orders.controller.js";

const router = Router();

router.post("/", authenticate, authorize("customer", "admin"), ordersController.create);
router.get("/mine", authenticate, ordersController.listMine);
router.patch("/:id/status", authenticate, authorize("manager", "admin"), ordersController.updateStatus);
router.patch("/:id/cancel", authenticate, authorize("customer"), ordersController.cancel);
router.post("/:id/payment/:result", authenticate, authorize("customer"), ordersController.paymentResult);

export default router;
