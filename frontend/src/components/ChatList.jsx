import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import GroupCreateModal from "./GroupCreateModal";

export default function ChatList({ conversations, setConversations, activeId, onSelect }) {
  const { user, logout } = useAuth();
  const { socket } = useSocket();
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [presence, setPresence] = useState({});

  useEffect(() => {
    if (!socket) return;
    const onPresence = ({ userId, isOnline, lastSeen }) => {
      setPresence((prev) => ({ ...prev, [userId]: { isOnline, lastSeen } }));
    };
    socket.on("presence:update", onPresence);
    return () => socket.off("presence:update", onPresence);
  }, [socket]);

  useEffect(() => {
    if (!search.trim()) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      const { data } = await api.get("/users", { params: { search } });
      setResults(data.users);
    }, 200);
    return () => clearTimeout(timer);
  }, [search]);

  const startDirectChat = async (userId) => {
    const { data } = await api.post("/conversations/direct", { userId });
    socket?.emit("conversation:join", { conversationId: data.conversation._id });
    setConversations((prev) => {
      const exists = prev.some((c) => c._id === data.conversation._id);
      return exists ? prev : [data.conversation, ...prev];
    });
    setSearch("");
    setResults([]);
    onSelect(data.conversation._id);
  };

  const handleGroupCreated = (conversation) => {
    socket?.emit("conversation:join", { conversationId: conversation._id });
    setConversations((prev) => [conversation, ...prev]);
    setShowGroupModal(false);
    onSelect(conversation._id);
  };

  const labelFor = (convo) => {
    if (convo.isGroup) return convo.name;
    const other = convo.members.find((m) => m._id !== user.id);
    return other?.username || "Unknown user";
  };

  const isOnline = (convo) => {
    if (convo.isGroup) return false;
    const other = convo.members.find((m) => m._id !== user.id);
    if (!other) return false;
    return presence[other._id]?.isOnline ?? other.isOnline;
  };

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <div>
          <strong>{user.username}</strong>
          <div className="muted small">{user.email}</div>
        </div>
        <button className="secondary small" onClick={logout}>Log out</button>
      </div>

      <div className="sidebar-search">
        <input
          placeholder="Search users to chat..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button className="secondary" onClick={() => setShowGroupModal(true)}>+ Group</button>
      </div>

      {results.length > 0 && (
        <div className="search-results">
          {results.map((u) => (
            <div key={u.id} className="search-result-row" onClick={() => startDirectChat(u.id)}>
              <span className="avatar" style={{ background: u.avatarColor }}>{u.username[0].toUpperCase()}</span>
              {u.username}
            </div>
          ))}
        </div>
      )}

      <div className="conversation-list">
        {conversations.map((c) => (
          <div
            key={c._id}
            className={`conversation-row ${activeId === c._id ? "active" : ""}`}
            onClick={() => onSelect(c._id)}
          >
            <span className="avatar">{c.isGroup ? "👥" : labelFor(c)[0]?.toUpperCase()}</span>
            <div className="conversation-meta">
              <div className="conversation-title-row">
                <span>{labelFor(c)}</span>
                {isOnline(c) && <span className="status-dot online" />}
              </div>
              <div className="muted small truncate">
                {c.lastMessage?.text || "No messages yet"}
              </div>
            </div>
          </div>
        ))}
      </div>

      {showGroupModal && (
        <GroupCreateModal onClose={() => setShowGroupModal(false)} onCreated={handleGroupCreated} />
      )}
    </div>
  );
}
