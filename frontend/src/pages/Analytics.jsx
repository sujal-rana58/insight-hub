import { useCallback } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { useAsync } from "../hooks/useAsync";
import { useAuth } from "../hooks/useAuth";
import { api } from "../api/client";
import LoadingSkeleton from "../components/LoadingSkeleton";
import ErrorBanner from "../components/ErrorBanner";

const sentimentColors = { positive: "#10b981", neutral: "#6b7280", negative: "#ef4444" };
const priorityColors = { HIGH: "#ef4444", MEDIUM: "#f59e0b", LOW: "#10b981" };

export default function Analytics() {
  const { user } = useAuth();

  const {
    data: usageData,
    loading: usageLoading,
    error: usageError,
    execute: refetchUsage,
  } = useAsync(() => api.get("/analytics/usage"), { immediate: true });

  const {
    data: tagData,
    loading: tagLoading,
    error: tagError,
    execute: refetchTags,
  } = useAsync(() => api.get("/analytics/tags"), { immediate: true });

  const refetch = useCallback(() => {
    refetchUsage();
    refetchTags();
  }, [refetchUsage, refetchTags]);

  const currentUser = usageData?.data?.find((u) => u.userId === user?.id);
  const allUsers = usageData?.data || [];
  const totalTokens = usageData?.data?.reduce((sum, u) => sum + u.totalTokens, 0) || 0;
  const totalCost = usageData?.data?.reduce((sum, u) => sum + u.totalCost, 0) || 0;

  const tagChartData = tagData?.data?.tagDistribution?.slice(0, 8).map((t) => ({
    name: `#${t.tag}`,
    count: t.count,
  }));

  const sentimentChartData = tagData?.data?.sentimentBreakdown?.map((s) => ({
    name: s.sentiment,
    value: s.count,
    color: sentimentColors[s.sentiment],
  }));

  const dailyCostData = currentUser?.recentLogs
    ? Object.values(
        currentUser.recentLogs.reduce((acc, log) => {
          const day = new Date(log.createdAt).toISOString().split("T")[0];
          if (!acc[day]) acc[day] = { day, tokens: 0, cost: 0 };
          acc[day].tokens += log.tokensUsed;
          acc[day].cost += log.costEst;
          return acc;
        }, {})
      ).slice(-7)
    : [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Analytics & Database Queries</h1>
          <p className="mt-2 text-gray-400">
            Relational PostgreSQL JOINs (Prisma / SQL) & Mongo Aggregation Pipelines
          </p>
        </div>
        <button onClick={refetch} className="btn-secondary text-sm">
          Refresh Analytics
        </button>
      </div>

      {usageError && <div className="mb-6"><ErrorBanner error={usageError} /></div>}
      {tagError && <div className="mb-6"><ErrorBanner error={tagError} /></div>}

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { label: "Total AI Tokens", value: totalTokens.toLocaleString(), source: "PostgreSQL SQL SUM()" },
          { label: "Total Estimated Cost", value: `$${totalCost.toFixed(4)}`, source: "PostgreSQL SQL SUM()" },
          { label: "Your Tokens", value: (currentUser?.totalTokens ?? 0).toLocaleString(), source: "SQL JOIN (User-UsageLog)" },
        ].map((stat) => (
          <div key={stat.label} className="card">
            <p className="text-sm text-gray-400">{stat.label}</p>
            <p className="mt-2 text-3xl font-bold text-white">{stat.value}</p>
            <p className="mt-1 text-xs text-brand-400 font-mono">{stat.source}</p>
          </div>
        ))}
      </div>

      {/* SQL JOIN Showcase Box */}
      <div className="card mb-8">
        <h2 className="text-md font-semibold text-white">SQL JOIN Execution Query</h2>
        <p className="mt-1 text-xs text-gray-400">
          Relational Schema: User (PK: id) 1:N UsageLog (FK: userId)
        </p>
        <div className="mt-3 overflow-hidden rounded-lg bg-gray-950 p-3 border border-gray-800 font-mono text-xs text-brand-300">
          SELECT u.id, u.email, u.role, SUM(l.tokensUsed) AS totalTokens, SUM(l.costEst) AS totalCost<br/>
          FROM "User" u<br/>
          LEFT JOIN "UsageLog" l ON u.id = l.userId<br/>
          GROUP BY u.id, u.email, u.role;
        </div>
      </div>

      <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-1 text-lg font-semibold text-white">Tag Distribution</h2>
          <p className="mb-4 text-xs font-mono text-brand-400">MongoDB $match &rarr; $unwind &rarr; $group Pipeline</p>
          {tagLoading ? (
            <LoadingSkeleton rows={3} />
          ) : tagChartData?.length ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={tagChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis dataKey="name" stroke="#9ca3af" />
                <YAxis stroke="#9ca3af" allowDecimals={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#1f2937", border: "1px solid #374151", borderRadius: "8px" }}
                  labelStyle={{ color: "#e5e7eb" }}
                />
                <Bar dataKey="count" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="py-8 text-center text-gray-500">No tag data available</p>
          )}
        </section>

        <section className="card">
          <h2 className="mb-1 text-lg font-semibold text-white">Sentiment & Priority</h2>
          <p className="mb-4 text-xs font-mono text-brand-400">MongoDB $group Aggregation</p>
          {tagLoading ? (
            <LoadingSkeleton rows={3} />
          ) : sentimentChartData?.length ? (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={sentimentChartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  label
                >
                  {sentimentChartData.map((entry, i) => (
                    <Cell key={`cell-${i}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: "#1f2937", border: "1px solid #374151", borderRadius: "8px" }}
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p className="py-8 text-center text-gray-500">No sentiment data available</p>
          )}
        </section>
      </div>

      <div className="card mb-8 overflow-hidden p-0">
        <div className="border-b border-gray-800 p-6">
          <h2 className="text-lg font-semibold text-white">User Usage Audit Trail</h2>
          <p className="mt-1 text-xs font-mono text-brand-400">Prisma SQL JOIN: prisma.user.findMany(&#123; include: &#123; logs: true &#125; &#125;)</p>
        </div>
        {usageLoading ? (
          <div className="p-6"><LoadingSkeleton rows={3} /></div>
        ) : (
          <table className="w-full text-left">
            <thead className="border-b border-gray-800 bg-gray-900/50">
              <tr>
                <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-gray-400">Email</th>
                <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-gray-400">Role</th>
                <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-gray-400">Requests</th>
                <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-gray-400">Tokens</th>
                <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-gray-400">Est. Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {(allUsers.length ? allUsers : (currentUser ? [currentUser] : [])).map((u) => (
                <tr key={u.userId} className="hover:bg-gray-800/50">
                  <td className="px-6 py-4 font-medium text-gray-200">
                    {u.email}
                    {u.userId === user?.id && (
                      <span className="ml-2 badge bg-brand-500/20 text-brand-300">you</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <span className={`badge ${u.role === "ADMIN" ? "bg-purple-500/20 text-purple-300" : "bg-blue-500/20 text-blue-300"}`}>
                      {u.role}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-gray-300">{u.totalRequests}</td>
                  <td className="px-6 py-4 text-gray-300">{u.totalTokens.toLocaleString()}</td>
                  <td className="px-6 py-4 text-gray-300">${u.totalCost.toFixed(4)}</td>
                </tr>
              ))}
              {allUsers.length === 0 && !currentUser && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                    No usage data available
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      <section className="card">
        <h2 className="mb-4 text-lg font-semibold text-white">Your Recent Usage Breakdown</h2>
        {dailyCostData.length ? (
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={dailyCostData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="day" stroke="#9ca3af" />
              <YAxis stroke="#9ca3af" allowDecimals={false} />
              <Tooltip
                contentStyle={{ backgroundColor: "#1f2937", border: "1px solid #374151", borderRadius: "8px" }}
              />
              <Legend />
              <Bar dataKey="tokens" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <p className="py-8 text-center text-gray-500">
            No usage yet. Generate content with AI in the Editor to see your tokens add up.
          </p>
        )}
      </section>
    </div>
  );
}