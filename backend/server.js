require("dotenv").config();
const express = require("express");
const http = require("http");
const mongoose = require("mongoose");
const cors = require("cors");
const { Server } = require("socket.io");

const authRoutes = require("./routes/authRoutes");
const aiRoutes = require("./routes/aiRoutes");
const controlRoutes = require("./routes/controlRoutes");

const app = express();
const server = http.createServer(app);

const allowedOrigins = process.env.FRONTEND_URL
  ? [
      process.env.FRONTEND_URL,
      "http://localhost:5173",
      "https://muthukrishs2001.github.io",
    ]
  : "*";

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);
app.use(express.json({ limit: "15mb" }));

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "DELETE"],
  },
});

app.set("io", io);

io.on("connection", (socket) => {
  console.log("N.O.V.A. Node Connected:", socket.id);

  socket.on("nova_device_command", (encryptedPayload) => {
    io.emit("nova_execute_device", encryptedPayload);
  });

  socket.on("disconnect", () => {
    console.log("N.O.V.A. Node Disconnected:", socket.id);
  });
});

// Root Endpoint (Fixes UptimeRobot 404 on base URL)
app.get("/", (req, res) => {
  res.status(200).json({
    status: "N.O.V.A. CORE ONLINE",
    message: "N.O.V.A. Backend Server is running smoothly",
    timestamp: new Date().toISOString(),
  });
});

// Health Check Endpoint (Used for Render uptime monitoring)
app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "N.O.V.A. CORE ONLINE",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/control", controlRoutes);

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/nova_mark3";

mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log("MongoDB Connected Successfully");
    server.listen(PORT, () => {
      console.log(`N.O.V.A. Core Server running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error("MongoDB Connection Error:", err.message);
  });