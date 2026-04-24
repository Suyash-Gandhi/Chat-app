import { createContext, useContext, useEffect, useReducer, useRef, useCallback } from "react";
import socket from "../socket";
import api from "../api";

const ChatContext = createContext(null);

const initialState = {
  user: null,        // { id, username, token }
  chats: [],         // Chat[] from DB
  activeChatId: null,
  messages: {},      // { [chatId]: Message[] }
  typingMap: {},     // { [chatId]: username[] }
  onlineMap: {},     // { [userId]: { isOnline, lastSeen } }
};

function reducer(state, { type, payload }) {
  switch (type) {
    case "SET_USER": return { ...state, user: payload };
    case "SET_CHATS": return { ...state, chats: payload };
    case "SET_ACTIVE_CHAT": return { ...state, activeChatId: payload };
    case "UPSERT_CHAT": {
      const exists = state.chats.find((c) => c._id === payload._id);
      return {
        ...state,
        chats: exists
          ? state.chats.map((c) => (c._id === payload._id ? payload : c))
          : [payload, ...state.chats],
      };
    }
    case "SET_MESSAGES":
      return { ...state, messages: { ...state.messages, [payload.chatId]: payload.msgs } };
    case "ADD_MESSAGE": {
      const prev = state.messages[payload.chatId] || [];
      const exists = prev.find((m) => m._id === payload.msg._id);
      if (exists) return state;
      return {
        ...state,
        messages: { ...state.messages, [payload.chatId]: [...prev, payload.msg] },
        chats: state.chats.map((c) =>
          c._id === payload.chatId ? { ...c, lastMessage: payload.msg, updatedAt: new Date() } : c
        ).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)),
      };
    }
    case "UPDATE_REACTIONS": {
      const msgs = state.messages[payload.chatId] || [];
      return {
        ...state,
        messages: {
          ...state.messages,
          [payload.chatId]: msgs.map((m) =>
            m._id === payload.messageId ? { ...m, reactions: payload.reactions } : m
          ),
        },
      };
    }
    case "SET_TYPING": {
      const prev = state.typingMap[payload.chatId] || [];
      if (prev.includes(payload.username)) return state;
      return { ...state, typingMap: { ...state.typingMap, [payload.chatId]: [...prev, payload.username] } };
    }
    case "CLEAR_TYPING": {
      const prev = state.typingMap[payload.chatId] || [];
      return { ...state, typingMap: { ...state.typingMap, [payload.chatId]: prev.filter((u) => u !== payload.username) } };
    }
    case "SET_USER_STATUS":
      return { ...state, onlineMap: { ...state.onlineMap, [payload.userId]: { isOnline: payload.isOnline, lastSeen: payload.lastSeen } } };
    case "MARK_SEEN": {
      const msgs = state.messages[payload.chatId] || [];
      return {
        ...state,
        messages: {
          ...state.messages,
          [payload.chatId]: msgs.map((m) =>
            !m.seenBy?.includes(payload.userId) ? { ...m, seenBy: [...(m.seenBy || []), payload.userId], status: "seen" } : m
          ),
        },
      };
    }
    case "REMOVE_CHAT":
      return {
        ...state,
        chats: state.chats.filter((c) => c._id !== payload),
        activeChatId: state.activeChatId === payload ? null : state.activeChatId,
      };
    case "LOGOUT": return { ...initialState };
    default: return state;
  }
}

