const express = require("express");
const User = require("../models/User");
const SecurityLog = require("../models/SecurityLog");
const { verifyToken, requireOwner } = require("../middleware/authMiddleware");

const router = express.Router();

// Dual-Mode Switch (Device Link ON / OFF) & App Permissions Update
router.put("/settings", verifyToken, requireOwner, async (req, res) => {
  try {
    const { deviceLinkMode, permissions } = req.body;
    const owner = await User.findById(req.user._id);

    if (typeof deviceLinkMode === "boolean") owner.deviceLinkMode = deviceLinkMode;
    if (permissions) owner.permissions = { ...owner.permissions, ...permissions };

    await owner.save();
    res.json({ message: "System Settings Updated", deviceLinkMode: owner.deviceLinkMode, permissions: owner.permissions });
  } catch (err) {
    res.status(500).json({ message: "Settings Update Failed" });
  }
});

// Owner Admin Dashboard: அனைத்து Guest Users மற்றும் Security Logs பார்வையிட
router.get("/admin-overview", verifyToken, requireOwner, async (req, res) => {
  try {
    const users = await User.find().select("-passwordHash").sort({ createdAt: -1 });
    const logs = await SecurityLog.find().sort({ timestamp: -1 }).limit(30);
    res.json({ users, logs });
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch admin data" });
  }
});

// Guest யூசரை Ban / Unban செய்ய
router.put("/toggle-ban/:userId", verifyToken, requireOwner, async (req, res) => {
  try {
    const target = await User.findById(req.params.userId);
    if (!target || target.role === "owner") return res.status(400).json({ message: "Cannot ban Owner" });

    target.isBanned = !target.isBanned;
    await target.save();
    res.json({ message: `User ${target.isBanned ? "Banned" : "Unbanned"}`, isBanned: target.isBanned });
  } catch (err) {
    res.status(500).json({ message: "Action failed" });
  }
});

module.exports = router;

