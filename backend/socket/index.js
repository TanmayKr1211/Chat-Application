import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import { encryptMessage, decryptMessage } from "../utils/encryption.js";

// userId -> Set of connected socket ids (supports multiple tabs/devices)
const onlineUsers = new Map();

function addSocket(userId, socketId) {
  if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
  onlineUsers.get(userId).add(socketId);
}

function removeSocket(userId, socketId) {
  const set = onlineUsers.get(userId);
  if (!set) return false;
  set.delete(socketId);
  const nowEmpty = set.size === 0;
  if (nowEmpty) onlineUsers.delete(userId);
  return nowEmpty; // true => user has no more active connections
}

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

export function initSocket(io) {
  // Authenticate every socket connection using the same JWT issued at login
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("Authentication token missing"));
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = payload.id;
      next();
    } catch (err) {
      next(new Error("Invalid or expired token"));
    }
  });

  io.on("connection", async (socket) => {
    const userId = socket.userId;
    addSocket(userId, socket.id);

    // Mark the user online and let everyone in their conversations know
    await User.findByIdAndUpdate(userId, { isOnline: true });
    const myConvos = await Conversation.find({ members: userId }).select("_id");
    myConvos.forEach((c) => socket.join(`conversation:${c._id}`));
    socket.join(`user:${userId}`);

    io.emit("presence:update", { userId, isOnline: true });

    // ---- Send a message ----
    socket.on("message:send", async ({ conversationId, text }, ack) => {
      try {
        if (!text || !text.trim()) return ack?.({ error: "Message cannot be empty" });

        const convo = await Conversation.findById(conversationId);
        if (!convo || !convo.members.map(String).includes(userId)) {
          return ack?.({ error: "Not a member of this conversation" });
        }

        const { ciphertext, iv, authTag } = encryptMessage(text.trim());
        let message = await Message.create({
          conversation: conversationId,
          sender: userId,
          ciphertext,
          iv,
          authTag,
          deliveredTo: [userId],
        });
        message = await message.populate("sender", "username avatarColor");

        convo.lastMessage = message._id;
        await convo.save();

        const payload = serializeMessage(message);
        io.to(`conversation:${conversationId}`).emit("message:new", payload);
        ack?.({ message: payload });
      } catch (err) {
        ack?.({ error: "Failed to send message", detail: err.message });
      }
    });

    // ---- Typing indicators ----
    socket.on("typing:start", ({ conversationId }) => {
      socket.to(`conversation:${conversationId}`).emit("typing:start", { conversationId, userId });
    });
    socket.on("typing:stop", ({ conversationId }) => {
      socket.to(`conversation:${conversationId}`).emit("typing:stop", { conversationId, userId });
    });

    // ---- Read receipts ----
    socket.on("message:read", async ({ conversationId, messageIds }) => {
      if (!Array.isArray(messageIds) || messageIds.length === 0) return;
      await Message.updateMany(
        { _id: { $in: messageIds }, "readBy.user": { $ne: userId } },
        { $push: { readBy: { user: userId, readAt: new Date() } } }
      );
      io.to(`conversation:${conversationId}`).emit("message:read", {
        conversationId,
        messageIds,
        userId,
        readAt: new Date(),
      });
    });

    // ---- Join a newly created conversation without reconnecting ----
    socket.on("conversation:join", ({ conversationId }) => {
      socket.join(`conversation:${conversationId}`);
    });

    // ---- Disconnect / presence ----
    socket.on("disconnect", async () => {
      const trulyOffline = removeSocket(userId, socket.id);
      if (trulyOffline) {
        const lastSeen = new Date();
        await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen });
        io.emit("presence:update", { userId, isOnline: false, lastSeen });
      }
    });
  });
}

export function isUserOnline(userId) {
  return onlineUsers.has(String(userId));
}
