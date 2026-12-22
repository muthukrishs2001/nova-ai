import React, { useState, useEffect } from "react";
import axios from "axios";
import { API_BASE } from "../config";
import { triggerSecurityAlarm } from "../utils/alarmSound";
import "./NovaHud.css";

export default function LoginRegister({ onAuthSuccess }) {
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [needs2FA, setNeeds2FA] = useState(false);
  const [twoFactorMethod, setTwoFactorMethod] = useState("");
  const [infoMsg, setInfoMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem("nova_theme") || "dark";
    document.documentElement.setAttribute("data-theme", savedTheme);
  }, []);

  const captureIntruderSnapshot = async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) return "";
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      const video = document.createElement("video");
      video.srcObject = stream;
      await video.play();
      const canvas = document.createElement("canvas");
      canvas.width = 320;
      canvas.height = 240;
      canvas.getContext("2d").drawImage(video, 0, 0, 320, 240);
      stream.getTracks().forEach((t) => t.stop());
      return canvas.toDataURL("image/jpeg", 0.65);
    } catch {
      return "";
    }
  };

  const verifyDeviceBiometric = async () => {
    try {
      if (!window.PublicKeyCredential) {
        setErrorMsg("Indha device-la Biometric Fingerprint support illa paas!");
        return;
      }
      const challenge = new Uint8Array(32);
      window.crypto.getRandomValues(challenge);
      await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: "N.O.V.A. AI System" },
          user: {
            id: new Uint8Array(16),
            name: username || "nova_user",
            displayName: username || "N.O.V.A User",
          },
          pubKeyCredParams: [{ alg: -7, type: "public-key" }],
          authenticatorSelection: {
            authenticatorAttachment: "platform",
            userVerification: "required",
          },
          timeout: 30000,
        },
      });
      await submitLoginRequest(true);
    } catch {
      setErrorMsg("Fingerprint / Biometric verification fail aayiduchu paas!");
      triggerSecurityAlarm("Biometric verification failed!");
    }
  };

  const submitLoginRequest = async (biometricVerified = false) => {
    setErrorMsg("");
    setLoading(true);
    try {
      const res = await axios.post(`${API_BASE}/auth/login`, {
        username,
        password,
        twoFactorCode: needs2FA ? twoFactorCode : undefined,
        biometricVerified,
      });

      if (res.data.requires2FA) {
        setNeeds2FA(true);
        setTwoFactorMethod(res.data.method || "email_otp");
        setInfoMsg(res.data.message || "2FA Verification Required");
        setLoading(false);
        return;
      }

      onAuthSuccess(res.data.token, res.data.user);
    } catch (err) {
      const serverMsg =
        err.response?.data?.message ||
        "ACCESS DENIED! Username alladhu Password thappaa irukku paas.";
      setErrorMsg(serverMsg);
      triggerSecurityAlarm(serverMsg);

      const photo = await captureIntruderSnapshot();
      axios
        .post(`${API_BASE}/auth/intruder-alert`, {
          username: username || "Unknown",
          intruderPhoto: photo,
          details: `Failed login attempt: ${serverMsg}`,
        })
        .catch(() => {});
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isRegister) {
      setErrorMsg("");
      setLoading(true);
      try {
        const res = await axios.post(`${API_BASE}/auth/register`, {
          username,
          email,
          phone,
          password,
        });
        onAuthSuccess(res.data.token, res.data.user);
      } catch (err) {
        const serverMsg =
          err.response?.data?.message || "Registration-la error vandhirukku paas!";
        setErrorMsg(serverMsg);
      } finally {
        setLoading(false);
      }
    } else {
      await submitLoginRequest(false);
    }
  };

  return (
    <div
      className="nova-container"
      style={{ justifyContent: "center", alignItems: "center", padding: "18px" }}
    >
      <div
        className="admin-tab-card"
        style={{
          width: "100%",
          maxWidth: "410px",
          padding: "24px 20px",
          textAlign: "center",
        }}
      >
        <img
          src="/nova-logo.svg"
          alt="N.O.V.A."
          style={{
            width: "74px",
            height: "74px",
            borderRadius: "50%",
            margin: "0 auto 10px",
            display: "block",
            border: "2px solid var(--cyan-primary)",
          }}
        />

        <h2
          className="nova-title"
          style={{ fontSize: "1.6rem", letterSpacing: "6px", textIndent: "6px" }}
        >
          N.O.V.A.
        </h2>
        <div
          style={{
            fontFamily: "Orbitron",
            fontSize: "0.66rem",
            color: "var(--cyan-mid)",
            letterSpacing: "3px",
            marginBottom: "18px",
          }}
        >
          {isRegister ? "NEW CLEARANCE REGISTRATION" : "SECURITY AUTHENTICATION"}
        </div>

        {errorMsg && (
          <div
            style={{
              background: "rgba(244, 63, 94, 0.14)",
              border: "1px solid var(--danger)",
              color: "var(--danger)",
              padding: "9px 12px",
              borderRadius: "8px",
              fontSize: "0.84rem",
              marginBottom: "14px",
              fontWeight: 600,
            }}
          >
            ACCESS DENIED — {errorMsg}
          </div>
        )}

        {infoMsg && !errorMsg && (
          <div
            style={{
              background: "rgba(34, 211, 238, 0.12)",
              border: "1px solid var(--cyan-primary)",
              color: "var(--cyan-primary)",
              padding: "9px 12px",
              borderRadius: "8px",
              fontSize: "0.82rem",
              marginBottom: "14px",
            }}
          >
            {infoMsg}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          style={{ display: "flex", flexDirection: "column", gap: "12px", textAlign: "left" }}
        >
          <div>
            <label className="pro-field-label">
              {isRegister ? "USERNAME" : "USERNAME OR EMAIL"}
            </label>
            <input
              className="pro-field-input"
              placeholder={isRegister ? "Enter username" : "Enter Username or Email"}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>

          {isRegister && (
            <>
              <div>
                <label className="pro-field-label">EMAIL ADDRESS</label>
                <input
                  className="pro-field-input"
                  type="email"
                  placeholder="Enter email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="pro-field-label">PHONE NUMBER</label>
                <input
                  className="pro-field-input"
                  placeholder="Enter phone number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </>
          )}

          <div>
            <label className="pro-field-label">PASSCODE</label>
            <input
              className="pro-field-input"
              type="password"
              placeholder="Enter passcode"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {needs2FA && !isRegister && twoFactorMethod !== "biometric" && (
            <div>
              <label className="pro-field-label">
                {twoFactorMethod === "custom_pin"
                  ? "6-DIGIT CUSTOM SECURITY PIN"
                  : "6-DIGIT EMAIL OTP CODE"}
              </label>
              <input
                className="pro-field-input"
                placeholder="000000"
                maxLength={6}
                value={twoFactorCode}
                onChange={(e) => setTwoFactorCode(e.target.value)}
                required
              />
            </div>
          )}

          {needs2FA && !isRegister && twoFactorMethod === "biometric" ? (
            <button
              type="button"
              className="hud-btn active"
              style={{ width: "100%", padding: "12px", marginTop: "4px" }}
              onClick={verifyDeviceBiometric}
            >
              SCAN FINGERPRINT / DEVICE BIOMETRIC
            </button>
          ) : (
            <button
              type="submit"
              className="hud-btn active"
              style={{ width: "100%", padding: "12px", marginTop: "4px" }}
              disabled={loading}
            >
              {loading
                ? "VERIFYING..."
                : isRegister
                ? "CREATE ACCOUNT"
                : needs2FA
                ? "VERIFY & ENTER"
                : "INITIALIZE LOGIN"}
            </button>
          )}
        </form>

        <div style={{ marginTop: "14px" }}>
          <button
            type="button"
            onClick={() => {
              setIsRegister((prev) => !prev);
              setErrorMsg("");
              setInfoMsg("");
              setNeeds2FA(false);
            }}
            style={{
              background: "none",
              border: "none",
              color: "var(--cyan-primary)",
              fontFamily: "Orbitron",
              fontSize: "0.66rem",
              letterSpacing: "1px",
              cursor: "pointer",
            }}
          >
            {isRegister
              ? "ALREADY REGISTERED? LOGIN HERE"
              : "NEW USER? REGISTER GUEST ACCESS"}
          </button>
        </div>
      </div>
    </div>
  );
}