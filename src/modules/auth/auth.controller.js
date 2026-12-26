import { asyncHandler } from "../../utils/asyncHandler.js";
import { authService } from "./auth.service.js";

export const authController = {
  register: asyncHandler(async (req, res) => {
    const result = await authService.register(req.body);
    res.status(201).json(result);
  }),

  login: asyncHandler(async (req, res) => {
    const result = await authService.login(req.body);
    res.json(result);
  }),

  googleLogin: asyncHandler(async (req, res) => {
    const result = await authService.googleLogin(req.body);
    res.json(result);
  }),

  forgotPassword: asyncHandler(async (req, res) => {
    const result = await authService.forgotPassword(req.body);
    res.json(result);
  }),

  me: (req, res) => {
    res.json({ user: authService.toPublicUser(req.user) });
  },

  updateProfile: asyncHandler(async (req, res) => {
    const result = await authService.updateProfile(req.user, req.body);
    res.json(result);
  })
};
