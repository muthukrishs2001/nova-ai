import React, { useState, useEffect, useRef } from "react";
import axios from "axios";

const API_BASE = "https://nova-ai-zocy.onrender.com/api";

export default function AdminPanel({
  user,
  token,
  initialSection = "profile",
  onBack,
  onUserUpdate,
  onLogout,
}) {
  const [activePage, setActivePage] = useState(initialSection);
  const [usersList, setUsersList] = useState([]);
  const [logs, setLogs] = useState([]);
  const [qrCode, setQrCode] = useState("");
  const [saving, setSaving] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const fileInputRef = useRef(null);

  const [permissions, setPermissions] = useState(
    user.permissions || {
      allowCalls: true,
      allowWhatsApp: true,
      allowScreenLock: true,
      allowLaptopSync: true,
    }
  );

  const [profile, setProfile] = useState({
    username: user.username || "",
    email: user.email || "",
    phone: user.phone || "",
    profilePhoto: user.profilePhoto || "",
    newPassword: "",
  });

  useEffect(() => {
    setActivePage(initialSection);
  }, [initialSection]);

  useEffect(() => {
    const savedTheme = localStorage.getItem("nova_theme") || "dark";
    document.documentElement.setAttribute("data-theme", savedTheme);
    fetchAdminData();
  }, []);

  const fetchAdminData = async () => {
    setLoadingData(true);
    try {
      const res = await axios.get(`${API_BASE}/control/admin-overview`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setUsersList(res.data.users || []);
      setLogs(res.data.logs || []);
    } catch (err) {
      console.error("Admin data fetch error:", err);
    } finally {
      setLoadingData(false);
    }
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setProfile((prev) => ({ ...prev, profilePhoto: reader.result }));
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      const res = await axios.put(`${API_BASE}/auth/update-profile`, profile, {
        headers: { Authorization: `Bearer ${token}` },
      });
      onUserUpdate(res.data.user);
      setProfile((prev) => ({ ...prev, newPassword: "" }));
      fetchAdminData();
      alert("Profile details updated successfully.");
    } catch {
      alert("ப்ரொபைல் அப்டேட் ஆகவில்லை பாஸ்! திரும்பவும் முயற்சி பண்ணுங்க.");
    } finally {
      setSaving(false);
    }
  };

  const togglePermission = async (key) => {
    const updated = { ...permissions, [key]: !permissions[key] };
    setPermissions(updated);
    try {
      await axios.put(
        `${API_BASE}/control/settings`,
        { permissions: updated },
        { headers: { Authorization: `Bearer ${token}` } }
      );
    } catch {
      alert("Permission மாற்ற முடியவில்லை பாஸ்! சர்வர் கனெக்ஷனை செக் பண்ணுங்க.");
    }
  };

  const handleEnable2FA = async () => {
    try {
      const res = await axios.post(
        `${API_BASE}/auth/setup-2fa`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setQrCode(res.data.qrCodeUrl);
    } catch {
      alert("2FA QR உருவாக்குவதில் பிழை ஏற்பட்டுள்ளது பாஸ்!");
    }
  };

  const handleToggleBan = async (userId) => {
    try {
      await axios.put(
        `${API_BASE}/control/toggle-ban/${userId}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      fetchAdminData();
    } catch {
      alert("யூசர் ஸ்டேட்டஸ் மாற்ற முடியவில்லை பாஸ்!");
    }
  };

  const pageTitles = {
    profile: "ADMIN PROFILE & 2FA",
    apps: "APP & HARDWARE PERMISSIONS",
    users: `REGISTERED USERS & GUESTS (${usersList.length})`,
    intruders: `LIVE SECURITY & INTRUDER LOGS (${logs.length})`,
  };

  return (
    <div className="nova-container">
      {/* Unified Symmetrical Top Bar */}
      <div className="nova-top-bar">
        <div className="top-left-slot">
          <button
            type="button"
            className="power-exit-circle"
            onClick={onLogout || onBack}
            title="Exit System"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
              <line x1="12" y1="2" x2="12" y2="12" />
            </svg>
          </button>
        </div>

        <div className="brand-center">
          <h1 className="nova-title">N.O.V.A</h1>
          <div className="nova-subtitle-row">
            <span className="subtitle-wing" />
            <span className="nova-subtitle">AI SYSTEM</span>
            <span className="subtitle-wing right" />
          </div>
        </div>

        <div className="top-right-slot">
          <button
            type="button"
            className="profile-trigger-btn"
            onClick={() => setActivePage("profile")}
            title="Admin Profile"
          >
            {profile.profilePhoto ? (
              <img src={profile.profilePhoto} alt={profile.username} className="nav-avatar-img" />
            ) : (
              <div className="nav-avatar-fallback">{profile.username?.[0]?.toUpperCase() || "A"}</div>
            )}
          </button>
        </div>
      </div>

      {/* Dedicated Sub-Page Content */}
      <div className="admin-page-shell">
        <div className="admin-page-header">
          <h2 className="admin-page-title">{pageTitles[activePage]}</h2>
          <button type="button" className="hud-btn" onClick={onBack}>
            HOME
          </button>
        </div>

        {/* Spinning Arc Reactor Watermark Loader */}
        {loadingData && (
          <div className="watermark-loader-wrap">
            <svg width="54" height="54" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="44" fill="none" stroke="var(--cyan-primary)" strokeWidth="2.5" strokeDasharray="16 8" className="spin-fast" style={{ transformOrigin: "50px 50px" }} />
              <circle cx="50" cy="50" r="14" fill="#ffffff" stroke="var(--cyan-primary)" strokeWidth="2.5" />
            </svg>
            <span className="watermark-loader-text">SYNCING SECURITY DATA...</span>
          </div>
        )}

        {/* PAGE 1: ADMIN PROFILE & 2FA */}
        {activePage === "profile" && (
          <div className="admin-tab-card">
            <div style={{ display: "flex", alignItems: "center", gap: "14px", marginBottom: "16px", flexWrap: "wrap" }}>
              {profile.profilePhoto ? (
                <img
                  src={profile.profilePhoto}
                  alt="Admin"
                  style={{ width: "68px", height: "68px", borderRadius: "50%", border: "2px solid var(--cyan-primary)", objectFit: "cover" }}
                />
              ) : (
                <div className="nav-avatar-fallback" style={{ width: "68px", height: "68px", fontSize: "1.4rem" }}>
                  {profile.username?.[0]?.toUpperCase() || "A"}
                </div>
              )}

              <div style={{ display: "flex", flexDirection: "column", gap: "6px", textAlign: "left" }}>
                <input ref={fileInputRef} type="file" accept="image/*" onChange={handlePhotoUpload} style={{ display: "none" }} />
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <button type="button" className="hud-btn" onClick={() => fileInputRef.current?.click()}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                      <circle cx="12" cy="13" r="4" />
                    </svg>
                    <span>CHOOSE PHOTO</span>
                  </button>
                  {profile.profilePhoto && (
                    <button
                      type="button"
                      className="hud-btn danger"
                      onClick={() => setProfile((prev) => ({ ...prev, profilePhoto: "" }))}
                    >
                      REMOVE
                    </button>
                  )}
                </div>
                <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                  JPG, PNG or WebP format supported
                </span>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px" }}>
              <div>
                <label className="pro-field-label">NAME</label>
                <input
                  className="pro-field-input"
                  value={profile.username}
                  onChange={(e) => setProfile({ ...profile, username: e.target.value })}
                />
              </div>

              <div>
                <label className="pro-field-label">EMAIL</label>
                <input
                  className="pro-field-input"
                  value={profile.email}
                  onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                />
              </div>

              <div>
                <label className="pro-field-label">PHONE</label>
                <input
                  className="pro-field-input"
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                />
              </div>

              <div>
                <label className="pro-field-label">NEW PASSCODE</label>
                <input
                  className="pro-field-input"
                  type="password"
                  placeholder="Leave blank to keep current"
                  value={profile.newPassword}
                  onChange={(e) => setProfile({ ...profile, newPassword: e.target.value })}
                />
              </div>
            </div>

            <div style={{ marginTop: "16px", display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
              <button className="hud-btn active" onClick={handleSaveProfile} disabled={saving}>
                {saving ? "SAVING..." : "SAVE DETAILS"}
              </button>
              <button className="hud-btn" onClick={handleEnable2FA}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <span>SETUP 2FA QR</span>
              </button>
            </div>

            {qrCode && (
              <div style={{ marginTop: "14px", padding: "12px", background: "var(--bg-card)", borderRadius: "10px", border: "1px solid var(--cyan-border)", display: "inline-block" }}>
                <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: "6px" }}>
                  Scan with Authenticator App:
                </div>
                <img src={qrCode} alt="2FA QR" style={{ background: "#fff", padding: "8px", borderRadius: "8px", width: "140px" }} />
              </div>
            )}
          </div>
        )}

        {/* PAGE 2: APP & HARDWARE PERMISSIONS */}
        {activePage === "apps" && (
          <div className="admin-tab-card">
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "12px" }}>
              {Object.keys(permissions).map((key) => (
                <div
                  key={key}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "12px 14px",
                    background: "var(--bg-card)",
                    border: "1px solid var(--cyan-border)",
                    borderRadius: "10px",
                  }}
                >
                  <span style={{ fontFamily: "Orbitron", fontSize: "0.72rem", color: "var(--text-main)" }}>
                    {key.replace("allow", "").toUpperCase()}
                  </span>
                  <button
                    className={`hud-btn ${permissions[key] ? "active" : "danger"}`}
                    onClick={() => togglePermission(key)}
                  >
                    {permissions[key] ? "ALLOWED" : "DENIED"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PAGE 3: REGISTERED USERS & GUEST PROFILES */}
        {activePage === "users" && (
          <div className="admin-tab-card">
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {usersList.map((u) => {
                const isAdminUser = u.role === "owner";
                return (
                  <div
                    key={u._id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "12px",
                      padding: "12px",
                      background: "var(--bg-card)",
                      border: "1px solid var(--cyan-border)",
                      borderRadius: "10px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
                      {u.profilePhoto ? (
                        <img src={u.profilePhoto} alt={u.username} className="nav-avatar-img" />
                      ) : (
                        <div className="nav-avatar-fallback">{u.username?.[0]?.toUpperCase() || "U"}</div>
                      )}
                      <div style={{ minWidth: 0, textAlign: "left" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          <strong style={{ color: "var(--text-main)", fontSize: "0.95rem" }}>{u.username}</strong>
                          <span style={{ fontFamily: "Orbitron", fontSize: "0.58rem", color: "var(--cyan-primary)" }}>
                            {isAdminUser ? "ADMIN" : "GUEST"}
                          </span>
                        </div>
                        <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {u.email}
                        </div>
                      </div>
                    </div>

                    {!isAdminUser && (
                      <button
                        className={`hud-btn ${u.isBanned ? "active" : "danger"}`}
                        onClick={() => handleToggleBan(u._id)}
                      >
                        {u.isBanned ? "UNBAN" : "BAN"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* PAGE 4: LIVE SECURITY & INTRUDER LOGS */}
        {activePage === "intruders" && (
          <div className="admin-tab-card">
            <div style={{ maxHeight: "56dvh", overflowY: "auto", display: "flex", flexDirection: "column", gap: "10px" }}>
              {logs.length === 0 ? (
                <div style={{ color: "var(--text-muted)", fontSize: "0.86rem" }}>No intruder alerts recorded.</div>
              ) : (
                logs.map((log, i) => (
                  <div
                    key={i}
                    style={{
                      padding: "10px 12px",
                      background: "var(--bg-card)",
                      borderLeft: `3px solid ${log.action?.includes("INTRUDER") || log.action?.includes("DENIED") ? "var(--danger)" : "var(--cyan-primary)"}`,
                      borderRadius: "8px",
                      fontSize: "0.85rem",
                      textAlign: "left",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "4px" }}>
                      <strong style={{ color: log.action?.includes("INTRUDER") || log.action?.includes("DENIED") ? "var(--danger)" : "var(--cyan-primary)" }}>
                        [{log.action}] {log.username}
                      </strong>
                      <span style={{ fontFamily: "Share Tech Mono", fontSize: "0.7rem", color: "var(--text-muted)" }}>
                        {new Date(log.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <div style={{ color: "var(--text-main)", marginTop: "3px" }}>{log.details}</div>
                    {log.intruderPhoto && (
                      <img
                        src={log.intruderPhoto}
                        alt="Intruder"
                        style={{ marginTop: "8px", width: "130px", borderRadius: "8px", border: "1px solid var(--danger)" }}
                      />
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Context-Aware Circular Bottom Navigation Bar (Pure SVG Icons) */}
      <div className="circular-nav-dock">
        <button type="button" className="dock-app-item" onClick={onBack}>
          <div className="dock-circle-icon">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="9" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </div>
          <span className="dock-label">HOME</span>
        </button>

        <button
          type="button"
          className={`dock-app-item ${activePage === "profile" ? "active" : ""}`}
          onClick={() => setActivePage("profile")}
        >
          <div className="dock-circle-icon">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </div>
          <span className="dock-label">PROFILE</span>
        </button>

        <button
          type="button"
          className={`dock-app-item ${activePage === "apps" ? "active" : ""}`}
          onClick={() => setActivePage("apps")}
        >
          <div className="dock-circle-icon">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="7" height="7" />
              <rect x="14" y="3" width="7" height="7" />
              <rect x="14" y="14" width="7" height="7" />
              <rect x="3" y="14" width="7" height="7" />
            </svg>
          </div>
          <span className="dock-label">APPS</span>
        </button>

        <button
          type="button"
          className={`dock-app-item ${activePage === "users" ? "active" : ""}`}
          onClick={() => setActivePage("users")}
        >
          <div className="dock-circle-icon">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
          <span className="dock-label">USERS</span>
        </button>

        <button
          type="button"
          className={`dock-app-item ${activePage === "intruders" ? "active" : ""}`}
          onClick={() => setActivePage("intruders")}
        >
          <div className="dock-circle-icon">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          </div>
          <span className="dock-label">ALERTS</span>
        </button>
      </div>
    </div>
  );
}