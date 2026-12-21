"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import type { AccountSubmission } from "../types";
import { formatDate } from "../utilities";
import Panel from "../shared/Panel";
import StatusBadge from "../shared/StatusBadge";
import EmptyState from "../shared/EmptyState";

export default function GalleryTab({
  submissions: initial,
}: {
  submissions: AccountSubmission[];
}) {
  const router = useRouter();
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const items = initial.filter((item) => !deletedIds.includes(item.id));

  async function remove(id: string) {
    if (!window.confirm("Remove this gallery submission permanently?")) return;
    setDeletingId(id);
    setError("");
    try {
      const response = await fetch(`/api/gallery/submissions/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error ?? "Could not delete submission.");
      }
      setDeletedIds((previous) => [...previous, id]);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete submission.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <Panel
      title="Gallery submissions"
      description="Designs you have shared for monthly community themes."
      action={
        <Link
          href="/gallery/submit"
          className="inline-flex min-h-9 items-center rounded-full bg-orange-500 px-4 py-1.5 text-xs font-bold text-white transition hover:bg-orange-600"
        >
          Submit design
        </Link>
      }
    >
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-xl bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-600 dark:text-rose-400"
        >
          {error}
        </p>
      )}

      {items.length ? (
        <div className="space-y-3">
          {items.map((item) => (
            <article
              key={item.id}
              className="flex flex-col gap-4 rounded-2xl border border-slate-100 p-4 sm:flex-row sm:items-center dark:border-slate-800"
            >
              <div className="relative h-24 w-32 shrink-0 overflow-hidden rounded-xl bg-slate-200 dark:bg-slate-800">
                <Image
                  src={item.coverUrl}
                  alt={item.title}
                  fill
                  unoptimized
                  sizes="128px"
                  className="object-cover"
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {item.status === "published" ? (
                    <Link
                      href={`/gallery/${item.themeSlug}/${item.id}`}
                      className="truncate font-semibold hover:text-orange-500"
                    >
                      {item.title}
                    </Link>
                  ) : (
                    <h3 className="truncate font-semibold">{item.title}</h3>
                  )}
                  <StatusBadge status={item.status} />
                  {item.featured && (
                    <span className="rounded-full bg-orange-500 px-2.5 py-0.5 text-[10px] font-bold text-white">
                      Featured
                    </span>
                  )}
                  {item.hasModel && (
                    <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[10px] font-bold text-white dark:bg-slate-700">
                      3D
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {item.themeTitle} · Submitted {formatDate(item.createdAt)}
                </p>
              </div>

              <button
                type="button"
                onClick={() => void remove(item.id)}
                disabled={deletingId === item.id}
                className="inline-flex min-h-9 w-fit items-center gap-1.5 rounded-full border border-rose-200 px-3.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 dark:border-rose-900 dark:hover:bg-rose-950/40"
              >
                <Trash2 size={14} />
                {deletingId === item.id ? "Removing…" : "Delete"}
              </button>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No gallery submissions yet"
          description="Share a CAD render or 3D model for this month's theme to showcase your work."
        />
      )}
    </Panel>
  );
}
