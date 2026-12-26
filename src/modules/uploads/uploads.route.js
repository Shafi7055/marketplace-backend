import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.middleware.js";
import { imageUpload } from "../../middleware/upload.middleware.js";
import { uploadsController } from "./uploads.controller.js";

const router = Router();
router.post("/image", authenticate, authorize("manager", "admin"), imageUpload.single("image"), uploadsController.uploadImage);

export default router;
