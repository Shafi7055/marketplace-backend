import { env } from "../../config/env.js";
import { ApiError } from "../../utils/apiError.js";
import { uploadsRepository } from "./uploads.repository.js";

export const uploadsService = {
  async uploadImage(file) {
    if (!file) throw new ApiError(400, "A JPG, PNG, or WebP image is required");
    if (!env.imgbbApiKey) throw new ApiError(503, "Image upload is not configured");

    const { ok, data } = await uploadsRepository.uploadToImgBB(file.buffer.toString("base64"));
    if (!ok || !data.success) {
      throw new ApiError(502, data.error?.message || "ImgBB upload failed");
    }

    return { url: data.data.url, deleteUrl: data.data.delete_url };
  }
};
