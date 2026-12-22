import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import { io } from "socket.io-client";
import { API_BASE, SERVER_URL } from "../config";
import { encryptCommand } from "../utils/encryption";
import { triggerSecurityAlarm } from "../utils/alarmSound";
import "./NovaHud.css";

const socket = io(SERVER_URL);

const WAVE_HEIGHTS = [
  10, 14, 18, 12, 22, 32, 20, 15, 26, 34, 24, 14, 18, 32, 38, 28,
  16, 24, 32, 22, 14, 20, 30, 36, 25, 16, 22, 15, 12, 16, 13, 10,
];

function detectReplySpeechLang(text) {
  if (/[\u0B80-\u0BFF]/.test(text)) return "ta-IN"; // Tamil
  if (/[\u0900-\u097F]/.test(text)) return "hi-IN"; // Hindi / Marathi
  if (/[\u0C00-\u0C7F]/.test(text)) return "te-IN"; // Telugu
  if (/[\u0D00-\u0D7F]/.test(text)) return "ml-IN"; // Malayalam
  if (/[\u0C80-\u0CFF]/.test(text)) return "kn-IN"; // Kannada
  if (/[\u0980-\u09FF]/.test(text)) return "bn-IN"; // Bengali
  if (/[\u3040-\u30FF]/.test(text)) return "ja-JP"; // Japanese
  if (/[\u4E00-\u9FFF]/.test(text)) return "zh-CN"; // Chinese
  if (/[\uAC00-\uD7AF]/.test(text)) return "ko-KR"; // Korean
  if (/[\u0600-\u06FF]/.test(text)) return "ar-SA"; // Arabic
  if (/[\u0400-\u04FF]/.test(text)) return "ru-RU"; // Russian
  return navigator.language || "en-IN";
}

function CompactArcReactor({ size = 40, spinning = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      <circle
        cx="50"
        cy="50"
        r="44"
        fill="none"
        stroke="var(--cyan-primary)"
        strokeWidth="2.5"
        strokeDasharray="16 8"
        className={spinning ? "spin-fast" : ""}
        style={{ transformOrigin: "50px 50px" }}
      />
      <circle
        cx="50"
        cy="50"
        r="33"
        fill="none"
        stroke="var(--cyan-mid)"
        strokeWidth="4"
        strokeDasharray="10 6"
      />
      <circle cx="50" cy="50" r="20" fill="var(--cyan-primary)" opacity="0.25" />
      <circle cx="50" cy="50" r="13" fill="#ffffff" stroke="var(--cyan-primary)" strokeWidth="2.5" />
    </svg>
  );
}

