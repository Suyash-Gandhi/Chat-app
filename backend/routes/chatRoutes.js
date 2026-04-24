import express from "express";
import { authMiddleware } from "../middleware/authMiddleware.js";
import {
  getMyChats,
  getChatMessages,
  getOrCreateDM,
  createGroup,
  joinGroupByCode,
  leaveGroup,
  markSeen,
  searchUsers,
} from "../controllers/chatController.js";

const router = express.Router();
router.use(authMiddleware);
router.get("/", getMyChats);
router.get("/search", searchUsers);
router.get("/:chatId/messages", getChatMessages);
router.post("/dm/:userId", getOrCreateDM);
router.post("/group", createGroup);
router.post("/join", joinGroupByCode);
router.post("/:chatId/leave", leaveGroup);
router.post("/:chatId/seen", markSeen);
export default router;
