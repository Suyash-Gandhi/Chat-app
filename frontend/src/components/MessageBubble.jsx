import { useState } from "react";
import { useChat } from "../context/ChatContext";

const EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "🔥"];

export default function MessageBubble({ msg, isMine, chatId }) {
  const { user, addReaction, removeReaction } = useChat();
  const [showPicker, setShowPicker] = useState(false);

  const isSystem = msg.sender?.username === "System" || msg.type === "system";
  if (isSystem) return <div className="system-msg">{msg.content}</div>;

  const time = new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  const myReaction = msg.reactions?.find((r) => r.userId === user?.id || r.userId?._id === user?.id);

  const grouped = (msg.reactions || []).reduce((acc, r) => {
    acc[r.emoji] = (acc[r.emoji] || 0) + 1;
    return acc;
  }, {});

  const handleReact = (emoji) => {
    if (myReaction?.emoji === emoji) removeReaction(msg._id, chatId);
    else addReaction(msg._id, emoji, chatId);
    setShowPicker(false);
  };

  const statusIcon = isMine
    ? msg.status === "seen" ? "✓✓" : msg.status === "delivered" ? "✓✓" : "✓"
    : null;
  const statusClass = isMine && msg.status === "seen" ? "seen" : "";

  const serverUrl = import.meta.env.VITE_SERVER_URL || "http://localhost:5000";

  return (
    <div className={`bubble-wrapper ${isMine ? "mine" : "theirs"}`}>
      {!isMine && <span className="bubble-sender">{msg.sender?.username}</span>}
      <div
        className={`bubble ${isMine ? "bubble-mine" : "bubble-theirs"}`}
        onDoubleClick={() => setShowPicker((v) => !v)}
      >
        {msg.type === "audio" ? (
          <audio controls src={`${serverUrl}${msg.audioUrl}`} className="audio-player" />
        ) : (
          msg.content
        )}
        <div className="bubble-footer">
          <span className="bubble-time">{time}</span>
          {statusIcon && <span className={`status-tick ${statusClass}`}>{statusIcon}</span>}
        </div>
      </div>

      {Object.keys(grouped).length > 0 && (
        <div className="reactions">
          {Object.entries(grouped).map(([emoji, count]) => (
            <button
              key={emoji}
              className={`reaction-btn ${myReaction?.emoji === emoji ? "active" : ""}`}
              onClick={() => handleReact(emoji)}
            >
              {emoji} {count > 1 && count}
            </button>
          ))}
        </div>
      )}

      {showPicker && (
        <div className={`emoji-picker ${isMine ? "picker-left" : "picker-right"}`}>
          {EMOJIS.map((e) => (
            <button key={e} onClick={() => handleReact(e)}>{e}</button>
          ))}
        </div>
      )}
    </div>
  );
}
