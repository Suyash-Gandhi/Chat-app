import User from "../models/User.js";

export const registerPresenceHandlers = (io, socket, userMap) => {
  const user = userMap.get(socket.id);
  if (!user) return;

  // Broadcast online status
  io.emit("user_status", { userId: user.userId, isOnline: true });

  socket.on("disconnect", async () => {
    userMap.delete(socket.id);
    const now = new Date();
    await User.findByIdAndUpdate(user.userId, { isOnline: false, lastSeen: now });
    io.emit("user_status", { userId: user.userId, isOnline: false, lastSeen: now });
  });
};
