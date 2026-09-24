import { PrismaClient } from "@prisma/client";
import mongoose from "mongoose";
import env from "./env.js";

let prisma = null;

export async function connectPostgres() {
  if (!prisma) {
    prisma = new PrismaClient({
      log: env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
    });
  }
  await prisma.$connect();
  console.log("[PostgreSQL] Connected via Prisma singleton");
  return prisma;
}

export async function connectMongo() {
  const options = {
    autoIndex: true,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
  };
  await mongoose.connect(env.MONGO_URI, options);
  console.log("[MongoDB] Connected via Mongoose");
  return mongoose;
}

export function getPrisma() {
  if (!prisma) {
    prisma = new PrismaClient({
      log: env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
    });
  }
  return prisma;
}

export async function disconnectDatabases() {
  if (prisma) {
    await prisma.$disconnect();
    console.log("[PostgreSQL] Disconnected");
  }
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log("[MongoDB] Disconnected");
  }
}

export { prisma };
