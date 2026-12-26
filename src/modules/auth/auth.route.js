import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware.js";
import { authController } from "./auth.controller.js";

const router = Router();

router.post("/register", authController.register);
router.post("/login", authController.login);
router.post("/google", authController.googleLogin);
router.post("/forgot-password", authController.forgotPassword);
router.get("/me", authenticate, authController.me);
router.patch("/profile", authenticate, authController.updateProfile);

export default router;
