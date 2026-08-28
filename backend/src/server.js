require("dotenv").config();

const express = require("express");
const cors = require("cors");
const env = require("./config/env");
const { connectPostgres, connectMongo, disconnectDatabases } = require("./config/db");
const { errorMiddleware } = require("./middleware/errorMiddleware");
const { globalLimiter } = require("./middleware/rateLimiter");

const authRoutes = require("./routes/authRoutes");
const notesRoutes = require("./routes/notesRoutes");
const aiRoutes = require("./routes/aiRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");

const app = express();

app.use(cors({ origin: process.env.VITE_API_URL || "http://localhost:5173", credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(globalLimiter);

app.get("/api/health", (_req, res) => {
  res.json({ success: true, message: "InsightHub API is running", timestamp: new Date().toISOString() });
});

app.use("/api/auth", authRoutes);
app.use("/api/notes", notesRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/analytics", analyticsRoutes);

app.use((_req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

app.use(errorMiddleware);

async function start() {
  try {
    await Promise.all([connectPostgres(), connectMongo()]);
    console.log("[Config] Environment:", env.NODE_ENV);

    app.listen(env.PORT, () => {
      console.log(`[Server] Running on http://localhost:${env.PORT}`);
    });
  } catch (err) {
    console.error("[Server] Failed to start:", err);
    process.exit(1);
  }
}

process.on("SIGTERM", async () => {
  console.log("[Server] SIGTERM received, shutting down...");
  await disconnectDatabases();
  process.exit(0);
});

process.on("SIGINT", async () => {
  console.log("[Server] SIGINT received, shutting down...");
  await disconnectDatabases();
  process.exit(0);
});

start();

module.exports = app;
