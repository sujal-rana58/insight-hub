import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import ErrorBanner from "../components/ErrorBanner";
import LoadingSkeleton from "../components/LoadingSkeleton";

export default function NoteEditor() {
  const [searchParams] = useSearchParams();
  const noteId = searchParams.get("note");

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [saveMessage, setSaveMessage] = useState(null);

  const [aiResult, setAiResult] = useState("");
  const [tokensUsed, setTokensUsed] = useState(0);
  const [streaming, setStreaming] = useState(false);
  const [aiError, setAiError] = useState(null);

  const streamAbortRef = useRef(false);

  useEffect(() => {
    if (!noteId) return;
    setLoading(true);
    api
      .get(`/notes/${noteId}`)
      .then((res) => {
        const note = res.data;
        setTitle(note.title);
        setContent(note.content);
        setTagsInput(note.tags?.join(", ") || "");
        if (note.aiStructuredOutput?.summary) {
          setAiResult(note.aiStructuredOutput.summary);
        }
      })
      .catch((err) => setLoadError(err))
      .finally(() => setLoading(false));
  }, [noteId]);

  useEffect(() => {
    return () => {
      streamAbortRef.current = true;
    };
  }, []);

  const validate = () => {
    const errs = {};
    if (!title.trim()) errs.title = "Title is required";
    if (!content.trim()) errs.content = "Content is required";
    return errs;
  };

  const handleSave = async () => {
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const tags = tagsInput
      .split(",")
      .map((t) => t.trim().replace(/^#/, ""))
      .filter(Boolean)
      .slice(0, 8);

    const payload = {
      title: title.trim(),
      content: content.trim(),
      tags,
      aiStructuredOutput: { summary: aiResult || "" },
    };

    setSaving(true);
    setSaveMessage(null);
    try {
      if (noteId) {
        await api.put(`/notes/${noteId}`, payload);
        setSaveMessage("Note updated successfully");
      } else {
        await api.post("/notes", payload);
        setSaveMessage("Note created successfully");
        setTitle("");
        setContent("");
        setTagsInput("");
        setAiResult("");
      }
    } catch (err) {
      setSaveMessage(null);
      setErrors({ api: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleStream = async () => {
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setStreaming(true);
    setAiError(null);
    setAiResult("");
    setTokensUsed(0);
    streamAbortRef.current = false;

    try {
      await api.stream("/ai/stream", { text: `${title}\n\n${content}` }, (chunk, tokens) => {
        if (streamAbortRef.current) return;
        setAiResult((prev) => prev + chunk);
        setTokensUsed(tokens);
      });
    } catch (err) {
      setAiError(err);
    } finally {
      setStreaming(false);
    }
  };

  const stopStream = useCallback(() => {
    streamAbortRef.current = true;
    setStreaming(false);
  }, []);

  const handleAnalyze = async () => {
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setStreaming(true);
    setAiError(null);
    setAiResult("");
    setTokensUsed(0);

    try {
      const res = await api.post("/ai/analyze", { text: `${title}\n\n${content}` });
      const structured = res.data.structured;
      setAiResult(
        `Summary:\n${structured.summary}\n\nAction Items:\n${
          structured.actionItems?.map((a) => `- ${a}`).join("\n") || "- None"
        }\n\nSentiment: ${structured.sentiment}\nPriority: ${structured.priority}`
      );
      setTokensUsed(res.data.tokensUsed);
    } catch (err) {
      setAiError(err);
    } finally {
      setStreaming(false);
    }
  };

  if (loading) {
    return <div className="mx-auto max-w-4xl px-4 py-8"><LoadingSkeleton rows={6} /></div>;
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="text-3xl font-bold text-white">
          {noteId ? "Edit Note" : "Create Note"}
        </h1>
        <div className="flex gap-3">
          <button onClick={handleStream} disabled={streaming} className="btn-primary">
            {streaming ? "Streaming..." : "AI Generate"}
          </button>
          <button onClick={handleAnalyze} disabled={streaming} className="btn-secondary">
            Structured Analysis
          </button>
        </div>
      </div>

      {loadError && <div className="mb-6"><ErrorBanner error={loadError} /></div>}
      {aiError && <div className="mb-6"><ErrorBanner error={aiError} /></div>}
      {errors.api && <div className="mb-6"><ErrorBanner error={{ message: errors.api }} /></div>}
      {saveMessage && (
        <div className="mb-6 rounded-lg border border-green-500/30 bg-green-500/10 p-4 text-sm text-green-300">
          {saveMessage}
        </div>
      )}

      <div className="space-y-6">
        <div className="card">
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-300">Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={`input ${errors.title ? "border-red-500" : ""}`}
                placeholder="Note title"
              />
              {errors.title && <p className="mt-1 text-xs text-red-400">{errors.title}</p>}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-300">Content</label>
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className={`input min-h-[250px] resize-y ${errors.content ? "border-red-500" : ""}`}
                placeholder="Write your note content here..."
              />
              {errors.content && <p className="mt-1 text-xs text-red-400">{errors.content}</p>}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-300">
                Tags <span className="ml-1 text-xs text-gray-500">(comma-separated, max 8)</span>
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => {
                  const tags = e.target.value.split(",").map((t) => t.trim()).filter(Boolean);
                  if (tags.length <= 8) setTagsInput(e.target.value);
                }}
                className="input"
                placeholder="work, ideas, research"
              />
            </div>

            <div className="flex items-center justify-end">
              <button onClick={handleSave} disabled={saving || streaming} className="btn-primary">
                {saving ? "Saving..." : "Save Note"}
              </button>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">AI Analysis</h2>
            {streaming && (
              <button onClick={stopStream} className="rounded-lg bg-red-600/20 px-3 py-1 text-sm text-red-300 hover:bg-red-600/30">
                Stop
              </button>
            )}
            {(streaming || tokensUsed > 0) && (
              <span className="badge bg-brand-500/20 text-sm text-brand-300">
                ~{tokensUsed} tokens
              </span>
            )}
          </div>

          <div className="relative">
            <textarea
              readOnly
              value={aiResult}
              placeholder="AI output will appear here as it streams in..."
              className="input min-h-[150px] resize-y bg-gray-950/50"
            />
            {streaming && (
              <div className="absolute bottom-3 right-3 flex items-center gap-2 text-xs text-brand-400">
                <div className="h-3 w-3 animate-pulse rounded-full bg-brand-500" />
                Generating...
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}