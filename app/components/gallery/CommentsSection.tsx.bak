"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type FormEvent } from "react";

export type GalleryComment = {
  id: string;
  userId: string | null;
  authorName: string;
  body: string;
  createdAt: string;
};

export default function CommentsSection({
  submissionId,
  initialComments,
  viewerUserId,
  viewerIsAdmin,
}: {
  submissionId: string;
  initialComments: GalleryComment[];
  viewerUserId: string | null;
  viewerIsAdmin: boolean;
}) {
  const pathname = usePathname();
  const [comments, setComments] = useState(initialComments);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function postComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (body.trim().length < 2 || busy) return;

    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/gallery/submissions/${submissionId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Could not post comment.");
      setComments((current) => [...current, result as GalleryComment]);
      setBody("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not post comment.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteComment(commentId: string) {
    setError("");
    try {
      const response = await fetch(
        `/api/gallery/submissions/${submissionId}/comments/${commentId}`,
        { method: "DELETE" },
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Could not delete comment.");
      setComments((current) => current.filter((comment) => comment.id !== commentId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete comment.");
    }
  }

  return (
    <section className="mt-14 rounded-3xl bg-white p-6 shadow-sm sm:p-8 dark:bg-slate-900">
      <h2 className="text-lg font-semibold tracking-tight">Comments ({comments.length})</h2>

      {viewerUserId ? (
        <form onSubmit={postComment} className="mt-5 space-y-3">
          <label className="sr-only" htmlFor="gallery-comment">Write a comment</label>
          <textarea
            id="gallery-comment"
            rows={3}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={1000}
            placeholder="Ask about CAD workflow, tolerances, or print settings…"
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-orange-500 dark:border-slate-700 dark:bg-slate-950"
          />
          {error && <p role="alert" className="text-xs font-semibold text-rose-600">{error}</p>}
          <button
            type="submit"
            disabled={busy || body.trim().length < 2}
            className="rounded-full bg-orange-500 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-orange-600 disabled:opacity-50"
          >
            {busy ? "Posting…" : "Post comment"}
          </button>
        </form>
      ) : (
        <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
          <Link
            href={`/auth/signin?next=${encodeURIComponent(pathname ?? "/gallery")}`}
            className="font-semibold text-orange-500 hover:text-orange-600"
          >
            Sign in
          </Link>{" "}
          to join the conversation.
        </p>
      )}

      {error && !viewerUserId && <p role="alert" className="mt-3 text-xs font-semibold text-rose-600">{error}</p>}

      {comments.length === 0 ? (
        <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
          No comments yet. Be the first to share feedback.
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-slate-100 dark:divide-slate-800">
          {comments.map((comment) => {
            const canDelete = viewerIsAdmin || (!!viewerUserId && comment.userId === viewerUserId);
            return (
              <li key={comment.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    {comment.userId ? (
                      <Link href={`/creators/${comment.userId}`} className="text-sm font-semibold hover:text-orange-500">
                        {comment.authorName}
                      </Link>
                    ) : (
                      <span className="text-sm font-semibold">{comment.authorName}</span>
                    )}
                    <time dateTime={comment.createdAt} className="ml-2 text-xs text-slate-400">
                      {new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(new Date(comment.createdAt))}
                    </time>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {comment.body}
                    </p>
                  </div>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => void deleteComment(comment.id)}
                      className="shrink-0 rounded-full px-3 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
