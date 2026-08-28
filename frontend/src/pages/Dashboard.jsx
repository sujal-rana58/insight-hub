import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useAsync } from "../hooks/useAsync";
import { api } from "../api/client";
import LoadingSkeleton from "../components/LoadingSkeleton";
import ErrorBanner from "../components/ErrorBanner";

export default function Dashboard() {
  const { user } = useAuth();

  const {
    data: notesData,
    loading: notesLoading,
    error: notesError,
  } = useAsync(() => api.get("/notes?limit=5"), { immediate: true });

  const {
    data: tagData,
    loading: tagLoading,
    error: tagError,
  } = useAsync(() => api.get("/analytics/tags"), { immediate: true });

  const statCards = [
    { label: "Total Notes", value: tagData?.data?.totalNotes ?? "—", icon: "📝" },
    { label: "Tags Used", value: tagData?.data?.tagDistribution?.length ?? "—", icon: "🏷️" },
    { label: "High Priority", value: tagData?.data?.priorityBreakdown?.find((p) => p.priority === "HIGH")?.count ?? "—", icon: "🔥" },
    { label: "Positive Sentiment", value: tagData?.data?.sentimentBreakdown?.find((s) => s.sentiment === "positive")?.count ?? "—", icon: "😊" },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white">Dashboard</h1>
        <p className="mt-2 text-gray-400">
          Welcome back, <span className="text-gray-200">{user?.email}</span>
        </p>
      </div>

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => (
          <div key={card.label} className="card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-400">{card.label}</p>
                <p className="mt-2 text-3xl font-bold text-white">{card.value}</p>
              </div>
              <span className="text-3xl">{card.icon}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Recent Notes</h2>
            <Link to="/notes" className="text-sm text-brand-400 hover:text-brand-300">
              View all
            </Link>
          </div>
          {notesError && <ErrorBanner error={notesError} />}
          {notesLoading ? (
            <LoadingSkeleton rows={3} />
          ) : (
            <ul className="divide-y divide-gray-800">
              {notesData?.data?.notes?.slice(0, 5).map((note) => (
                <li key={note._id} className="py-3">
                  <div className="flex items-center justify-between">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-gray-200">{note.title}</p>
                      <p className="mt-0.5 line-clamp-1 text-sm text-gray-500">{note.content}</p>
                    </div>
                    <span
                      className={`badge ml-3 shrink-0 ${
                        note.aiStructuredOutput?.priority === "HIGH"
                          ? "bg-red-500/20 text-red-300"
                          : note.aiStructuredOutput?.priority === "MEDIUM"
                          ? "bg-yellow-500/20 text-yellow-300"
                          : "bg-green-500/20 text-green-300"
                      }`}
                    >
                      {note.aiStructuredOutput?.priority || "MEDIUM"}
                    </span>
                  </div>
                </li>
              ))}
              {notesData?.data?.notes?.length === 0 && (
                <li className="py-6 text-center text-gray-500">
                  No notes yet.{" "}
                  <Link to="/editor" className="text-brand-400 hover:underline">
                    Create your first note
                  </Link>
                </li>
              )}
            </ul>
          )}
        </section>

        <section className="card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Top Tags</h2>
            <Link to="/analytics" className="text-sm text-brand-400 hover:text-brand-300">
              Analytics
            </Link>
          </div>
          {tagError && <ErrorBanner error={tagError} />}
          {tagLoading ? (
            <LoadingSkeleton rows={3} />
          ) : (
            <div className="flex flex-wrap gap-2">
              {tagData?.data?.tagDistribution?.length ? (
                tagData.data.tagDistribution.map((t) => (
                  <span key={t.tag} className="badge bg-brand-500/20 px-3 py-1 text-sm text-brand-300">
                    #{t.tag} <span className="ml-1 text-brand-500">{t.count}</span>
                  </span>
                ))
              ) : (
                <p className="text-sm text-gray-500">No tags yet. Add some to your notes.</p>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}