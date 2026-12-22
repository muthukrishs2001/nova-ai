const mongoose = require("mongoose");

const securityLogSchema = new mongoose.Schema({
  username: { type: String, default: "Unknown" },
  role: { type: String, default: "guest" },
  action: { 
    type: String, 
    enum: ["LOGIN_SUCCESS", "LOGOUT", "ACCESS_DENIED", "INTRUDER_CAPTURED", "COMMAND_EXECUTED"],
    required: true 
  },
  details: { type: String, default: "" },
  deviceInfo: { type: String, default: "" },
  ipAddress: { type: String, default: "" },
  intruderPhoto: { type: String, default: "" }, // தப்பான பாஸ்வேர்ட் போட்டா கேமரா எடுத்த போட்டோ
  timestamp: { type: Date, default: Date.now }
});

module.exports = mongoose.model("SecurityLog", securityLogSchema);

