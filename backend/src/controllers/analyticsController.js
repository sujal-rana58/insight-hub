const { getPrisma } = require("../config/db");
const Note = require("../models/Note");
const { AppError } = require("../middleware/errorMiddleware");

async function getUserUsageSummary(req, res, next) {
  try {
    const prisma = getPrisma();

    const usersWithLogs = await prisma.user.findMany({
      include: {
        logs: {
          orderBy: { createdAt: "desc" },
          take: 100,
        },
      },
      select: {
        id: true,
        email: true,
        role: true,
        createdAt: true,
        logs: true,
      },
    });

    const summary = usersWithLogs.map((user) => {
      const totalTokens = user.logs.reduce((sum, log) => sum + log.tokensUsed, 0);
      const totalCost = user.logs.reduce((sum, log) => sum + log.costEst, 0);
      const endpointCounts = user.logs.reduce((acc, log) => {
        acc[log.endpoint] = (acc[log.endpoint] || 0) + 1;
        return acc;
      }, {});

      return {
        userId: user.id,
        email: user.email,
        role: user.role,
        totalTokens,
        totalCost: Number(totalCost.toFixed(6)),
        totalRequests: user.logs.length,
        endpointBreakdown: endpointCounts,
        recentLogs: user.logs.slice(0, 10),
      };
    });

    res.status(200).json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
}

async function getUserCostBreakdown(req, res, next) {
  try {
    const prisma = getPrisma();
    const { userId } = req.params;

    const targetId = userId || req.user.id;
    if (targetId !== req.user.id && req.user.role !== "ADMIN") {
      throw new AppError("Insufficient permissions", 403);
    }

    const logs = await prisma.usageLog.findMany({
      where: { userId: targetId },
      orderBy: { createdAt: "desc" },
      take: 500,
    });

    const dailyBreakdown = logs.reduce((acc, log) => {
      const day = log.createdAt.toISOString().split("T")[0];
      if (!acc[day]) acc[day] = { tokens: 0, cost: 0, requests: 0 };
      acc[day].tokens += log.tokensUsed;
      acc[day].cost += log.costEst;
      acc[day].requests += 1;
      return acc;
    }, {});

    const totalTokens = logs.reduce((s, l) => s + l.tokensUsed, 0);
    const totalCost = logs.reduce((s, l) => s + l.costEst, 0);

    res.status(200).json({
      success: true,
      data: {
        totalTokens,
        totalCost: Number(totalCost.toFixed(6)),
        totalRequests: logs.length,
        dailyBreakdown: Object.entries(dailyBreakdown).map(([date, d]) => ({
          date,
          tokens: d.tokens,
          cost: Number(d.cost.toFixed(6)),
          requests: d.requests,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getTagAnalytics(req, res, next) {
  try {
    const tagStats = await Note.aggregate([
      { $match: { userId: req.user.id } },
      { $unwind: "$tags" },
      { $group: { _id: "$tags", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    const sentimentStats = await Note.aggregate([
      { $match: { userId: req.user.id } },
      { $group: { _id: "$aiStructuredOutput.sentiment", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    const priorityStats = await Note.aggregate([
      { $match: { userId: req.user.id } },
      { $group: { _id: "$aiStructuredOutput.priority", count: { $sum: 1 } } },
    ]);

    const notesByMonth = await Note.aggregate([
      { $match: { userId: req.user.id } },
      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { "_id.year": -1, "_id.month": -1 } },
      { $limit: 12 },
    ]);

    const totalNotes = await Note.countDocuments({ userId: req.user.id });

    res.status(200).json({
      success: true,
      data: {
        totalNotes,
        tagDistribution: tagStats.map((t) => ({ tag: t._id, count: t.count })),
        sentimentBreakdown: sentimentStats.map((s) => ({ sentiment: s._id, count: s.count })),
        priorityBreakdown: priorityStats.map((p) => ({ priority: p._id, count: p.count })),
        notesByMonth: notesByMonth.map((n) => ({
          year: n._id.year,
          month: n._id.month,
          count: n.count,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getUserUsageSummary, getUserCostBreakdown, getTagAnalytics };
