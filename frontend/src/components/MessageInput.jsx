import { useRef, useState } from "react";
import { useSocket } from "../context/SocketContext";

export default function MessageInput({ conversationId, onSent }) {
  const { socket } = useSocket();
  const [text, setText] = useState("");
  const typingTimeout = useRef(null);

  const emitTyping = () => {
    if (!socket) return;
    socket.emit("typing:start", { conversationId });
    clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => {
      socket.emit("typing:stop", { conversationId });
    }, 1200);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!text.trim() || !socket) return;
    socket.emit("message:send", { conversationId, text }, (res) => {
      if (res?.message) onSent?.(res.message);
    });
    setText("");
    clearTimeout(typingTimeout.current);
    socket.emit("typing:stop", { conversationId });
  };

  return (
    <form className="message-input-row" onSubmit={handleSubmit}>
      <input
        placeholder="Type a message..."
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          emitTyping();
        }}
      />
      <button type="submit" disabled={!text.trim()}>Send</button>
    </form>
  );
}
