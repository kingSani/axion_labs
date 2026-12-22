"use client";

import { CornerDownRight, Trash2 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";

export type GalleryComment = {
  id: string;
  parentId: string | null;
  userId: string | null;
  authorName: string;
  body: string;
  createdAt: string;
};

export default function CommentsSection({
  submissionId,
  initialComments,
  viewerUserId,
}: {
  submissionId: string;
  initialComments: GalleryComment[];
  viewerUserId: string | null;
  viewerIsAdmin?: boolean;
}) {
  const pathname = usePathname();
  const [comments, setComments] = useState(initialComments);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyingToName, setReplyingToName] = useState<string>("");
  const [replyBody, setReplyBody] = useState("");
  const [replyBusy, setReplyBusy] = useState(false);
  const [replyError, setReplyError] = useState("");

  const { topLevel, repliesByParent } = useMemo(() => {
    const byId = new Set(comments.map((c) => c.id));
    const roots: GalleryComment[] = [];
    const replyMap = new Map<string, GalleryComment[]>();

    for (const comment of comments) {
      if (comment.parentId && byId.has(comment.parentId)) {
        const list = replyMap.get(comment.parentId) ?? [];
        list.push(comment);
        replyMap.set(comment.parentId, list);
      } else {
        roots.push(comment);
      }
    }

    return { topLevel: roots, repliesByParent: replyMap };
  }, [comments]);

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

  function startReply(rootCommentId: string, targetAuthorName: string, prefillMention: boolean) {
    setReplyingToId(rootCommentId);
    setReplyingToName(targetAuthorName);
    setReplyError("");
    setReplyBody(prefillMention ? `@${targetAuthorName} ` : "");
  }

  function cancelReply() {
    setReplyingToId(null);
    setReplyingToName("");
    setReplyBody("");
    setReplyError("");
  }

  async function postReply(event: FormEvent<HTMLFormElement>, parentId: string) {
    event.preventDefault();
    if (replyBody.trim().length < 2 || replyBusy) return;

    setReplyBusy(true);
    setReplyError("");
    try {
      const response = await fetch(`/api/gallery/submissions/${submissionId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: replyBody, parentId }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Could not post reply.");
      setComments((current) => [...current, result as GalleryComment]);
      cancelReply();
    } catch (cause) {
      setReplyError(cause instanceof Error ? cause.message : "Could not post reply.");
    } finally {
      setReplyBusy(false);
    }
  }

  async function deleteComment(commentId: string, replyCount = 0) {
    const confirmMessage =
      replyCount > 0
        ? `Delete this comment and its ${replyCount} ${replyCount === 1 ? "reply" : "replies"}?`
        : "Delete this comment?";
    if (!window.confirm(confirmMessage)) return;

    setDeletingId(commentId);
    setError("");
    try {
      const response = await fetch(
        `/api/gallery/submissions/${submissionId}/comments/${commentId}`,
        { method: "DELETE" },
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Could not delete comment.");
      setComments((current) =>
        current.filter(
          (comment) => comment.id !== commentId && comment.parentId !== commentId,
        ),
      );
      if (replyingToId === commentId) {
        cancelReply();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete comment.");
    } finally {
      setDeletingId(null);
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
          {topLevel.map((comment) => {
            const canDelete = Boolean(viewerUserId) && comment.userId === viewerUserId;
            const replies = repliesByParent.get(comment.id) ?? [];
            const isReplyingHere = replyingToId === comment.id;

            return (
              <li key={comment.id} className="py-5 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2">
                    {comment.userId ? (
                      <Link href={`/creators/${comment.userId}`} className="text-sm font-semibold hover:text-orange-500">
                        {comment.authorName}
                      </Link>
                    ) : (
                      <span className="text-sm font-semibold">{comment.authorName}</span>
                    )}
                    <time dateTime={comment.createdAt} className="text-xs text-slate-400">
                      {new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(new Date(comment.createdAt))}
                    </time>
                  </div>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {comment.body}
                  </p>
                  {viewerUserId && (
                    <div className="mt-2.5 flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => startReply(comment.id, comment.authorName, false)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 transition hover:text-orange-500 dark:text-slate-400"
                      >
                        <CornerDownRight size={12} aria-hidden="true" />
                        Reply
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => void deleteComment(comment.id, replies.length)}
                          disabled={deletingId === comment.id}
                          aria-label="Delete comment"
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 transition hover:text-rose-600 disabled:opacity-50 dark:text-slate-500 dark:hover:text-rose-400"
                        >
                          <Trash2 size={11} aria-hidden="true" />
                          {deletingId === comment.id ? "Deleting…" : "Delete"}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Threaded replies */}
                {replies.length > 0 && (
                  <ul className="mt-4 space-y-3 border-l-2 border-slate-200 pl-4 sm:ml-4 sm:pl-5 dark:border-slate-800">
                    {replies.map((reply) => {
                      const canDeleteReply =
                        Boolean(viewerUserId) && reply.userId === viewerUserId;
                      return (
                        <li key={reply.id} className="rounded-2xl bg-slate-50/80 p-3.5 dark:bg-slate-950/50">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2">
                              {reply.userId ? (
                                <Link href={`/creators/${reply.userId}`} className="text-xs font-semibold hover:text-orange-500 sm:text-sm">
                                  {reply.authorName}
                                </Link>
                              ) : (
                                <span className="text-xs font-semibold sm:text-sm">{reply.authorName}</span>
                              )}
                              <time dateTime={reply.createdAt} className="text-[11px] text-slate-400">
                                {new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(new Date(reply.createdAt))}
                              </time>
                            </div>
                            <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                              {reply.body}
                            </p>
                            {viewerUserId && (
                              <div className="mt-2 flex items-center gap-4">
                                <button
                                  type="button"
                                  onClick={() => startReply(comment.id, reply.authorName, true)}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 transition hover:text-orange-500 dark:text-slate-400"
                                >
                                  <CornerDownRight size={12} aria-hidden="true" />
                                  Reply
                                </button>
                                {canDeleteReply && (
                                  <button
                                    type="button"
                                    onClick={() => void deleteComment(reply.id, 0)}
                                    disabled={deletingId === reply.id}
                                    aria-label="Delete reply"
                                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 transition hover:text-rose-600 disabled:opacity-50 dark:text-slate-500 dark:hover:text-rose-400"
                                  >
                                    <Trash2 size={11} aria-hidden="true" />
                                    {deletingId === reply.id ? "Deleting…" : "Delete"}
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {/* Inline reply composer */}
                {isReplyingHere && viewerUserId && (
                  <form
                    onSubmit={(event) => void postReply(event, comment.id)}
                    className="mt-4 space-y-2.5 border-l-2 border-orange-300 pl-4 sm:ml-4 sm:pl-5 dark:border-orange-500/40"
                  >
                    <label
                      htmlFor={`reply-${comment.id}`}
                      className="block text-xs font-semibold text-slate-500 dark:text-slate-400"
                    >
                      Replying to {replyingToName}
                    </label>
                    <textarea
                      id={`reply-${comment.id}`}
                      rows={2}
                      value={replyBody}
                      onChange={(event) => setReplyBody(event.target.value)}
                      maxLength={1000}
                      autoFocus
                      placeholder={`Write a reply to ${replyingToName}…`}
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-orange-500 dark:border-slate-700 dark:bg-slate-950"
                    />
                    {replyError && (
                      <p role="alert" className="text-xs font-semibold text-rose-600">
                        {replyError}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="submit"
                        disabled={replyBusy || replyBody.trim().length < 2}
                        className="rounded-full bg-orange-500 px-4 py-1.5 text-xs font-bold text-white transition hover:bg-orange-600 disabled:opacity-50"
                      >
                        {replyBusy ? "Posting…" : "Post reply"}
                      </button>
                      <button
                        type="button"
                        onClick={cancelReply}
                        className="rounded-full border border-slate-200 px-4 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-slate-300 dark:border-slate-700 dark:text-slate-300"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
