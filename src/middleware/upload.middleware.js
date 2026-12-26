import multer from "multer";

export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, callback) =>
    callback(null, ["image/jpeg", "image/png", "image/webp"].includes(file.mimetype))
});
