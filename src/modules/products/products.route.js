import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.middleware.js";
import { productsController } from "./products.controller.js";

const router = Router();

router.get("/", productsController.list);
router.get("/manager/mine", authenticate, authorize("manager"), productsController.getManagerProducts);
router.get("/:id", productsController.getById);
router.post("/", authenticate, authorize("manager", "admin"), productsController.create);
router.patch("/:id", authenticate, authorize("manager", "admin"), productsController.update);
router.delete("/:id", authenticate, authorize("manager", "admin"), productsController.remove);

export default router;
