import Message from "../models/Message.js";

export const registerReactionHandlers = (io, socket, userMap) => {
  socket.on("add_reaction", async ({ messageId, emoji, chatId }) => {
    const user = userMap.get(socket.id);
    if (!user) return;
    const msg = await Message.findById(messageId);
    if (!msg) return;
    // Remove existing reaction from this user, then add new one
    msg.reactions = msg.reactions.filter((r) => r.userId.toString() !== user.userId);
    msg.reactions.push({ userId: user.userId, emoji });
    await msg.save();
    io.to(chatId).emit("reaction_updated", { messageId, reactions: msg.reactions });
  });

  socket.on("remove_reaction", async ({ messageId, chatId }) => {
    const user = userMap.get(socket.id);
    if (!user) return;
    const msg = await Message.findByIdAndUpdate(
      messageId,
      { $pull: { reactions: { userId: user.userId } } },
      { new: true }
    );
    if (msg) io.to(chatId).emit("reaction_updated", { messageId, reactions: msg.reactions });
  });
};
