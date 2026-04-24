import { useState } from "react";
import { useChat } from "../context/ChatContext";

export default function Login() {
  const { login, register } = useChat();
  const [tab, setTab] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) return;
    setError(""); setLoading(true);
    try {
      if (tab === "login") await login(username.trim(), password);
      else await register(username.trim(), password);
    } catch (err) {
      setError(err.response?.data?.error || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <h1>💬 MERN Chat</h1>
        <div className="auth-tabs">
          <button className={tab === "login" ? "active" : ""} onClick={() => setTab("login")}>Login</button>
          <button className={tab === "register" ? "active" : ""} onClick={() => setTab("register")}>Register</button>
        </div>
        <form onSubmit={handleSubmit}>
          <input autoFocus value={username} onChange={(e) => setUsername(e.target.value)}
            placeholder="Username" maxLength={20} />
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            placeholder="Password" />
          {error && <span className="error">{error}</span>}
          <button type="submit" disabled={loading || !username.trim() || !password}>
            {loading ? "..." : tab === "login" ? "Login →" : "Register →"}
          </button>
        </form>
      </div>
    </div>
  );
}
