"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth/client";

type Props = {
  slug: string;
  level: number;
  material: string;
  calibrated: boolean;
  targetMassG: number;
  tolerancePct: number;
  alreadyCompleted: boolean;
  nextSlug: string | null;
  nextTitle: string | null;
};

type SubmitOutcome = {
  completed: boolean;
  validationMode?: "watertight_only" | "mass_verified";
  massG?: number;
  volumeCm3?: number;
  targetMassG?: number | null;
  errorPct?: number | null;
  error?: string;
  streak?: { currentStreak: number; longestStreak: number };
  nextLevel?: { slug: string; title: string; level: number } | null;
};

const MAX_STL_BYTES = 25 * 1024 * 1024;

export default function JourneySubmit({
  slug,
  level,
  material,
  calibrated,
  targetMassG,
  tolerancePct,
  alreadyCompleted,
  nextSlug,
  nextTitle,
}: Props) {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<SubmitOutcome | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!file) return;
    setError(null);
    setSubmitting(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`/api/journey/${slug}/submit`, {
        method: "POST",
        body: form,
      });
      const data = (await res.json()) as SubmitOutcome;
      setOutcome(data);
      if (!res.ok) {
        setError(data.error ?? "Hmm, couldn't verify that STL. Try re-exporting it!");
      } else {
        router.refresh();
      }
    } catch {
      setError("Network hiccup while uploading — give it another shot!");
    } finally {
      setSubmitting(false);
    }
  }

  const card =
    "rounded-3xl border-2 border-slate-200/80 bg-white p-6 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-slate-900";
  const primary =
    "inline-flex items-center justify-center rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-6 py-3.5 text-sm font-extrabold uppercase tracking-wide text-white transition hover:bg-emerald-400 active:translate-y-0.5 active:border-b-0 disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-extrabold tracking-tight">
          Done modelling? Drop your STL! 🚀
        </h2>
        {alreadyCompleted && (
          <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
            ✅ Crushed
          </span>
        )}
      </div>

      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        {calibrated && targetMassG > 0
          ? `Set your CAD units to mm, export a solid (watertight) STL, and aim for ${targetMassG} g (±${tolerancePct}%) in ${material}.`
          : "Keep your CAD units in mm and export a single closed (watertight) STL — no screen recording needed here, just pure practice!"}
      </p>

      {!session && !isPending ? (
        <div className="mt-6 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-950">
          <p className="text-sm font-extrabold">Sign in to save your streak 🔥</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Quick sign-in so your unlocked levels and daily streak stick to your account.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href={`/auth/signin?next=${encodeURIComponent(`/journey/${slug}`)}`}
              className={primary}
            >
              Sign in &amp; submit
            </Link>
            <Link
              href={`/auth/signup?next=${encodeURIComponent(`/journey/${slug}`)}`}
              className="rounded-2xl border-2 border-slate-200 px-5 py-3 text-sm font-bold transition hover:border-orange-500 hover:text-orange-500 dark:border-slate-700"
            >
              Create account
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="journey-stl" className="text-sm font-bold">
              Pick your .stl file (up to 25 MB)
            </label>
            <input
              id="journey-stl"
              type="file"
              accept=".stl"
              onChange={(event) => {
                const picked = event.target.files?.[0] ?? null;
                setOutcome(null);
                if (picked && picked.size > MAX_STL_BYTES) {
                  setFile(null);
                  setError("Whoa, that file is over 25 MB — try exporting a lighter STL!");
                  return;
                }
                setError(null);
                setFile(picked);
              }}
              className="mt-2 block w-full text-sm file:mr-4 file:rounded-xl file:border-0 file:bg-slate-100 file:px-4 file:py-2.5 file:text-sm file:font-bold hover:file:bg-slate-200 dark:file:bg-slate-800"
            />
            {file && (
              <p className="mt-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                Ready to check: {file.name} ({(file.size / 1024).toFixed(0)} KB)
              </p>
            )}
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-2xl bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-600 dark:text-rose-400"
            >
              {error}
            </p>
          )}

          {outcome?.completed && (
            <div
              role="status"
              className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
            >
              <p className="text-base font-extrabold">
                🎉 Boom! You crushed Level {level}!
                {outcome.streak
                  ? ` 🔥 ${outcome.streak.currentStreak}-day streak!`
                  : ""}
              </p>
              <p className="mt-1 text-xs font-medium opacity-90">
                {outcome.validationMode === "mass_verified"
                  ? `Clean solid: ${outcome.massG} g (${outcome.volumeCm3} cm³, ${outcome.errorPct}% off target).`
                  : `Solid watertight mesh verified: ${outcome.volumeCm3} cm³ (${outcome.massG} g in ${material}).`}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={!file || submitting || isPending}
              className={primary}
            >
              {submitting
                ? "Checking your STL…"
                : alreadyCompleted
                  ? "Re-check STL"
                  : "Check & Unlock Next Level"}
            </button>

            {(outcome?.completed || alreadyCompleted) &&
              (outcome?.nextLevel?.slug ?? nextSlug) && (
                <Link
                  href={`/journey/${outcome?.nextLevel?.slug ?? nextSlug}`}
                  className="inline-flex items-center rounded-2xl border-b-4 border-orange-700 bg-orange-500 px-6 py-3.5 text-sm font-extrabold uppercase tracking-wide text-white transition hover:bg-orange-400 active:translate-y-0.5 active:border-b-0"
                >
                  Next: Level {level + 1}
                  {nextTitle ? ` — ${nextTitle}` : ""} →
                </Link>
              )}
          </div>
        </form>
      )}
    </section>
  );
}
