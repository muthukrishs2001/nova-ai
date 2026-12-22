const { io } = require("socket.io-client");
const CryptoJS = require("crypto-js");
const { exec } = require("child_process");
const path = require("path");
const os = require("os");

const SERVER_URL = "http://localhost:5000";
const AES_SECRET_KEY = "nova_aes256_military_grade_key_32chr";

const socket = io(SERVER_URL);

// AES-256 Decryption
const decryptPayload = (cipherText) => {
  try {
    const bytes = CryptoJS.AES.decrypt(cipherText, AES_SECRET_KEY);
    const decrypted = bytes.toString(CryptoJS.enc.Utf8);
    return JSON.parse(decrypted);
  } catch (err) {
    return null;
  }
};

socket.on("connect", () => {
  console.log("🟢 N.O.V.A. Windows Laptop Agent Connected & Armed!");
});

socket.on("execute_laptop_command", (encryptedPayload) => {
  const data = decryptPayload(encryptedPayload);
  if (!data || !data.command) {
    console.log("⚠️ Rejected invalid/unencrypted command.");
    return;
  }

  const cmd = data.command.toLowerCase().trim();
  console.log(`⚡ Executing Command from ${data.requestedBy}: "${cmd}"`);

  // 1. Windows Screen Lock
  if (cmd.includes("lock screen")) {
    exec("rundll32.exe user32.dll,LockWorkStation");
    return;
  }

  // 2. Common Folders
  const homeDir = os.homedir();
  if (cmd.includes("downloads")) {
    exec(`explorer "${path.join(homeDir, "Downloads")}"`);
    return;
  }
  if (cmd.includes("documents")) {
    exec(`explorer "${path.join(homeDir, "Documents")}"`);
    return;
  }
  if (cmd.includes("desktop")) {
    exec(`explorer "${path.join(homeDir, "Desktop")}"`);
    return;
  }

  // 3. Common Applications
  if (cmd.includes("chrome")) {
    exec("start chrome");
    return;
  }
  if (cmd.includes("vs code") || cmd.includes("vscode") || cmd.includes("code")) {
    exec("code");
    return;
  }
  if (cmd.includes("notepad")) {
    exec("start notepad");
    return;
  }
  if (cmd.includes("calculator") || cmd.includes("calc")) {
    exec("start calc");
    return;
  }
  if (cmd.includes("youtube")) {
    exec("start https://www.youtube.com");
    return;
  }

  console.log(`ℹ️ Unmapped command: ${cmd}`);
});

socket.on("disconnect", () => {
  console.log("🔴 Disconnected from N.O.V.A. Core Server. Reconnecting...");
});

