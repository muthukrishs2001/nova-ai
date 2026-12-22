const jwt = require("jsonwebtoken");
const User = require("../models/User");
const SecurityLog = require("../models/SecurityLog");

const verifyToken = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) {
      return res.status(401).json({ message: "Access Denied: No Security Token" });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select("-passwordHash");

    if (!user || user.isBanned) {
      return res.status(403).json({ message: "Access Denied: Account Suspended or Invalid" });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ message: "Access Denied: Invalid or Expired Token" });
  }
};

// Owner-க்கு மட்டும் அனுமதி (Hardware Control & Admin Logs)
const requireOwner = async (req, res, next) => {
  if (req.user.role !== "owner") {
    await SecurityLog.create({
      username: req.user.username,
      role: req.user.role,
      action: "ACCESS_DENIED",
      details: `Unauthorized attempt to access Owner route: ${req.originalUrl}`,
      ipAddress: req.ip,
    });
    return res.status(403).json({
      triggerAlarm: true,
      message: "ACCESS DENIED: Owner Biometric/2FA Clearance Required!",
    });
  }
  next();
};

module.exports = { verifyToken, requireOwner };

