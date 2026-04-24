import Message from "../models/Message.js";
import Chat from "../models/Chat.js";

export const registerChatHandlers = (io, socket, userMap) => {
  // userMap: Map<socketId, { userId, username }>

  socket.on("join_chat", async ({ chatId }) => {
    socket.join(chatId);
    // Mark delivered for all undelivered messages in this chat
    const user = userMap.get(socket.id);
    if (!user) return;
    await Message.updateMany(
      { chatId, status: "sent", sender: { $ne: user.userId } },
      { $set: { status: "delivered" } }
    );
    io.to(chatId).emit("messages_delivered", { chatId });
  });

  socket.on("send_message", async ({ chatId, content, type = "text", audioUrl }) => {
    const user = userMap.get(socket.id);
    if (!user) return;
    try {
      const msg = await Message.create({
        chatId,
        sender: user.userId,
        type,
        content: content || "",
        audioUrl: audioUrl || null,
        status: "sent",
        seenBy: [],
      });
      await Chat.findByIdAndUpdate(chatId, { lastMessage: msg._id, updatedAt: new Date() });
      const populated = await msg.populate("sender", "username");
      io.to(chatId).emit("new_message", populated);
    } catch (err) {
      socket.emit("error", err.message);
    }
  });

  socket.on("mark_seen", async ({ chatId }) => {
    const user = userMap.get(socket.id);
    if (!user) return;
    await Message.updateMany(
      { chatId, seenBy: { $ne: user.userId } },
      { $addToSet: { seenBy: user.userId }, $set: { status: "seen" } }
    );
    io.to(chatId).emit("messages_seen", { chatId, userId: user.userId });
  });

  socket.on("typing", ({ chatId }) => {
    const user = userMap.get(socket.id);
    if (!user) return;
    socket.to(chatId).emit("user_typing", { chatId, username: user.username });
  });

  socket.on("stop_typing", ({ chatId }) => {
    const user = userMap.get(socket.id);
    if (!user) return;
    socket.to(chatId).emit("user_stop_typing", { chatId, username: user.username });
  });

  socket.on("leave_chat", ({ chatId }) => {
    socket.leave(chatId);
  });
};
