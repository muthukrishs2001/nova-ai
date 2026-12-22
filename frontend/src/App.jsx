import React, { useState } from "react";
import LoginRegister from "./pages/LoginRegister";
import NovaHud from "./pages/NovaHud";
import AdminPanel from "./pages/AdminPanel";
import GuestPanel from "./pages/GuestPanel";

export default function App() {
  const [token, setToken] = useState(localStorage.getItem("nova_token") || "");
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("nova_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [view, setView] = useState("hud");
  const [adminSection, setAdminSection] = useState("profile");

  const handleAuthSuccess = (newToken, userData) => {
    localStorage.setItem("nova_token", newToken);
    localStorage.setItem("nova_user", JSON.stringify(userData));
    setToken(newToken);
    setUser(userData);
    setView("hud");
  };

  const handleUserUpdate = (updatedUser) => {
    localStorage.setItem("nova_user", JSON.stringify(updatedUser));
    setUser(updatedUser);
  };

  const handleLogout = () => {
    localStorage.removeItem("nova_token");
    localStorage.removeItem("nova_user");
    setToken("");
    setUser(null);
  };

  if (!token || !user) {
    return <LoginRegister onAuthSuccess={handleAuthSuccess} />;
  }

  if (view === "admin" && user.role === "owner") {
    return (
      <AdminPanel
        user={user}
        token={token}
        initialSection={adminSection}
        onBack={() => setView("hud")}
        onUserUpdate={handleUserUpdate}
        onLogout={handleLogout}
      />
    );
  }

  if (view === "guest") {
    return (
      <GuestPanel
        user={user}
        token={token}
        onBack={() => setView("hud")}
        onUserUpdate={handleUserUpdate}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <NovaHud
      user={user}
      token={token}
      onOpenAdmin={(section = "profile") => {
        setAdminSection(section);
        setView("admin");
      }}
      onOpenGuestProfile={() => setView("guest")}
      onLogout={handleLogout}
    />
  );
}