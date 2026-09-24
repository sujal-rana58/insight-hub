import express from "express";
import cors from "cors";
import env from "./config/env.js";
import { connectPostgres, connectMongo, disconnectDatabases } from "./config/db.js";
import { errorMiddleware } from "./middleware/errorMiddleware.js";
import { globalLimiter } from "./middleware/rateLimiter.js";

import authRoutes from "./routes/authRoutes.js";
import notesRoutes from "./routes/notesRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";
import {
  demonstrateClosures,
  demonstrateHoisting,
  demonstrateEventLoop,
  demonstratePromisesVsCallbacks,
} from "./utils/jsFundamentals.js";

const app = express();

app.use(cors({ origin: process.env.VITE_API_URL || "http://localhost:5173", credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(globalLimiter);

app.get("/api/health", (_req, res) => {
  res.json({ success: true, message: "InsightHub API is running", timestamp: new Date().toISOString() });
});

app.get("/api/js-fundamentals", async (_req, res, next) => {
  try {
    const eventLoopResult = await demonstrateEventLoop();
    const promisesResult = await demonstratePromisesVsCallbacks();

    res.json({
      success: true,
      data: {
        closures: demonstrateClosures(),
        hoisting: demonstrateHoisting(),
        eventLoop: eventLoopResult,
        promisesVsCallbacks: promisesResult,
      },
    });
  } catch (err) {
    next(err);
  }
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

export default app;
