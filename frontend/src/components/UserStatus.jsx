import { formatDistanceToNow } from "date-fns";

export default function UserStatus({ isOnline, lastSeen }) {
  if (isOnline) {
    return (
      <span className="status-line online">
        <span className="status-dot online" /> Online
      </span>
    );
  }
  return (
    <span className="status-line">
      <span className="status-dot" />
      {lastSeen ? `Last seen ${formatDistanceToNow(new Date(lastSeen), { addSuffix: true })}` : "Offline"}
    </span>
  );
}
