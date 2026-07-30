import { useEffect, useState } from "react";
import api from "../services/api";

export default function GroupCreateModal({ onClose, onCreated }) {
  const [name, setName] = useState("");
  const [users, setUsers] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = setTimeout(async () => {
      const { data } = await api.get("/users", { params: { search } });
      setUsers(data.users);
    }, 200);
    return () => clearTimeout(timer);
  }, [search]);

  const toggle = (id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleCreate = async () => {
    if (!name.trim() || selected.size === 0) return;
    setBusy(true);
    try {
      const { data } = await api.post("/conversations/group", {
        name,
        memberIds: Array.from(selected),
      });
      onCreated(data.conversation);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>New Group</h2>
        <input placeholder="Group name" value={name} onChange={(e) => setName(e.target.value)} />
        <input placeholder="Search users..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="user-pick-list">
          {users.map((u) => (
            <label key={u.id} className="user-pick-row">
              <input type="checkbox" checked={selected.has(u.id)} onChange={() => toggle(u.id)} />
              {u.username}
            </label>
          ))}
        </div>
        <div className="modal-actions">
          <button className="secondary" onClick={onClose}>Cancel</button>
          <button onClick={handleCreate} disabled={busy || !name.trim() || selected.size === 0}>
            {busy ? "Creating..." : "Create Group"}
          </button>
        </div>
      </div>
    </div>
  );
}
