import { useEffect, useState } from "react";
import { useAuth } from "./context/AuthContext";
import { useSocket } from "./context/SocketContext";
import api from "./services/api";
import Login from "./components/Login";
import Register from "./components/Register";
import ChatList from "./components/ChatList";
import ChatWindow from "./components/ChatWindow";

export default function App() {
  const { user, loading } = useAuth();
  const { socket } = useSocket();
  const [authMode, setAuthMode] = useState("login");
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);

  useEffect(() => {
    if (!user) return;
    api.get("/conversations").then(({ data }) => setConversations(data.conversations));
  }, [user]);

  useEffect(() => {
    if (!socket) return;
    const onNewMessage = (msg) => {
      setConversations((prev) => {
        const updated = prev.map((c) =>
          c._id === msg.conversation ? { ...c, lastMessage: msg } : c
        );
        const convo = updated.find((c) => c._id === msg.conversation);
        const rest = updated.filter((c) => c._id !== msg.conversation);
        return convo ? [convo, ...rest] : updated;
      });
    };
    socket.on("message:new", onNewMessage);
    return () => socket.off("message:new", onNewMessage);
  }, [socket]);

  if (loading) return <div className="center-screen">Loading...</div>;

  if (!user) {
    return (
      <div className="center-screen">
        {authMode === "login" ? (
          <Login onSwitch={() => setAuthMode("register")} />
        ) : (
          <Register onSwitch={() => setAuthMode("login")} />
        )}
      </div>
    );
  }

  const activeConversation = conversations.find((c) => c._id === activeId);

  return (
    <div className="app-layout">
      <ChatList
        conversations={conversations}
        setConversations={setConversations}
        activeId={activeId}
        onSelect={setActiveId}
      />
      {activeConversation ? (
        <ChatWindow conversation={activeConversation} />
      ) : (
        <div className="chat-window empty-state">
          <p>Select a conversation or start a new one to begin chatting.</p>
        </div>
      )}
    </div>
  );
}
