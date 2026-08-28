import { useState, useCallback, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAsync } from "../hooks/useAsync";
import { api } from "../api/client";
import LoadingSkeleton from "../components/LoadingSkeleton";
import ErrorBanner from "../components/ErrorBanner";

const priorityStyles = {
  HIGH: "bg-red-500/20 text-red-300",
  MEDIUM: "bg-yellow-500/20 text-yellow-300",
  LOW: "bg-green-500/20 text-green-300",
};

const sentimentStyles = {
  positive: "bg-green-500/20 text-green-300",
  neutral: "bg-gray-500/20 text-gray-300",
  negative: "bg-red-500/20 text-red-300",
};

export default function NotesWorkspace() {
  const [search, setSearch] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [page, setPage] = useState(1);
  const navigate = useNavigate();

  const fetchNotes = useCallback(
    async () => {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", "10");
      if (search) params.set("search", search);
      if (tagFilter) params.set("tag", tagFilter);
      const res = await api.get(`/notes?${params.toString()}`);
      return res.data;
    },
    [page, search, tagFilter]
  );

  const { data, loading, error, execute, setData } = useAsync(fetchNotes);

  useEffect(() => {
    setPage(1);
  }, [search, tagFilter]);

  useEffect(() => {
    execute();
  }, [execute, fetchNotes]);

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this note?")) return;
    try {
      await api.delete(`/notes/${id}`);
      setData((prev) => ({
        ...prev,
        data: {
          ...prev.data,
          notes: prev.data.notes.filter((n) => n._id !== id),
          pagination: {
            ...prev.data.pagination,
            total: prev.data.pagination.total - 1,
          },
        },
      }));
      execute();
    } catch (err) {
      alert(err.message);
    }
  };

  const pagination = data?.data?.pagination;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">Notes Workspace</h1>
          <p className="mt-2 text-gray-400">Browse, search, and manage your stored notes</p>
        </div>
        <Link to="/editor" className="btn-primary">
          + New Note
        </Link>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search notes..."
          className="input"
        />
        <input
          type="text"
          value={tagFilter}
          onChange={(e) => setTagFilter(e.target.value)}
          placeholder="Filter by tag..."
          className="input"
        />
      </div>

      {error && <div className="mb-6"><ErrorBanner error={error} /></div>}

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <>
          <div className="card overflow-hidden p-0">
            <table className="w-full text-left">
              <thead className="border-b border-gray-800 bg-gray-900/50">
                <tr>
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-gray-400">Title</th>
                  <th className="hidden px-6 py-3 text-xs font-medium uppercase tracking-wider text-gray-400 md:table-cell">Tags</th>
                  <th className="hidden px-6 py-3 text-xs font-medium uppercase tracking-wider text-gray-400 lg:table-cell">Sentiment</th>
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-gray-400">Priority</th>
                  <th className="px-6 py-3 text-xs font-medium uppercase tracking-wider text-gray-400">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {data?.data?.notes?.map((note) => (
                  <tr key={note._id} className="transition-colors hover:bg-gray-800/50">
                    <td className="px-6 py-4">
                      <button
                        onClick={() => navigate(`/editor?note=${note._id}`)}
                        className="text-left"
                      >
                        <p className="font-medium text-gray-100 hover:text-brand-400">{note.title}</p>
                        <p className="mt-0.5 max-w-md truncate text-sm text-gray-500">{note.content}</p>
                      </button>
                    </td>
                    <td className="hidden px-6 py-4 md:table-cell">
                      <div className="flex flex-wrap gap-1">
                        {note.tags?.map((tag) => (
                          <span key={tag} className="badge bg-gray-800 text-gray-300">
                            #{tag}
                          </span>
                        ))}
                        {note.tags?.length === 0 && <span className="text-sm text-gray-600">—</span>}
                      </div>
                    </td>
                    <td className="hidden px-6 py-4 lg:table-cell">
                      {note.aiStructuredOutput?.sentiment ? (
                        <span className={`badge ${sentimentStyles[note.aiStructuredOutput.sentiment]}`}>
                          {note.aiStructuredOutput.sentiment}
                        </span>
                      ) : (
                        <span className="text-sm text-gray-600">—</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`badge ${priorityStyles[note.aiStructuredOutput?.priority || "MEDIUM"]}`}>
                        {note.aiStructuredOutput?.priority || "MEDIUM"}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => navigate(`/editor?note=${note._id}`)}
                          className="rounded px-2 py-1 text-sm text-brand-400 hover:bg-gray-700"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(note._id)}
                          className="rounded px-2 py-1 text-sm text-red-400 hover:bg-red-500/10"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {data?.data?.notes?.length === 0 && (
              <div className="py-12 text-center text-gray-500">
                No notes found.{" "}
                <Link to="/editor" className="text-brand-400 hover:underline">
                  Create one now
                </Link>
              </div>
            )}
          </div>

          {pagination && pagination.pages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-4">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="btn-secondary text-sm"
              >
                Previous
              </button>
              <span className="text-sm text-gray-400">
                Page {pagination.page} of {pagination.pages} ({pagination.total} notes)
              </span>
              <button
                onClick={() => setPage((p) => Math.min(pagination.pages, p + 1))}
                disabled={page >= pagination.pages}
                className="btn-secondary text-sm"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}