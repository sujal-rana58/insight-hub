const bcrypt = require("bcryptjs");

async function seed() {
  const { PrismaClient } = require("@prisma/client");
  const prisma = new PrismaClient();

  try {
    const adminPassword = await bcrypt.hash("admin123456", 12);
    const userPassword = await bcrypt.hash("user123456", 12);

    const admin = await prisma.user.upsert({
      where: { email: "admin@insighthub.dev" },
      update: {},
      create: {
        email: "admin@insighthub.dev",
        password: adminPassword,
        role: "ADMIN",
      },
    });

    const user = await prisma.user.upsert({
      where: { email: "user@insighthub.dev" },
      update: {},
      create: {
        email: "user@insighthub.dev",
        password: userPassword,
        role: "USER",
      },
    });

    const seedLogs = [
      { userId: admin.id, endpoint: "/api/ai/analyze", tokensUsed: 342, costEst: 0.000684 },
      { userId: admin.id, endpoint: "/api/ai/stream", tokensUsed: 891, costEst: 0.001782 },
      { userId: user.id, endpoint: "/api/ai/analyze", tokensUsed: 215, costEst: 0.00043 },
      { userId: user.id, endpoint: "/api/ai/analyze", tokensUsed: 510, costEst: 0.00102 },
    ];

    for (const log of seedLogs) {
      await prisma.usageLog.create({ data: log });
    }

    console.log("[Seed] Created users and usage logs");
    console.log("[Seed] Admin: admin@insighthub.dev / admin123456");
    console.log("[Seed] User: user@insighthub.dev / user123456");
  } catch (err) {
    console.error("[Seed] Error:", err);
  } finally {
    await prisma.$disconnect();
  }
}

seed();