export default function NovaHud({ user, token, onOpenAdmin, onOpenGuestProfile, onLogout }) {
  const [theme, setTheme] = useState(() => localStorage.getItem("nova_theme") || "dark");
  const [deviceLink, setDeviceLink] = useState(user?.deviceLinkMode || false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [liveSpokenPreview, setLiveSpokenPreview] = useState("");
  const [attachedFile, setAttachedFile] = useState(null);
  const [chatPopOpen, setChatPopOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [liveIntruderBanner, setLiveIntruderBanner] = useState(null);

  const isOwner = user?.role === "owner";
  const historyStorageKey = `nova_history_${user?.id || user?.username || "owner"}`;

  const [messages, setMessages] = useState(() => {
    const saved = localStorage.getItem(historyStorageKey);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {
        // fallback
      }
    }
    return [
      {
        sender: "nova",
        text: `Systems online. Welcome back, ${user.username}. Tap the Arc Reactor and speak in any language.`,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    ];
  });

  const [ytLinks, setYtLinks] = useState([]);
  const fileInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const chatEndRef = useRef(null);
  const attachedFileRef = useRef(null);
  const transcriptBufferRef = useRef("");
  const isUserStoppingRef = useRef(false);

  useEffect(() => {
    attachedFileRef.current = attachedFile;
  }, [attachedFile]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("nova_theme", theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(historyStorageKey, JSON.stringify(messages));
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, historyStorageKey, liveSpokenPreview, isLoading]);

  useEffect(() => {
    if (!isOwner) return;
    const onIntruderEvent = (alertData) => {
      setLiveIntruderBanner(alertData);
      triggerSecurityAlarm(
        `SECURITY BREACH ALERT! Unauthorized login attempt detected for ${alertData?.username || "Unknown"}.`
      );
    };
    socket.on("nova_intruder_alert", onIntruderEvent);
    return () => socket.off("nova_intruder_alert", onIntruderEvent);
  }, [isOwner]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  const appendMessage = (sender, text, fileName = null) => {
    const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setMessages((prev) => [
      ...prev,
      { sender, text, fileName, time, date: new Date().toLocaleDateString() },
    ]);
  };

  const speakReply = (text) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const cleanText = text.replace(/[*#_`]/g, "");
    const utter = new SpeechSynthesisUtterance(cleanText);
    utter.lang = detectReplySpeechLang(cleanText);
    utter.pitch = user?.voiceSettings?.pitch || 1.0;
    utter.rate = user?.voiceSettings?.rate || 1.0;
    utter.onstart = () => setSpeaking(true);
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utter);
  };

  const toggleDeviceLink = async () => {
    if (!isOwner) return;
    try {
      const nextMode = !deviceLink;
      await axios.put(
        `${API_BASE}/control/settings`,
        { deviceLinkMode: nextMode },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setDeviceLink(nextMode);
      const statusMsg = nextMode
        ? "Device Link Activated. Hardware bridge connected."
        : "Device Link Offline. Standard AI mode active.";
      appendMessage("nova", statusMsg);
      speakReply(statusMsg);
    } catch {
      triggerSecurityAlarm("Device Link maatra mudiyavillai! Backend server-ai check pannunga paas.");
    }
  };

  const stopAndDispatchVoice = () => {
    isUserStoppingRef.current = true;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    setListening(false);
    const captured = (transcriptBufferRef.current || prompt).trim();
    transcriptBufferRef.current = "";
    setLiveSpokenPreview("");

    if (captured || attachedFileRef.current) {
      handleSendCommand(captured);
    } else {
      appendMessage(
        "nova",
        "Kural edhuvum record aagavillai paas! Browser top bar-la Microphone Allow irukkaa nu paarunga, illana keezha type pannunga."
      );
    }
  };

  const toggleReactorVoice = () => {
    if (listening) {
      stopAndDispatchVoice();
      return;
    }
    setChatPopOpen(true);
    startVoiceRecognition();
  };

  const startVoiceRecognition = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setChatPopOpen(true);
      appendMessage(
        "nova",
        "Unga browser-la Voice Recognition support illa paas. Google Chrome alladhu Microsoft Edge use pannunga."
      );
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
    }

    const recognition = new SpeechRec();
    recognition.lang = navigator.language || "en-IN";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognitionRef.current = recognition;
    isUserStoppingRef.current = false;
    transcriptBufferRef.current = "";
    setLiveSpokenPreview("");
    setListening(true);

    recognition.onresult = (event) => {
      let fullTranscript = "";
      for (let i = 0; i < event.results.length; i++) {
        fullTranscript += event.results[i][0].transcript;
      }
      transcriptBufferRef.current = fullTranscript;
      setLiveSpokenPreview(fullTranscript);
      setPrompt(fullTranscript);
    };

    recognition.onerror = (event) => {
      setListening(false);
      setLiveSpokenPreview("");
      if (event.error === "not-allowed") {
        appendMessage(
          "nova",
          "Microphone permission block aayirukku! Browser URL bar-la Lock icon click panni Microphone = Allow kudunga paas."
        );
      } else if (event.error === "network") {
        appendMessage(
          "nova",
          "Voice Recognition-ku internet connection thevai paas! Network-ai check pannunga."
        );
      } else if (event.error !== "aborted") {
        appendMessage("nova", `Voice capture error (${event.error}). Keezha type panniyum pesalam paas.`);
      }
    };

    recognition.onend = () => {
      setListening(false);
      if (!isUserStoppingRef.current) {
        const autoCaptured = transcriptBufferRef.current.trim();
        transcriptBufferRef.current = "";
        setLiveSpokenPreview("");
        if (autoCaptured) {
          handleSendCommand(autoCaptured);
        }
      }
    };

    try {
      recognition.start();
    } catch {
      setListening(false);
    }
  };

  const handleFilePick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachedFile(file);
    attachedFileRef.current = file;
    e.target.value = "";
  };

  const handleSendCommand = async (customText) => {
    if (listening && recognitionRef.current) {
      isUserStoppingRef.current = true;
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setListening(false);
    }

    const rawQuery = (
      customText !== undefined ? customText : transcriptBufferRef.current || prompt
    ).trim();
    const currentFile = attachedFileRef.current || attachedFile;

    if (!rawQuery && !currentFile) return;

    transcriptBufferRef.current = "";
    setLiveSpokenPreview("");
    setPrompt("");
    setAttachedFile(null);
    attachedFileRef.current = null;

    setChatPopOpen(true);

    const messageBody = rawQuery || "Analyze this attached file.";
    appendMessage("user", messageBody, currentFile ? currentFile.name : null);

    const lower = rawQuery.toLowerCase();

    if (lower.startsWith("open ") || lower.includes("lock screen") || lower.includes("call ")) {
      if (!isOwner || !deviceLink) {
        const denyMsg =
          "Anumadhi marukkappattadhu! Hardware control-ku Admin anumadhiyum Device Link ON-um thevai paas.";
        triggerSecurityAlarm(denyMsg);
        appendMessage("nova", denyMsg);
        speakReply(denyMsg);
        return;
      }
      const encrypted = encryptCommand({
        command: lower,
        requestedBy: user.username,
        time: Date.now(),
      });
      socket.emit("nova_device_command", encrypted);
      const execMsg = `Encrypted device command executed: "${rawQuery}"`;
      appendMessage("nova", execMsg);
      speakReply(execMsg);
      return;
    }

    if (lower.includes("youtube") || lower.includes("song") || lower.includes("video")) {
      setIsLoading(true);
      try {
        const res = await axios.get(`${API_BASE}/ai/youtube?q=${encodeURIComponent(rawQuery)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setYtLinks(res.data.results || []);
        const ytMsg = `Found ${res.data.results?.length || 0} YouTube results for "${rawQuery}".`;
        appendMessage("nova", ytMsg);
        speakReply(ytMsg);
      } catch {
        const errText = "YouTube thedalil pizhai yerpattulladhu! Network alladhu API-ai check pannunga paas.";
        appendMessage("nova", errText);
        speakReply(errText);
      } finally {
        setIsLoading(false);
      }
      return;
    }

    setIsLoading(true);
    try {
      const payloadPrompt = currentFile
        ? `[Attached File: ${currentFile.name} (${Math.round(currentFile.size / 1024)} KB)]\n${messageBody}`
        : messageBody;

      const res = await axios.post(
        `${API_BASE}/ai/chat`,
        { prompt: payloadPrompt, preferredLanguage: "auto" },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      appendMessage("nova", res.data.reply);
      speakReply(res.data.reply);
    } catch (err) {
      const errDetail =
        err.response?.data?.message ||
        "N.O.V.A Core Server alladhu Gemini API udan inaikka mudiyavillai! Backend odudhaa nu paarunga paas.";
      appendMessage("nova", errDetail);
      speakReply(errDetail);
    } finally {
      setIsLoading(false);
    }
  };

  const clearHistory = () => {
    const fresh = [
      {
        sender: "nova",
        text: `History cleared. Systems ready for ${user.username}.`,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    ];
    setMessages(fresh);
    localStorage.setItem(historyStorageKey, JSON.stringify(fresh));
  };

  const renderChatStream = () => (
    <>
      <div className="chat-history">
        {messages.map((m, idx) => (
          <div key={idx} className={m.sender === "user" ? "msg-user" : "msg-nova"}>
            {m.fileName && (
              <div className="msg-file-tag">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
                <span>{m.fileName}</span>
              </div>
            )}
            <div style={{ whiteSpace: "pre-wrap" }}>{m.text}</div>
            {m.time && (
              <div style={{ fontSize: "0.64rem", opacity: 0.65, marginTop: "3px", textAlign: "right" }}>
                {m.time}
              </div>
            )}
          </div>
        ))}

        {listening && (
          <div
            className="msg-user"
            style={{
              borderColor: "var(--danger)",
              background: "rgba(244, 63, 94, 0.14)",
            }}
          >
            <div style={{ fontFamily: "Orbitron", fontSize: "0.62rem", color: "var(--danger)" }}>
              LIVE VOICE CAPTURE (TAP REACTOR TO SEND)...
            </div>
            <div>{liveSpokenPreview || "Listening... speak now..."}</div>
          </div>
        )}

        {isLoading && (
          <div className="watermark-loader-wrap">
            <CompactArcReactor size={62} spinning={true} />
            <span className="watermark-loader-text">N.O.V.A PROCESSING...</span>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {ytLinks.length > 0 && (
        <div
          style={{
            marginBottom: "8px",
            fontSize: "0.84rem",
            background: "var(--bg-card)",
            border: "1px solid var(--cyan-border)",
            padding: "8px",
            borderRadius: "8px",
          }}
        >
          <strong style={{ color: "var(--cyan-primary)" }}>YOUTUBE RESULTS:</strong>
          {ytLinks.map((v, i) => (
            <div key={i} style={{ marginTop: "4px" }}>
              <a
                href={v.url}
                target="_blank"
                rel="noreferrer"
                style={{ color: "var(--cyan-mid)", textDecoration: "none" }}
              >
                {v.title}
              </a>
            </div>
          ))}
        </div>
      )}
    </>
  );

  return (
    <div className="nova-container">
      {liveIntruderBanner && isOwner && (
        <div
          style={{
            background: "rgba(244, 63, 94, 0.94)",
            color: "#ffffff",
            padding: "10px 14px",
            borderRadius: "10px",
            marginBottom: "8px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "10px",
            zIndex: 50,
          }}
        >
          <div style={{ fontSize: "0.82rem", fontWeight: 700 }}>
            SECURITY ALERT: Unauthorized attempt on "{liveIntruderBanner.username}" — Email & Snapshot Logged!
          </div>
          <div style={{ display: "flex", gap: "6px" }}>
            <button
              type="button"
              className="hud-btn"
              style={{ background: "#ffffff", color: "#e11d48", border: "none" }}
              onClick={() => {
                setLiveIntruderBanner(null);
                onOpenAdmin("intruders");
              }}
            >
              VIEW
            </button>
            <button
              type="button"
              className="hud-btn"
              style={{ color: "#ffffff", borderColor: "#ffffff" }}
              onClick={() => setLiveIntruderBanner(null)}
            >
              X
            </button>
          </div>
        </div>
      )}

      {/* Symmetrical Top Bar */}
      <div className="nova-top-bar">
        <div className="top-left-slot">
          <button
            type="button"
            className="power-exit-circle"
            onClick={onLogout}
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
            onClick={() => setProfileMenuOpen(true)}
            title="Account & Settings"
          >
            {user?.profilePhoto ? (
              <img src={user.profilePhoto} alt={user.username} className="nav-avatar-img" />
            ) : (
              <div className="nav-avatar-fallback">{user?.username?.[0]?.toUpperCase() || "N"}</div>
            )}
            {!isOwner && <span className="guest-badge-dot">GUEST</span>}
          </button>
        </div>
      </div>

      {/* Main Workspace */}
      <div className="hud-workspace">
        <div className="hud-left-pane">
          <div
            className={`reactor-stage ${listening || isLoading ? "listening" : ""}`}
            onClick={toggleReactorVoice}
            title={listening ? "Tap Reactor again to stop & send" : "Tap Arc Reactor to speak"}
          >
            <svg className="reactor-svg" viewBox="0 0 320 320">
              <defs>
                <radialGradient id="plasmaCore" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="42%" stopColor="#9bf8ff" />
                  <stop offset="78%" stopColor="#22d3ee" />
                  <stop offset="100%" stopColor="#084c61" stopOpacity="0.25" />
                </radialGradient>
                <linearGradient id="metalRing" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#4c738a" />
                  <stop offset="50%" stopColor="#162a3a" />
                  <stop offset="100%" stopColor="#5c8aa3" />
                </linearGradient>
                <filter id="softCyanGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="2.2" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>

                <path id="arcTopLeft" d="M 38 128 A 126 126 0 0 1 128 38" fill="none" />
                <path id="arcTopRight" d="M 192 38 A 126 126 0 0 1 282 128" fill="none" />
                <path id="arcBottomLeft" d="M 34 190 A 130 130 0 0 0 130 286" fill="none" />
                <path id="arcBottomRight" d="M 190 286 A 130 130 0 0 0 286 190" fill="none" />
              </defs>

              <path d="M 26 128 A 138 138 0 0 1 128 26" fill="none" stroke="var(--cyan-primary)" strokeWidth="2" opacity="0.72" />
              <path d="M 192 26 A 138 138 0 0 1 294 128" fill="none" stroke="var(--cyan-primary)" strokeWidth="2" opacity="0.72" />
              <path d="M 294 192 A 138 138 0 0 1 192 294" fill="none" stroke="var(--cyan-primary)" strokeWidth="2" opacity="0.72" />
              <path d="M 128 294 A 138 138 0 0 1 26 192" fill="none" stroke="var(--cyan-primary)" strokeWidth="2" opacity="0.72" />

              <text fill="var(--cyan-primary)" fontSize="7.3" fontFamily="Orbitron" letterSpacing="1.5">
                <textPath href="#arcTopLeft" startOffset="50%" textAnchor="middle">
                  {listening ? "LISTENING..." : "VOICE READY"}
                </textPath>
              </text>
              <text fill="var(--cyan-primary)" fontSize="7.0" fontFamily="Orbitron" letterSpacing="1.2">
                <textPath href="#arcTopRight" startOffset="50%" textAnchor="middle">
                  {deviceLink ? "DEVICE LINK ON" : "NEURAL CORE ONLINE"}
                </textPath>
              </text>
              <text fill="var(--cyan-primary)" fontSize="7.2" fontFamily="Orbitron" letterSpacing="1.4">
                <textPath href="#arcBottomLeft" startOffset="50%" textAnchor="middle">
                  AES-256 ENCRYPTED
                </textPath>
              </text>
              <text fill="var(--cyan-primary)" fontSize="7.3" fontFamily="Orbitron" letterSpacing="1.5">
                <textPath href="#arcBottomRight" startOffset="50%" textAnchor="middle">
                  SECURITY: ARMED
                </textPath>
              </text>

              <g className="spin-cw-slow">
                <circle cx="160" cy="160" r="108" fill="none" stroke="var(--cyan-border)" strokeWidth="1.8" strokeDasharray="16 8 4 8" />
                <circle cx="160" cy="160" r="100" fill="none" stroke="url(#metalRing)" strokeWidth="8" />
                {Array.from({ length: 36 }).map((_, i) => (
                  <line
                    key={i}
                    x1="160"
                    y1="52"
                    x2="160"
                    y2="58"
                    stroke="var(--cyan-primary)"
                    strokeWidth={i % 3 === 0 ? "1.8" : "1"}
                    opacity={i % 3 === 0 ? "0.8" : "0.35"}
                    transform={`rotate(${i * 10} 160 160)`}
                  />
                ))}
              </g>

              <g filter="url(#softCyanGlow)">
                {Array.from({ length: 12 }).map((_, i) => (
                  <g key={i} transform={`rotate(${i * 30} 160 160)`}>
                    <rect x="151" y="70" width="18" height="25" rx="3" fill="#0b2436" stroke="var(--cyan-primary)" strokeWidth="1.5" />
                    <rect x="154" y="73" width="12" height="19" rx="2" fill="#a5f3fc" opacity="0.88" />
                  </g>
                ))}
              </g>

              <g className="spin-ccw-med">
                <circle cx="160" cy="160" r="56" fill="none" stroke="#1b3b4e" strokeWidth="9" />
                <circle cx="160" cy="160" r="56" fill="none" stroke="var(--cyan-primary)" strokeWidth="1.8" strokeDasharray="22 14" />
                <circle cx="160" cy="160" r="44" fill="none" stroke="#7dd3fc" strokeWidth="2" strokeDasharray="8 6" />
              </g>

              <line x1="160" y1="98" x2="160" y2="120" stroke="#537d96" strokeWidth="5" />
              <line x1="160" y1="200" x2="160" y2="222" stroke="#537d96" strokeWidth="5" />
              <line x1="98" y1="160" x2="120" y2="160" stroke="#537d96" strokeWidth="5" />
              <line x1="200" y1="160" x2="222" y2="160" stroke="#537d96" strokeWidth="5" />

              <g className="core-pulse" filter="url(#softCyanGlow)">
                <circle cx="160" cy="160" r="34" fill="#072235" stroke="var(--cyan-primary)" strokeWidth="2" />
                <circle cx="160" cy="160" r="25" fill="url(#plasmaCore)" />
              </g>
            </svg>
          </div>

          <div className={`waveform-strip ${listening || speaking ? "active" : ""}`}>
            {WAVE_HEIGHTS.map((h, i) => (
              <div
                key={i}
                className="wave-bar"
                style={{
                  height: `${h}px`,
                  animationDelay: `${(i % 8) * 0.12}s`,
                }}
              />
            ))}
          </div>

          <div className="tap-hint">
            {listening
              ? "SPEAK NOW — TAP REACTOR AGAIN TO SEND"
              : "TAP ARC REACTOR TO START LIVE VOICE CHAT"}
          </div>
        </div>

        {/* Tablet & Desktop Chat Pane */}
        <div className="desktop-chat-pane">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--cyan-border)", paddingBottom: "8px", marginBottom: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <button
                type="button"
                className={`mini-reactor-btn ${listening ? "listening" : ""}`}
                onClick={toggleReactorVoice}
                title={listening ? "Tap to Stop & Send" : "Tap Mini Arc Reactor to Speak"}
              >
                <CompactArcReactor size={36} spinning={listening || isLoading} />
              </button>
              <div>
                <div style={{ fontFamily: "Orbitron", fontSize: "0.75rem", color: "var(--cyan-primary)", letterSpacing: "1px" }}>
                  N.O.V.A RESPONSE STREAM
                </div>
                <div style={{ fontFamily: "Share Tech Mono", fontSize: "0.66rem", color: "var(--text-muted)" }}>
                  {listening ? "RECORDING VOICE... TAP REACTOR TO SEND" : "AUTO-LANGUAGE AI & VOICE READY"}
                </div>
              </div>
            </div>
          </div>
          {renderChatStream()}
        </div>
      </div>

      {/* Thumb-Zone Bottom Dock */}
      <div className="bottom-thumb-dock">
        {attachedFile && (
          <div style={{ alignSelf: "flex-start", background: "var(--bg-card)", border: "1px solid var(--cyan-primary)", borderRadius: "14px", padding: "4px 10px", fontSize: "0.78rem", color: "var(--cyan-primary)", display: "inline-flex", alignItems: "center", gap: "6px" }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
            </svg>
            <span>{attachedFile.name}</span>
            <button type="button" onClick={() => { setAttachedFile(null); attachedFileRef.current = null; }} style={{ background: "none", border: "none", color: "var(--danger)", cursor: "pointer", fontWeight: "bold" }}>
              X
            </button>
          </div>
        )}

        <div className="whatsapp-input-bar">
          <input ref={fileInputRef} type="file" style={{ display: "none" }} onChange={handleFilePick} />
          <button
            type="button"
            className="attach-icon-btn"
            onClick={() => fileInputRef.current?.click()}
            title="Attach File"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
            </svg>
          </button>

          <input
            id="nova-cmd-input"
            className="hud-input"
            placeholder={listening ? "Listening..." : "Speak or type anything..."}
            value={prompt}
            onChange={(e) => {
              setPrompt(e.target.value);
              transcriptBufferRef.current = e.target.value;
            }}
            onKeyDown={(e) => e.key === "Enter" && handleSendCommand()}
          />

          <button
            type="button"
            className={`mic-hold-btn ${listening ? "recording" : ""}`}
            onClick={toggleReactorVoice}
            title={listening ? "Stop & Send Voice" : "Tap to Speak"}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" y1="19" x2="12" y2="23" />
              <line x1="8" y1="23" x2="16" y2="23" />
            </svg>
          </button>

          <button
            type="button"
            className="mic-hold-btn"
            onClick={() => handleSendCommand()}
            title="Send Message"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          </button>
        </div>

        <div className="circular-nav-dock">
          <button
            type="button"
            className={`dock-app-item ${!chatPopOpen && !profileMenuOpen && !historyModalOpen ? "active" : ""}`}
            onClick={() => {
              setChatPopOpen(false);
              setProfileMenuOpen(false);
              setHistoryModalOpen(false);
            }}
          >
            <div className="dock-circle-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="9" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </div>
            <span className="dock-label">CORE</span>
          </button>

          <button
            type="button"
            className={`dock-app-item ${chatPopOpen ? "active" : ""}`}
            onClick={() => setChatPopOpen((prev) => !prev)}
          >
            <div className="dock-circle-icon">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </div>
            <span className="dock-label">CHAT</span>
          </button>

          {isOwner && (
            <button
              type="button"
              className={`dock-app-item ${deviceLink ? "active" : ""}`}
              onClick={toggleDeviceLink}
            >
              <div className="dock-circle-icon">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                </svg>
              </div>
              <span className="dock-label">{deviceLink ? "LINK ON" : "LINK OFF"}</span>
            </button>
          )}

          {isOwner && (
            <button
              type="button"
              className="dock-app-item"
              onClick={() => onOpenAdmin("profile")}
            >
              <div className="dock-circle-icon">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </div>
              <span className="dock-label">ADMIN</span>
            </button>
          )}

          <button
            type="button"
            className={`dock-app-item ${historyModalOpen ? "active" : ""}`}
            onClick={() => setHistoryModalOpen(true)}
          >
            <div className="dock-circle-icon">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
            <span className="dock-label">HISTORY</span>
          </button>
        </div>
      </div>

      {/* Live Voice & Chat Pop-up Box */}
      {chatPopOpen && (
        <div className="mobile-sheet-backdrop" onClick={() => setChatPopOpen(false)}>
          <div
            className="mobile-chat-sheet"
            style={{ maxWidth: "740px", margin: "0 auto" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-drag-pill" onClick={() => setChatPopOpen(false)} />

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px", borderBottom: "1px solid var(--cyan-border)", paddingBottom: "8px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <button
                  type="button"
                  className={`mini-reactor-btn ${listening ? "listening" : ""}`}
                  onClick={toggleReactorVoice}
                  title={listening ? "Tap Mini Reactor to Stop & Send" : "Tap Mini Reactor to Speak"}
                >
                  <CompactArcReactor size={36} spinning={listening || isLoading} />
                </button>
                <div>
                  <div style={{ fontFamily: "Orbitron", fontSize: "0.74rem", color: "var(--cyan-primary)", letterSpacing: "1px" }}>
                    N.O.V.A LIVE VOICE & CHAT
                  </div>
                  <div style={{ fontFamily: "Share Tech Mono", fontSize: "0.64rem", color: listening ? "var(--danger)" : "var(--text-muted)" }}>
                    {listening ? "RECORDING... TAP REACTOR TO SEND" : "TAP MINI REACTOR TO SPEAK"}
                  </div>
                </div>
              </div>

              <button className="hud-btn" style={{ padding: "5px 10px" }} onClick={() => setChatPopOpen(false)}>
                CLOSE
              </button>
            </div>

            {renderChatStream()}

            <div className="whatsapp-input-bar" style={{ marginTop: "6px" }}>
              <input
                className="hud-input"
                placeholder={listening ? "Listening..." : "Message or speak to N.O.V.A..."}
                value={prompt}
                onChange={(e) => {
                  setPrompt(e.target.value);
                  transcriptBufferRef.current = e.target.value;
                }}
                onKeyDown={(e) => e.key === "Enter" && handleSendCommand()}
              />

              <button
                type="button"
                className={`mic-hold-btn ${listening ? "recording" : ""}`}
                onClick={toggleReactorVoice}
                title={listening ? "Stop & Send" : "Tap to Speak"}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                  <line x1="12" y1="19" x2="12" y2="23" />
                  <line x1="8" y1="23" x2="16" y2="23" />
                </svg>
              </button>

              <button
                type="button"
                className="mic-hold-btn"
                onClick={() => handleSendCommand()}
                title="Send"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Profile Photo Drawer */}
      {profileMenuOpen && (
        <div className="settings-drawer-overlay" onClick={() => setProfileMenuOpen(false)}>
          <div className="settings-drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontFamily: "Orbitron", fontSize: "0.86rem", color: "var(--cyan-primary)", letterSpacing: "2px" }}>
                ACCOUNT & PAGES
              </span>

              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <button
                  type="button"
                  className="theme-circle-btn"
                  onClick={toggleTheme}
                  title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
                >
                  {theme === "dark" ? (
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="5" />
                      <line x1="12" y1="1" x2="12" y2="3" />
                      <line x1="12" y1="21" x2="12" y2="23" />
                      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                      <line x1="1" y1="12" x2="3" y2="12" />
                      <line x1="21" y1="12" x2="23" y2="12" />
                      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                    </svg>
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                    </svg>
                  )}
                </button>

                <button className="hud-btn" onClick={() => setProfileMenuOpen(false)}>
                  X
                </button>
              </div>
            </div>

            <div className="drawer-profile-card">
              {user?.profilePhoto ? (
                <img src={user.profilePhoto} alt={user.username} className="nav-avatar-img" />
              ) : (
                <div className="nav-avatar-fallback">{user?.username?.[0]?.toUpperCase() || "N"}</div>
              )}
              <div style={{ flex: 1 }}>
                <div style={{ fontFamily: "Orbitron", fontSize: "0.85rem", color: "var(--text-main)" }}>
                  {user.username}
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                  {isOwner ? "System Administrator" : "Guest Account"}
                </div>
              </div>
            </div>

            {isOwner ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "6px" }}>
                <button
                  type="button"
                  className="drawer-nav-btn"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onOpenAdmin("profile");
                  }}
                >
                  <span>ADMIN PROFILE & 2FA</span>
                  <span>&gt;</span>
                </button>

                <button
                  type="button"
                  className="drawer-nav-btn"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onOpenAdmin("apps");
                  }}
                >
                  <span>APP & HARDWARE PERMISSIONS</span>
                  <span>&gt;</span>
                </button>

                <button
                  type="button"
                  className="drawer-nav-btn"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onOpenAdmin("users");
                  }}
                >
                  <span>REGISTERED USERS & GUESTS</span>
                  <span>&gt;</span>
                </button>

                <button
                  type="button"
                  className="drawer-nav-btn"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onOpenAdmin("intruders");
                  }}
                >
                  <span>LIVE SECURITY & INTRUDERS</span>
                  <span>&gt;</span>
                </button>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "6px" }}>
                <button
                  type="button"
                  className="drawer-nav-btn"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onOpenGuestProfile();
                  }}
                >
                  <span>MY GUEST PROFILE & 2FA</span>
                  <span>&gt;</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Dedicated Separate History Drawer */}
      {historyModalOpen && (
        <div className="settings-drawer-overlay" onClick={() => setHistoryModalOpen(false)}>
          <div className="settings-drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontFamily: "Orbitron", fontSize: "0.84rem", color: "var(--cyan-primary)", letterSpacing: "1.5px" }}>
                SEARCH & CHAT HISTORY ({messages.length})
              </span>
              <div style={{ display: "flex", gap: "6px" }}>
                <button className="hud-btn danger" style={{ padding: "5px 9px", fontSize: "0.6rem" }} onClick={clearHistory}>
                  CLEAR
                </button>
                <button className="hud-btn" style={{ padding: "5px 9px" }} onClick={() => setHistoryModalOpen(false)}>
                  X
                </button>
              </div>
            </div>

            <div className="history-list">
              {messages.map((item, idx) => (
                <div key={idx} className="history-item">
                  <div className="history-meta">
                    <span>{item.sender === "user" ? user.username.toUpperCase() : "N.O.V.A"}</span>
                    <span>{item.date || "Today"} • {item.time || ""}</span>
                  </div>
                  {item.fileName && (
                    <div style={{ fontSize: "0.72rem", color: "var(--cyan-primary)", marginBottom: "2px" }}>
                      [File: {item.fileName}]
                    </div>
                  )}
                  <div style={{ color: "var(--text-main)", fontSize: "0.88rem" }}>{item.text}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}