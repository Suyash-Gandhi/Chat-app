import { useEffect, useState } from "react";
import { useChat } from "../context/ChatContext";

export default function Sidebar() {
  const { user, chats, activeChatId, onlineMap, fetchChats, openChat, openDM, searchUsers, createGroup, joinGroupByCode, logout } = useChat();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [showGroup, setShowGroup] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [showJoin, setShowJoin] = useState(false);
  const [joinError, setJoinError] = useState("");
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => { fetchChats(); }, [fetchChats]);

  useEffect(() => {
    if (!query.trim()) { setResults([]); return; }
    const t = setTimeout(async () => {
      const users = await searchUsers(query);
      setResults(users);
    }, 300);
    return () => clearTimeout(t);
  }, [query, searchUsers]);

  const getChatName = (chat) => {
    if (chat.isGroup) return chat.groupName;
    const other = chat.participants?.find((p) => p._id !== user.id);
    return other?.username || "Unknown";
  };

  const getChatStatus = (chat) => {
    if (chat.isGroup) return null;
    const other = chat.participants?.find((p) => p._id !== user.id);
    if (!other) return null;
    const status = onlineMap[other._id] ?? { isOnline: other.isOnline, lastSeen: other.lastSeen };
    if (status.isOnline) return { online: true };
    if (status.lastSeen) return { online: false, lastSeen: new Date(status.lastSeen) };
    return null;
  };

  const formatLastSeen = (date) => {
    if (!date) return "";
    const now = new Date();
    const diff = now - date;
    if (diff < 60000) return "just now";
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return date.toLocaleDateString();
  };

  const getLastMsg = (chat) => {
    const lm = chat.lastMessage;
    if (!lm) return "";
    if (lm.type === "audio") return "🎤 Voice message";
    return lm.content?.slice(0, 35) || "";
  };

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!groupName.trim()) return;
    await createGroup(groupName.trim(), []);
    setGroupName(""); setShowGroup(false);
  };

  const handleJoinGroup = async (e) => {
    e.preventDefault();
    setJoinError("");
    try {
      await joinGroupByCode(joinCode.trim());
      setJoinCode(""); setShowJoin(false);
    } catch (err) {
      setJoinError(err.response?.data?.error || "Invalid code");
    }
  };

  const copyCode = (code, id) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <span className="avatar">{user?.username?.[0]?.toUpperCase()}</span>
        <span className="sidebar-username">{user?.username}</span>
        <button className="icon-btn" onClick={() => { setShowGroup((v) => !v); setShowJoin(false); }} title="New group">+</button>
        <button className="icon-btn" onClick={() => { setShowJoin((v) => !v); setShowGroup(false); }} title="Join group">#</button>
        <button className="logout-btn" onClick={logout} title="Logout">✕</button>
      </div>

      {showGroup && (
        <form className="new-group-form" onSubmit={handleCreateGroup}>
          <input value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder="Group name..." autoFocus />
          <button type="submit">Create</button>
        </form>
      )}

      {showJoin && (
        <form className="new-group-form" onSubmit={handleJoinGroup}>
          <input value={joinCode} onChange={(e) => setJoinCode(e.target.value)} placeholder="Enter invite code..." autoFocus />
          <button type="submit">Join</button>
          {joinError && <span className="join-error">{joinError}</span>}
        </form>
      )}

      <div className="search-bar">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search users..." />
      </div>

      {results.length > 0 && (
        <ul className="search-results">
          {results.map((u) => (
            <li key={u._id} onClick={() => { openDM(u._id); setQuery(""); setResults([]); }}>
              <span className="avatar sm">{u.username[0].toUpperCase()}</span>
              <span>{u.username}</span>
              {u.isOnline && <span className="online-dot" />}
            </li>
          ))}
        </ul>
      )}

      <ul className="chat-list">
        {chats.map((chat) => {
          const status = getChatStatus(chat);
          return (
            <li key={chat._id} className={activeChatId === chat._id ? "active" : ""} onClick={() => openChat(chat._id)}>
              <span className="avatar sm">{getChatName(chat)?.[0]?.toUpperCase()}</span>
              <div className="chat-list-info">
                <div className="chat-list-top">
                  <span className="chat-list-name">{getChatName(chat)}</span>
                  {chat.updatedAt && (
                    <span className="chat-list-time">
                      {new Date(chat.updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  )}
                </div>
                <div className="chat-list-bottom">
                  <span className="chat-list-last">{getLastMsg(chat)}</span>
                  {chat.isGroup && chat.inviteCode && (
                    <span
                      className="invite-code"
                      title="Click to copy invite code"
                      onClick={(e) => { e.stopPropagation(); copyCode(chat.inviteCode, chat._id); }}
                    >
                      {copiedId === chat._id ? "Copied!" : `#${chat.inviteCode}`}
                    </span>
                  )}
                  {status && (
                    <span className="chat-status">
                      {status.online ? <span className="online-dot" /> : <span className="last-seen">{formatLastSeen(status.lastSeen)}</span>}
                    </span>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
