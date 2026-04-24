import { useEffect, useRef, useState } from "react";
import { useChat } from "../context/ChatContext";
import MessageBubble from "./MessageBubble";
import { useVoiceRecorder } from "../hooks/useVoiceRecorder";

export default function ChatWindow() {
  const {
    user, chats, activeChatId, messages, typingMap,
    sendMessage, emitTyping, emitStopTyping, leaveGroup,
  } = useChat();

  const [text, setText] = useState("");
  const bottomRef = useRef(null);
  const typingRef = useRef(null);

  const chat = chats.find((c) => c._id === activeChatId);
  const displayMessages = messages[activeChatId] || [];
  const typingUsers = typingMap[activeChatId] || [];

  const getChatTitle = () => {
    if (!chat) return "";
    if (chat.isGroup) return `# ${chat.groupName}`;
    const other = chat.participants?.find((p) => p._id !== user?.id);
    return other?.username || "Chat";
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [displayMessages]);

  const handleSend = (e) => {
    e.preventDefault();
    const content = text.trim();
    if (!content || !activeChatId) return;
    sendMessage(activeChatId, content, "text");
    setText("");
    clearTimeout(typingRef.current);
    emitStopTyping(activeChatId);
  };

  const handleTyping = (e) => {
    setText(e.target.value);
    if (!activeChatId) return;
    emitTyping(activeChatId);
    clearTimeout(typingRef.current);
    typingRef.current = setTimeout(() => emitStopTyping(activeChatId), 1500);
  };

  const handleVoiceSend = (audioUrl) => {
    sendMessage(activeChatId, "", "audio", audioUrl);
  };

  const { recording, audioBlob, start, stop, send: sendVoice, cancel } = useVoiceRecorder(handleVoiceSend);

  if (!activeChatId) {
    return (
      <div className="chat-window empty">
        <p>👈 Select a chat or search for a user to start messaging</p>
      </div>
    );
  }

  return (
    <div className="chat-window">
      <div className="chat-header">
        <span>{getChatTitle()}</span>
        {chat?.isGroup && (
          <button
            className="leave-btn"
            onClick={() => { if (window.confirm(`Leave "${chat.groupName}"?`)) leaveGroup(activeChatId); }}
            title="Leave group"
          >
            Leave
          </button>
        )}
      </div>

      <div className="messages">
        {displayMessages.map((msg, i) => (
          <MessageBubble
            key={msg._id || i}
            msg={msg}
            isMine={msg.sender?._id === user?.id || msg.sender === user?.id}
            chatId={activeChatId}
          />
        ))}
        {typingUsers.length > 0 && (
          <div className="typing-indicator">
            {typingUsers.join(", ")} {typingUsers.length === 1 ? "is" : "are"} typing…
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {audioBlob && (
        <div className="voice-preview">
          <audio controls src={URL.createObjectURL(audioBlob)} />
          <button className="voice-send-btn" onClick={sendVoice}>Send 🎤</button>
          <button className="voice-cancel-btn" onClick={cancel}>✕</button>
        </div>
      )}

      <form className="input-bar" onSubmit={handleSend}>
        <input
          autoFocus
          value={text}
          onChange={handleTyping}
          placeholder={`Message ${getChatTitle()}...`}
          disabled={recording}
        />
        <button
          type="button"
          className={`mic-btn ${recording ? "recording" : ""}`}
          onMouseDown={start}
          onMouseUp={stop}
          onTouchStart={start}
          onTouchEnd={stop}
          title="Hold to record"
        >
          🎤
        </button>
        <button type="submit" disabled={!text.trim()}>Send</button>
      </form>
    </div>
  );
}
