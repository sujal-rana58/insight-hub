const { PrismaClient } = require("@prisma/client");
const mongoose = require("mongoose");
const env = require("./env");

let prisma;

async function connectPostgres() {
  prisma = new PrismaClient({
    log: env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });
  await prisma.$connect();
  console.log("[PostgreSQL] Connected via Prisma");
  return prisma;
}

async function connectMongo() {
  await mongoose.connect(env.MONGO_URI);
  console.log("[MongoDB] Connected via Mongoose");
  return mongoose;
}

function getPrisma() {
  if (!prisma) throw new Error("Prisma client not initialized. Call connectPostgres first.");
  return prisma;
}

async function disconnectDatabases() {
  if (prisma) {
    await prisma.$disconnect();
    console.log("[PostgreSQL] Disconnected");
  }
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log("[MongoDB] Disconnected");
  }
}

module.exports = {
  connectPostgres,
  connectMongo,
  getPrisma,
  disconnectDatabases,
};
