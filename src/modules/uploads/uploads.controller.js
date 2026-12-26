import { asyncHandler } from "../../utils/asyncHandler.js";
import { uploadsService } from "./uploads.service.js";

export const uploadsController = {
  uploadImage: asyncHandler(async (req, res) => {
    res.status(201).json(await uploadsService.uploadImage(req.file));
  })
};
