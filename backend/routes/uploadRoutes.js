import express from "express";
import multer from "multer";
import path from "path";
import { authMiddleware } from "../middleware/authMiddleware.js";

const storage = multer.diskStorage({
  destination: "uploads/",
  filename: (_, file, cb) => cb(null, `${Date.now()}${path.extname(file.originalname)}`),
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

const router = express.Router();
router.post("/audio", authMiddleware, upload.single("audio"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No file" });
  res.json({ audioUrl: `/uploads/${req.file.filename}` });
});
export default router;
