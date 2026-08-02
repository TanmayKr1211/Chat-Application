import { useEffect, useRef, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import MessageInput from "./MessageInput";
import UserStatus from "./UserStatus";

export default function ChatWindow({ conversation }) {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [messages, setMessages] = useState([]);
  const [typingUsers, setTypingUsers] = useState(new Set());
  const bottomRef = useRef(null);

  const otherMember = !conversation.isGroup
    ? conversation.members.find((m) => m._id !== user.id)
    : null;

  useEffect(() => {
    let cancelled = false;
    const check=api.get(`/conversations/${conversation._id}/messages`).then(({ data }) => {
      if (!cancelled) setMessages(data.messages);
    });
    console.log(JSON.stringify(check));
    return () => {
      cancelled = true;
    };
  }, [conversation._id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Mark visible unread messages from others as read
  useEffect(() => {
    if (!socket || messages.length === 0) return;
    const unread = messages
      .filter((m) => m.sender._id !== user.id && !m.readBy.some((r) => r.user === user.id || r.user?._id === user.id))
      .map((m) => m.id);
    if (unread.length > 0) {
      socket.emit("message:read", { conversationId: conversation._id, messageIds: unread });
    }
  }, [messages, socket, conversation._id, user.id]);

  useEffect(() => {
    if (!socket) return;

    const onNewMessage = (msg) => {
      if (msg.conversation !== conversation._id) return;
      setMessages((prev) => [...prev, msg]);
    };

    const onTypingStart = ({ conversationId, userId }) => {
      if (conversationId !== conversation._id || userId === user.id) return;
      setTypingUsers((prev) => new Set(prev).add(userId));
    };
    const onTypingStop = ({ conversationId, userId }) => {
      if (conversationId !== conversation._id) return;
      setTypingUsers((prev) => {
        const next = new Set(prev);
        next.delete(userId);
        return next;
      });
    };

    const onRead = ({ conversationId, messageIds, userId, readAt }) => {
      if (conversationId !== conversation._id) return;
      setMessages((prev) =>
        prev.map((m) =>
          messageIds.includes(m.id) && !m.readBy.some((r) => r.user === userId)
            ? { ...m, readBy: [...m.readBy, { user: userId, readAt }] }
            : m
        )
      );
    };

    socket.on("message:new", onNewMessage);
    socket.on("typing:start", onTypingStart);
    socket.on("typing:stop", onTypingStop);
    socket.on("message:read", onRead);

    return () => {
      socket.off("message:new", onNewMessage);
      socket.off("typing:start", onTypingStart);
      socket.off("typing:stop", onTypingStop);
      socket.off("message:read", onRead);
    };
  }, [socket, conversation._id, user.id]);

  const title = conversation.isGroup
    ? conversation.name
    : otherMember?.username || "Unknown user";

  const memberCount = conversation.members.length;

  return (
    <div className="chat-window">
      <div className="chat-header">
        <div>
          <h2>{title}</h2>
          {conversation.isGroup ? (
            <span className="muted small">{memberCount} members</span>
          ) : (
            <UserStatus isOnline={otherMember?.isOnline} lastSeen={otherMember?.lastSeen} />
          )}
        </div>
      </div>

      <div className="message-list">
        {messages.map((m) => {
          const mine = m.sender._id === user.id || m.sender === user.id;
          const readByOthers = m.readBy.filter((r) => (r.user?._id || r.user) !== user.id);
          return (
            <div key={m.id} className={`message-bubble-row ${mine ? "mine" : ""}`}>
              <div className="message-bubble">
                {!mine && conversation.isGroup && (
                  <div className="message-sender">{m.sender.username || ""}</div>
                )}
                <div>{m.text}</div>
                <div className="message-meta">
                  {new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  {mine && (
                    <span className={`receipt ${readByOthers.length > 0 ? "read" : "sent"}`}>
                      {readByOthers.length > 0 ? " ✓✓ Read" : " ✓ Sent"}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        {typingUsers.size > 0 && (
          <div className="typing-indicator">
            {conversation.isGroup ? "Someone is typing..." : `${title} is typing...`}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <MessageInput conversationId={conversation._id} onSent={(msg) => {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }} />
    </div>
  );
}
