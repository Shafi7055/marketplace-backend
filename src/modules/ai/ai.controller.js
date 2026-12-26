import { asyncHandler } from "../../utils/asyncHandler.js";
import { aiService } from "./ai.service.js";

export const aiController = {
  chat: asyncHandler(async (req, res) => {
    res.json(await aiService.chat(req.body.message));
  })
};
