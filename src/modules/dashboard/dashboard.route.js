import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.middleware.js";
import { dashboardController } from "./dashboard.controller.js";

const router = Router();

router.get("/admin", authenticate, authorize("admin"), dashboardController.admin);
router.get("/manager", authenticate, authorize("manager"), dashboardController.manager);
router.get("/customer", authenticate, authorize("customer"), dashboardController.customer);

export default router;
