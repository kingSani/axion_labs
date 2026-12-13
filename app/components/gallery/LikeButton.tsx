"use client";

import { Heart } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

export default function LikeButton({
  submissionId,
  initialCount,
  initialLiked,
  signedIn,
}: {
  submissionId: string;
  initialCount: number;
  initialLiked: boolean;
  signedIn: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (!signedIn) {
      router.push(`/auth/signin?next=${encodeURIComponent(pathname ?? "/gallery")}`);
      return;
    }
    if (busy) return;

    const previousLiked = liked;
    const previousCount = count;
    setLiked(!liked);
    setCount(Math.max(0, liked ? count - 1 : count + 1));
    setBusy(true);
    try {
      const response = await fetch(`/api/gallery/submissions/${submissionId}/like`, {
        method: "POST",
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Could not update like.");
      setLiked(result.liked as boolean);
      setCount(result.count as number);
    } catch {
      setLiked(previousLiked);
      setCount(previousCount);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void toggle()}
      disabled={busy}
      aria-pressed={liked}
      aria-label={`${liked ? "Unlike" : "Like"} this design`}
      className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${
        liked
          ? "border-orange-500 bg-orange-500/10 text-orange-600 dark:text-orange-400"
          : "border-slate-200 text-slate-700 hover:border-orange-400 dark:border-slate-700 dark:text-slate-200"
      }`}
    >
      <Heart size={16} className={liked ? "fill-orange-500 text-orange-500" : ""} />
      <span className="tabular-nums">{count}</span>
      <span>{count === 1 ? "Like" : "Likes"}</span>
    </button>
  );
}
