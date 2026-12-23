import React, { useState, useEffect, useRef } from "react";
import axios from "axios";

const API_BASE = "https://nova-ai-zocy.onrender.com/api";

export default function GuestPanel({ user, token, onBack, onUserUpdate, onLogout }) {
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef(null);

  const [profile, setProfile] = useState({
    username: user.username || "",
    email: user.email || "",
    phone: user.phone || "",
    profilePhoto: user.profilePhoto || "",
    newPassword: "",
  });

  const [voiceSettings, setVoiceSettings] = useState({
    pitch: user?.voiceSettings?.pitch || 1.0,
    rate: user?.voiceSettings?.rate || 1.0,
  });

  useEffect(() => {
    const savedTheme = localStorage.getItem("nova_theme") || "dark";
    document.documentElement.setAttribute("data-theme", savedTheme);
  }, []);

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

  const handleSaveGuestProfile = async () => {
    setSaving(true);
    try {
      const res = await axios.put(
        `${API_BASE}/auth/update-profile`,
        { ...profile, voiceSettings },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      onUserUpdate(res.data.user);
      setProfile((prev) => ({ ...prev, newPassword: "" }));
      alert("Guest profile and voice settings updated successfully.");
    } catch {
      alert("ப்ரொபைல் அப்டேட் ஆகவில்லை பாஸ்! திரும்பவும் முயற்சி பண்ணுங்க.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="nova-container">
      {/* Same Unified Symmetrical Top Bar */}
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
          <div className="profile-trigger-btn">
            {profile.profilePhoto ? (
              <img src={profile.profilePhoto} alt={profile.username} className="nav-avatar-img" />
            ) : (
              <div className="nav-avatar-fallback">{profile.username?.[0]?.toUpperCase() || "G"}</div>
            )}
            <span className="guest-badge-dot">GUEST</span>
          </div>
        </div>
      </div>

      {/* Left-Aligned Guest Profile & Voice Configuration */}
      <div className="admin-page-shell">
        <div className="admin-page-header">
          <h2 className="admin-page-title">GUEST PROFILE & VOICE SETTINGS</h2>
          <button type="button" className="hud-btn" onClick={onBack}>
            HOME
          </button>
        </div>

        <div className="admin-tab-card">
          <div style={{ display: "flex", alignItems: "center", gap: "14px", marginBottom: "16px", flexWrap: "wrap" }}>
            {profile.profilePhoto ? (
              <img
                src={profile.profilePhoto}
                alt="Guest"
                style={{ width: "64px", height: "64px", borderRadius: "50%", border: "2px solid var(--cyan-primary)", objectFit: "cover" }}
              />
            ) : (
              <div className="nav-avatar-fallback" style={{ width: "64px", height: "64px", fontSize: "1.3rem" }}>
                {profile.username?.[0]?.toUpperCase() || "G"}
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
                Standard Guest Clearance • AI Chat & Voice Enabled
              </span>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px" }}>
            <div>
              <label className="pro-field-label">DISPLAY NAME</label>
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
              <label className="pro-field-label">VOICE PITCH ({voiceSettings.pitch})</label>
              <input
                type="range"
                min="0.6"
                max="1.5"
                step="0.1"
                value={voiceSettings.pitch}
                onChange={(e) => setVoiceSettings({ ...voiceSettings, pitch: parseFloat(e.target.value) })}
                style={{ width: "100%", accentColor: "var(--cyan-primary)", marginTop: "8px" }}
              />
            </div>

            <div>
              <label className="pro-field-label">VOICE SPEED ({voiceSettings.rate})</label>
              <input
                type="range"
                min="0.7"
                max="1.5"
                step="0.1"
                value={voiceSettings.rate}
                onChange={(e) => setVoiceSettings({ ...voiceSettings, rate: parseFloat(e.target.value) })}
                style={{ width: "100%", accentColor: "var(--cyan-primary)", marginTop: "8px" }}
              />
            </div>
          </div>

          <div style={{ marginTop: "16px" }}>
            <button className="hud-btn active" onClick={handleSaveGuestProfile} disabled={saving}>
              {saving ? "SAVING..." : "SAVE PROFILE & VOICE"}
            </button>
          </div>
        </div>
      </div>

      {/* Guest Context Bottom Dock (No Admin Icons) */}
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

        <button type="button" className="dock-app-item active">
          <div className="dock-circle-icon">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </div>
          <span className="dock-label">PROFILE</span>
        </button>
      </div>
    </div>
  );
}