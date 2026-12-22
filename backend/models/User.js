const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, default: "" },
    password: { type: String, required: true },
    role: { type: String, enum: ["owner", "guest"], default: "guest" },
    profilePhoto: { type: String, default: "" },
    isBanned: { type: Boolean, default: false },
    deviceLinkMode: { type: Boolean, default: false },

    // Triple Zero-Friction 2FA Options
    twoFactorMethod: {
      type: String,
      enum: ["none", "email_otp", "custom_pin", "biometric"],
      default: "none",
    },
    twoFactorEnabled: { type: Boolean, default: false },
    customSecurityPinHash: { type: String, default: "" },
    biometricCredentialId: { type: String, default: "" },
    pendingEmailOtp: { type: String, default: "" },
    pendingEmailOtpExpires: { type: Date },

    permissions: {
      allowCalls: { type: Boolean, default: true },
      allowWhatsApp: { type: Boolean, default: true },
      allowScreenLock: { type: Boolean, default: true },
      allowLaptopSync: { type: Boolean, default: true },
    },
    voiceSettings: {
      pitch: { type: Number, default: 1.0 },
      rate: { type: Number, default: 1.0 },
      language: { type: String, default: "auto" },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);

