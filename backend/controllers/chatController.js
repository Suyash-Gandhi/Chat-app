import Chat from "../models/Chat.js";
import Message from "../models/Message.js";
import User from "../models/User.js";

export const getMyChats = async (req, res) => {
  try {
    const chats = await Chat.find({ participants: req.user.id })
      .populate("participants", "username isOnline lastSeen")
      .populate({ path: "lastMessage", populate: { path: "sender", select: "username" } })
      .sort({ updatedAt: -1 });
    res.json(chats);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const getChatMessages = async (req, res) => {
  try {
    const messages = await Message.find({ chatId: req.params.chatId })
      .populate("sender", "username")
      .sort({ createdAt: 1 })
      .limit(50);
    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const getOrCreateDM = async (req, res) => {
  try {
    const me = req.user.id;
    const other = req.params.userId;
    let chat = await Chat.findOne({
      isGroup: false,
      $and: [
        { participants: { $all: [me, other] } },
        { participants: { $size: 2 } },
      ],
    });
    if (!chat) {
      chat = await Chat.create({ participants: [me, other], isGroup: false });
    }
    await chat.populate("participants", "username isOnline lastSeen");
    res.json(chat);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const createGroup = async (req, res) => {
  try {
    const { groupName, participantIds } = req.body;
    const participants = [req.user.id, ...(participantIds || [])];
    const chat = new Chat({ participants, isGroup: true, groupName });
    await chat.save(); // triggers pre-save to generate inviteCode
    await chat.populate("participants", "username isOnline lastSeen");
    res.status(201).json(chat);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const joinGroupByCode = async (req, res) => {
  try {
    const { code } = req.body;
    const chat = await Chat.findOne({ inviteCode: code?.trim().toUpperCase(), isGroup: true });
    if (!chat) return res.status(404).json({ error: "Invalid invite code" });
    if (!chat.participants.includes(req.user.id)) {
      chat.participants.push(req.user.id);
      await chat.save();
    }
    await chat.populate("participants", "username isOnline lastSeen");
    res.json(chat);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const leaveGroup = async (req, res) => {
  try {
    const chat = await Chat.findOne({ _id: req.params.chatId, isGroup: true });
    if (!chat) return res.status(404).json({ error: "Group not found" });
    chat.participants = chat.participants.filter((p) => p.toString() !== req.user.id);
    await chat.save();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const markSeen = async (req, res) => {
  try {
    const { chatId } = req.params;
    await Message.updateMany(
      { chatId, seenBy: { $ne: req.user.id } },
      { $addToSet: { seenBy: req.user.id }, $set: { status: "seen" } }
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const searchUsers = async (req, res) => {
  try {
    const q = req.query.q?.trim();
    if (!q) return res.json([]);
    const users = await User.find({
      username: { $regex: q, $options: "i" },
      _id: { $ne: req.user.id },
    }).select("username isOnline lastSeen").limit(10);
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
