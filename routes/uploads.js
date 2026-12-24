import { Router } from "express";
import multer from "multer";
import { authenticate, authorize } from "../middleware/auth.js";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => callback(null, ["image/jpeg", "image/png", "image/webp"].includes(file.mimetype))
});

router.post("/image", authenticate, authorize("manager", "admin"), upload.single("image"), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ message: "A JPG, PNG, or WebP image is required" });
    if (!process.env.IMGBB_API_KEY) return res.status(503).json({ message: "Image upload is not configured" });

    const body = new URLSearchParams({
      key: process.env.IMGBB_API_KEY,
      image: req.file.buffer.toString("base64")
    });
    const response = await fetch("https://api.imgbb.com/1/upload", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body
    });
    const data = await response.json();
    if (!response.ok || !data.success) return res.status(502).json({ message: data.error?.message || "ImgBB upload failed" });
    res.status(201).json({ url: data.data.url, deleteUrl: data.data.delete_url });
  } catch (error) { next(error); }
});

export default router;
