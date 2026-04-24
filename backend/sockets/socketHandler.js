import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Chat from "../models/Chat.js";
import { registerChatHandlers } from "./chatHandlers.js";
import { registerPresenceHandlers } from "./presenceHandlers.js";
import { registerReactionHandlers } from "./reactionHandlers.js";

// socketId -> { userId, username }
const userMap = new Map();

export const initSocket = (io) => {
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("Authentication error"));
    try {
      socket.user = jwt.verify(token, process.env.JWT_SECRET);
      next();
    } catch {
      next(new Error("Authentication error"));
    }
  });

  io.on("connection", async (socket) => {
    const { id: userId, username } = socket.user;
    userMap.set(socket.id, { userId, username });

    await User.findByIdAndUpdate(userId, { isOnline: true });

    // Auto-join all existing chat rooms so messages are received without manually opening each chat
    const userChats = await Chat.find({ participants: userId }).select("_id");
    userChats.forEach((chat) => socket.join(chat._id.toString()));

    registerChatHandlers(io, socket, userMap);
    registerReactionHandlers(io, socket, userMap);
    registerPresenceHandlers(io, socket, userMap);
  });
};
