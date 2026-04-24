import { useChat } from "./context/ChatContext";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";

export default function App() {
  const { user } = useChat();
  return user ? <Dashboard /> : <Login />;
}
