"use client";

import { Check, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type ShareButtonProps = {
  title: string;
  text?: string;
  path?: string;
  label?: string;
  className?: string;
};

async function copyToClipboard(value: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // Fall through to legacy textarea fallback below.
    }
  }

  if (typeof document === "undefined") return false;

  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}

export default function ShareButton({
  title,
  text,
  path,
  label = "Share",
  className = "",
}: ShareButtonProps) {
  const [status, setStatus] = useState<"idle" | "copied" | "shared">("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  function flash(nextStatus: "copied" | "shared") {
    setStatus(nextStatus);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setStatus("idle");
      timerRef.current = null;
    }, 2200);
  }

  async function handleShare() {
    const shareUrl = path
      ? new URL(path, window.location.origin).toString()
      : window.location.href;

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title,
          text: text ?? title,
          url: shareUrl,
        });
        flash("shared");
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        // Fall back to copying the link if Web Share fails.
      }
    }

    const copied = await copyToClipboard(shareUrl);
    if (copied) {
      flash("copied");
    }
  }

  const active = status !== "idle";
  const displayLabel =
    status === "copied" ? "Link copied" : status === "shared" ? "Shared" : label;

  return (
    <button
      type="button"
      onClick={() => void handleShare()}
      aria-label={`${label}: ${title}`}
      className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${
        active
          ? "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
          : "border-slate-200 bg-white text-slate-700 hover:border-orange-400 hover:text-orange-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:text-orange-400"
      } ${className}`.trim()}
    >
      {active ? (
        <Check size={16} aria-hidden="true" />
      ) : (
        <Share2 size={16} aria-hidden="true" />
      )}
      <span>{displayLabel}</span>
    </button>
  );
}
