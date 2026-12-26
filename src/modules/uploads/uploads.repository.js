import { env } from "../../config/env.js";

export const uploadsRepository = {
  async uploadToImgBB(base64Image) {
    const body = new URLSearchParams({
      key: env.imgbbApiKey,
      image: base64Image
    });
    const response = await fetch("https://api.imgbb.com/1/upload", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body
    });
    const data = await response.json();
    return { ok: response.ok, data };
  }
};
