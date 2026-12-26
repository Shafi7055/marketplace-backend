import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.middleware.js";
import { adminController } from "./admin.controller.js";

const router = Router();
router.use(authenticate, authorize("admin"));

router.get("/managers", adminController.listManagers);
router.patch("/managers/:id/status", adminController.updateManagerStatus);
router.get("/transactions", adminController.listTransactions);
router.get("/stores", adminController.listStores);

export default router;
