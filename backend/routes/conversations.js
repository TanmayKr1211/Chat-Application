import express from "express";
import mongoose from "mongoose";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import { requireAuth } from "../middleware/auth.js";
import { decryptMessage } from "../utils/encryption.js";

const router = express.Router();
router.use(requireAuth);

function serializeMessage(msg) {
  return {
    id: msg._id,
    conversation: msg.conversation,
    sender: msg.sender,
    text: decryptMessage(msg),
    readBy: msg.readBy,
    deliveredTo: msg.deliveredTo,
    createdAt: msg.createdAt,
  };
}

// List all conversations the current user belongs to
router.get("/", async (req, res) => {
  const conversations = await Conversation.find({ members: req.userId })
    .populate("members", "username avatarColor isOnline lastSeen")
    .populate({
      path: "lastMessage",
      select: "ciphertext iv authTag sender createdAt readBy",
    })
    .sort({ updatedAt: -1 });

  const result = conversations.map((c) => {
    const obj = c.toObject();
    if (obj.lastMessage) {
      try {
        obj.lastMessage.text = decryptMessage(obj.lastMessage);
      } catch {
        obj.lastMessage.text = "[unable to decrypt]";
      }
    }
    return obj;
  });

  res.json({ conversations: result });
});

// Start or fetch an existing 1:1 conversation
router.post("/direct", async (req, res) => {
  const { userId } = req.body;
  if (!userId) return res.status(400).json({ message: "userId is required" });
  if (userId === req.userId) return res.status(400).json({ message: "Cannot start a chat with yourself" });

  let convo = await Conversation.findOne({
    isGroup: false,
    members: { $all: [req.userId, userId], $size: 2 },
  });

  if (!convo) {
    convo = await Conversation.create({
      isGroup: false,
      members: [req.userId, userId],
      createdBy: req.userId,
    });
  }

  convo = await convo.populate("members", "username avatarColor isOnline lastSeen");
  res.status(201).json({ conversation: convo });
});

// Create a group conversation
router.post("/group", async (req, res) => {
  const { name, memberIds = [] } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ message: "Group name is required" });
  if (!Array.isArray(memberIds) || memberIds.length < 1) {
    return res.status(400).json({ message: "Select at least one other member" });
  }

  const members = Array.from(new Set([req.userId, ...memberIds]));
  const convo = await Conversation.create({
    isGroup: true,
    name: name.trim(),
    members,
    admins: [req.userId],
    createdBy: req.userId,
  });

  const populated = await convo.populate("members", "username avatarColor isOnline lastSeen");
  res.status(201).json({ conversation: populated });
});

// Fetch message history for a conversation (paginated)
router.get("/:id/messages", async (req, res) => {
  const { id } = req.params;
  const { before, limit = 30 } = req.query;

  const convo = await Conversation.findById(id);
  if (!convo || !convo.members.map(String).includes(req.userId)) {
    return res.status(403).json({ message: "Not a member of this conversation" });
  }

  const filter = { conversation: id };
  if (before) filter._id = { $lt: new mongoose.Types.ObjectId(before) };

  const messages = await Message.find(filter)
    .populate("sender", "username avatarColor")
    .sort({ _id: -1 })
    .limit(Math.min(Number(limit), 100));

  res.json({ messages: messages.reverse().map(serializeMessage) });
});

export default router;