export function ChatProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const typingTimers = useRef({});
  const chatsRef = useRef([]);
  chatsRef.current = state.chats;

  // Restore session on mount
  useEffect(() => {
    const token = localStorage.getItem("token");
    const userStr = localStorage.getItem("user");
    if (token && userStr) {
      const user = JSON.parse(userStr);
      dispatch({ type: "SET_USER", payload: { ...user, token } });
      connectSocket(token);
    }
  }, []);

  const connectSocket = (token) => {
    socket.auth = { token };
    socket.connect();
  };

  // Socket listeners
  useEffect(() => {
    socket.on("new_message", (msg) => {
      dispatch({ type: "ADD_MESSAGE", payload: { chatId: msg.chatId, msg } });
      // If this chat isn't in sidebar yet (e.g. someone DMed us), refresh chat list
      if (!chatsRef.current.find((c) => c._id === msg.chatId)) {
        api.get("/api/chats").then(({ data }) => dispatch({ type: "SET_CHATS", payload: data }));
      }
    });
    socket.on("reaction_updated", ({ messageId, reactions, chatId }) => {
      dispatch({ type: "UPDATE_REACTIONS", payload: { chatId, messageId, reactions } });
    });
    socket.on("user_typing", ({ chatId, username }) => {
      dispatch({ type: "SET_TYPING", payload: { chatId, username } });
      const key = `${chatId}:${username}`;
      clearTimeout(typingTimers.current[key]);
      typingTimers.current[key] = setTimeout(
        () => dispatch({ type: "CLEAR_TYPING", payload: { chatId, username } }),
        2500
      );
    });
    socket.on("user_stop_typing", ({ chatId, username }) =>
      dispatch({ type: "CLEAR_TYPING", payload: { chatId, username } })
    );
    socket.on("user_status", ({ userId, isOnline, lastSeen }) =>
      dispatch({ type: "SET_USER_STATUS", payload: { userId, isOnline, lastSeen } })
    );
    socket.on("messages_seen", ({ chatId, userId }) =>
      dispatch({ type: "MARK_SEEN", payload: { chatId, userId } })
    );
    return () => socket.removeAllListeners();
  }, []);

  const authAction = async (endpoint, body) => {
    const { data } = await api.post(`/api/auth/${endpoint}`, body);
    localStorage.setItem("token", data.token);
    localStorage.setItem("user", JSON.stringify({ id: data.id, username: data.username }));
    dispatch({ type: "SET_USER", payload: { id: data.id, username: data.username, token: data.token } });
    connectSocket(data.token);
    return data;
  };

  const register = (username, password) => authAction("register", { username, password });
  const login = (username, password) => authAction("login", { username, password });

  const logout = () => {
    socket.disconnect();
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    dispatch({ type: "LOGOUT" });
  };

  const fetchChats = useCallback(async () => {
    const { data } = await api.get("/api/chats");
    dispatch({ type: "SET_CHATS", payload: data });
  }, []);

  const openChat = useCallback(async (chatId) => {
    dispatch({ type: "SET_ACTIVE_CHAT", payload: chatId });
    socket.emit("join_chat", { chatId });
    if (!state.messages[chatId]) {
      const { data } = await api.get(`/api/chats/${chatId}/messages`);
      dispatch({ type: "SET_MESSAGES", payload: { chatId, msgs: data } });
    }
    await api.post(`/api/chats/${chatId}/seen`);
    socket.emit("mark_seen", { chatId });
  }, [state.messages]);

  const openDM = useCallback(async (userId) => {
    const { data: chat } = await api.post(`/api/chats/dm/${userId}`);
    dispatch({ type: "UPSERT_CHAT", payload: chat });
    await openChat(chat._id);
  }, [openChat]);

  const sendMessage = useCallback((chatId, content, type = "text", audioUrl = null) => {
    socket.emit("send_message", { chatId, content, type, audioUrl });
  }, []);

  const emitTyping = useCallback((chatId) => socket.emit("typing", { chatId }), []);
  const emitStopTyping = useCallback((chatId) => socket.emit("stop_typing", { chatId }), []);

  const addReaction = useCallback((messageId, emoji, chatId) =>
    socket.emit("add_reaction", { messageId, emoji, chatId }), []);
  const removeReaction = useCallback((messageId, chatId) =>
    socket.emit("remove_reaction", { messageId, chatId }), []);

  const searchUsers = useCallback(async (q) => {
    const { data } = await api.get(`/api/chats/search?q=${q}`);
    return data;
  }, []);

  const createGroup = useCallback(async (groupName, participantIds) => {
    const { data: chat } = await api.post("/api/chats/group", { groupName, participantIds });
    dispatch({ type: "UPSERT_CHAT", payload: chat });
    await openChat(chat._id);
  }, [openChat]);

  const joinGroupByCode = useCallback(async (code) => {
    const { data: chat } = await api.post("/api/chats/join", { code });
    dispatch({ type: "UPSERT_CHAT", payload: chat });
    socket.emit("join_chat", { chatId: chat._id });
    await openChat(chat._id);
    return chat;
  }, [openChat]);

  const leaveGroup = useCallback(async (chatId) => {
    await api.post(`/api/chats/${chatId}/leave`);
    socket.emit("leave_chat", { chatId });
    dispatch({ type: "REMOVE_CHAT", payload: chatId });
  }, []);

  return (
    <ChatContext.Provider value={{
      ...state,
      register, login, logout,
      fetchChats, openChat, openDM,
      sendMessage, emitTyping, emitStopTyping,
      addReaction, removeReaction,
      searchUsers, createGroup, joinGroupByCode, leaveGroup,
    }}>
      {children}
    </ChatContext.Provider>
  );
}

export const useChat = () => useContext(ChatContext);
