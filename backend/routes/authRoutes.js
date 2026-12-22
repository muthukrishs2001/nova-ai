const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer");
const User = require("../models/User");
const SecurityLog = require("../models/SecurityLog");

const router = express.Router();

// Self-contained JWT verification (prevents undefined middleware import crash)
const verifyAuth = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : authHeader;
    if (!token) {
      return res.status(401).json({ message: "Token illa paas! Thirumbavum login pannunga." });
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET || "nova_mark3_secret");
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ message: "Session mudinjiduchu! Thirumbavum login pannunga." });
  }
};

const getMailTransporter = () => {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) return null;
  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_APP_PASSWORD,
    },
  });
};

const sendSecurityEmail = async ({ to, subject, html, attachments = [] }) => {
  try {
    const transporter = getMailTransporter();
    if (!transporter || !to) return false;
    await transporter.sendMail({
      from: `"N.O.V.A. SECURITY CORE" <${process.env.GMAIL_USER}>`,
      to,
      subject,
      html,
      attachments,
    });
    return true;
  } catch (err) {
    console.error("Mail send error:", err.message);
    return false;
  }
};

router.post("/register", async (req, res) => {
  try {
    const { username, email, phone, password } = req.body;
    if (!username || !email || !password) {
      return res
        .status(400)
        .json({ message: "Username, Email matrum Password kandippaa thevai paas!" });
    }

    const existing = await User.findOne({
      $or: [{ email: email.toLowerCase() }, { username }],
    });
    if (existing) {
      return res
        .status(400)
        .json({ message: "Indha Username alladhu Email yerkanave register aayirukku!" });
    }

    const userCount = await User.countDocuments();
    const role = userCount === 0 ? "owner" : "guest";
    const hashedPassword = await bcrypt.hash(password, 12);

    const newUser = await User.create({
      username,
      email: email.toLowerCase(),
      phone: phone || "",
      password: hashedPassword,
      role,
    });

    await SecurityLog.create({
      username: newUser.username,
      role: newUser.role,
      action: "REGISTER_SUCCESS",
      details: `New ${role.toUpperCase()} account registered`,
      ipAddress: req.ip,
    });

    const token = jwt.sign(
      { id: newUser._id, role: newUser.role },
      process.env.JWT_SECRET || "nova_mark3_secret",
      { expiresIn: "7d" }
    );

    const safeUser = newUser.toObject();
    delete safeUser.password;
    delete safeUser.customSecurityPinHash;
    res.status(201).json({ token, user: safeUser });
  } catch (err) {
    res.status(500).json({ message: "Registration-la error vandhirukku paas!" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { username, password, twoFactorCode, biometricVerified } = req.body;
    if (!username || !password) {
      return res
        .status(400)
        .json({ message: "Username/Email matrum Password podunga paas!" });
    }

    const user = await User.findOne({
      $or: [{ username }, { email: username.toLowerCase() }],
    });

    if (!user) {
      return res
        .status(401)
        .json({ message: "Account illa! Username alladhu Email-ai check pannunga." });
    }

    if (user.isBanned) {
      return res
        .status(403)
        .json({ message: "Unga account Admin-aala block seiyappattulladhu!" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res
        .status(401)
        .json({ message: "Password thappaa irukku! Intruder Alert record aayiduchu." });
    }

    if (user.twoFactorEnabled && user.twoFactorMethod !== "none") {
      if (user.twoFactorMethod === "email_otp") {
        if (!twoFactorCode) {
          const otp = Math.floor(100000 + Math.random() * 900000).toString();
          user.pendingEmailOtp = otp;
          user.pendingEmailOtpExpires = new Date(Date.now() + 5 * 60 * 1000);
          await user.save();

          await sendSecurityEmail({
            to: user.email,
            subject: `N.O.V.A. Security OTP: ${otp}`,
            html: `<div style="font-family:sans-serif;background:#030b14;color:#e2f8fc;padding:20px;border-radius:10px;">
              <h2 style="color:#22d3ee;">N.O.V.A. SECURITY VERIFICATION</h2>
              <p>Hello <b>${user.username}</b>, your 6-digit login OTP is:</p>
              <h1 style="letter-spacing:6px;color:#22d3ee;">${otp}</h1>
              <p style="font-size:12px;color:#94a3b8;">Valid for 5 minutes.</p>
            </div>`,
          });

          return res.json({
            requires2FA: true,
            method: "email_otp",
            message: `6-Digit OTP unga Gmail (${user.email})-ku anuppappattulladhu!`,
          });
        }

        if (
          user.pendingEmailOtp !== twoFactorCode ||
          !user.pendingEmailOtpExpires ||
          user.pendingEmailOtpExpires < new Date()
        ) {
          return res
            .status(401)
            .json({ message: "Email OTP thappaanadhu alladhu neram mudinjiduchu!" });
        }

        user.pendingEmailOtp = "";
        await user.save();
      }

      if (user.twoFactorMethod === "custom_pin") {
        if (!twoFactorCode) {
          return res.json({
            requires2FA: true,
            method: "custom_pin",
            message: "Neenga set seidha 6-Digit Security PIN-ai podunga.",
          });
        }
        const pinOk = await bcrypt.compare(
          twoFactorCode,
          user.customSecurityPinHash || ""
        );
        if (!pinOk) {
          return res
            .status(401)
            .json({ message: "6-Digit Security PIN thappaa irukku!" });
        }
      }

      if (user.twoFactorMethod === "biometric") {
        if (!biometricVerified) {
          return res.json({
            requires2FA: true,
            method: "biometric",
            credentialId: user.biometricCredentialId,
            message: "Unga phone Fingerprint / Biometric moolam verify pannunga.",
          });
        }
      }
    }

    await SecurityLog.create({
      username: user.username,
      role: user.role,
      action: "LOGIN_SUCCESS",
      details: `Authenticated via ${
        user.twoFactorEnabled ? user.twoFactorMethod : "password"
      }`,
      ipAddress: req.ip,
    });

    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET || "nova_mark3_secret",
      { expiresIn: "7d" }
    );

    const safeUser = user.toObject();
    delete safeUser.password;
    delete safeUser.customSecurityPinHash;
    res.json({ token, user: safeUser });
  } catch (err) {
    res.status(500).json({ message: "Login server error vandhirukku paas!" });
  }
});

router.put("/configure-2fa", verifyAuth, async (req, res) => {
  try {
    const { method, customPin, biometricCredentialId } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    if (method === "none") {
      user.twoFactorEnabled = false;
      user.twoFactorMethod = "none";
    } else if (method === "email_otp") {
      user.twoFactorEnabled = true;
      user.twoFactorMethod = "email_otp";
    } else if (method === "custom_pin") {
      if (!customPin || customPin.length !== 6) {
        return res
          .status(400)
          .json({ message: "Sariyaa 6 number konda PIN kudunga paas!" });
      }
      user.twoFactorEnabled = true;
      user.twoFactorMethod = "custom_pin";
      user.customSecurityPinHash = await bcrypt.hash(customPin, 10);
    } else if (method === "biometric") {
      user.twoFactorEnabled = true;
      user.twoFactorMethod = "biometric";
      user.biometricCredentialId =
        biometricCredentialId || "device_biometric_active";
    }

    await user.save();
    const safeUser = user.toObject();
    delete safeUser.password;
    delete safeUser.customSecurityPinHash;
    res.json({ message: "Security 2FA mode updated successfully.", user: safeUser });
  } catch (err) {
    res
      .status(500)
      .json({ message: "2FA set pannuvadhil error vandhirukku paas!" });
  }
});

router.post("/intruder-alert", async (req, res) => {
  try {
    const { username, intruderPhoto, details } = req.body;

    const logEntry = await SecurityLog.create({
      username: username || "Unknown",
      role: "intruder",
      action: "INTRUDER_ALERT",
      details: details || "Unauthorized access attempt blocked",
      intruderPhoto: intruderPhoto || "",
      ipAddress: req.ip,
    });

    const io = req.app.get("io");
    if (io) {
      io.emit("nova_intruder_alert", {
        username: username || "Unknown",
        details: logEntry.details,
        timestamp: logEntry.timestamp,
      });
    }

    const owner = await User.findOne({ role: "owner" });
    if (owner?.email) {
      const attachments = [];
      if (intruderPhoto && intruderPhoto.startsWith("data:image")) {
        attachments.push({
          filename: "intruder_snapshot.jpg",
          content: intruderPhoto.split("base64,")[1],
          encoding: "base64",
        });
      }

      await sendSecurityEmail({
        to: owner.email,
        subject: `N.O.V.A. INTRUDER ALERT: Unauthorized Access Blocked`,
        html: `<div style="font-family:sans-serif;background:#1a050b;color:#ffe4e6;padding:20px;border:2px solid #f43f5e;border-radius:10px;">
          <h2 style="color:#f43f5e;">INTRUDER ALERT DETECTED</h2>
          <p><b>Target Username:</b> ${username || "Unknown"}</p>
          <p><b>Details:</b> ${logEntry.details}</p>
          <p><b>IP Address:</b> ${req.ip}</p>
          <p><b>Time:</b> ${new Date().toLocaleString()}</p>
        </div>`,
        attachments,
      });
    }

    res.json({ logged: true });
  } catch (err) {
    res.status(500).json({ message: "Intruder log failed" });
  }
});

router.put("/update-profile", verifyAuth, async (req, res) => {
  try {
    const { username, email, phone, profilePhoto, newPassword, voiceSettings } =
      req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    if (username) user.username = username;
    if (email) user.email = email.toLowerCase();
    if (phone !== undefined) user.phone = phone;
    if (profilePhoto !== undefined) user.profilePhoto = profilePhoto;
    if (voiceSettings) user.voiceSettings = voiceSettings;
    if (newPassword && newPassword.trim().length >= 4) {
      user.password = await bcrypt.hash(newPassword, 12);
    }

    await user.save();
    const safeUser = user.toObject();
    delete safeUser.password;
    delete safeUser.customSecurityPinHash;
    res.json({ user: safeUser });
  } catch (err) {
    res.status(500).json({ message: "Profile update failed" });
  }
});

module.exports = router;