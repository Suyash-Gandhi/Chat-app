import Message from "../models/Message.js";

export const getGroupMessages = async (req, res) => {
  const messages = await Message.find({ group: req.params.group, isPrivate: false })
    .sort({ createdAt: 1 })
    .limit(50);
  res.json(messages);
};

export const getPrivateMessages = async (req, res) => {
  const { user1, user2 } = req.params;
  const messages = await Message.find({
    isPrivate: true,
    $or: [
      { sender: user1, recipient: user2 },
      { sender: user2, recipient: user1 },
    ],
  })
    .sort({ createdAt: 1 })
    .limit(50);
  res.json(messages);
};
