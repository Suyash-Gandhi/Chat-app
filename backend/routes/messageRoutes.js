import express from "express";
import { getGroupMessages, getPrivateMessages } from "../controllers/messageController.js";

const router = express.Router();

router.get("/group/:group", getGroupMessages);
router.get("/private/:user1/:user2", getPrivateMessages);

export default router;
