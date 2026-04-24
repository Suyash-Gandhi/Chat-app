import mongoose from "mongoose";
import { randomBytes } from "crypto";

const chatSchema = new mongoose.Schema({
  participants: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  isGroup: { type: Boolean, default: false },
  groupName: { type: String, default: null },
  inviteCode: { type: String, default: null, unique: true, sparse: true },
  lastMessage: { type: mongoose.Schema.Types.ObjectId, ref: "Message", default: null },
  updatedAt: { type: Date, default: Date.now },
}, { timestamps: true });

chatSchema.pre("save", function (next) {
  if (this.isGroup && !this.inviteCode) {
    this.inviteCode = randomBytes(4).toString("hex").toUpperCase();
  }
  next();
});

export default mongoose.model("Chat", chatSchema);
