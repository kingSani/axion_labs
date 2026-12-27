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
        setError(data.error ?? "Could not verify your STL.");
      } else {
        router.refresh();
      }
    } catch {
      setError("Network error while uploading your STL. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const card = "rounded-3xl bg-white p-5 shadow-sm sm:p-7 dark:bg-slate-900";
  const primary =
    "inline-flex items-center justify-center rounded-full bg-orange-500 px-6 py-3 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold tracking-tight">
          Submit Level {level} model
        </h2>
        {alreadyCompleted && (
          <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
            Completed
          </span>
        )}
      </div>

      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        {calibrated && targetMassG > 0
          ? `Export a closed (watertight) STL in millimetres for ${material}. Target mass: ${targetMassG} g (±${tolerancePct}%).`
          : "Flexible Journey check: model the part in your CAD software, set units to millimetres, and export a single closed (watertight) STL to unlock the next level."}
      </p>

      {!session && !isPending ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
          <p className="text-sm font-semibold">Sign in to track your Journey &amp; daily streak</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Your completed levels and daily streak are saved to your Axion Labs account.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href={`/auth/signin?next=${encodeURIComponent(`/journey/${slug}`)}`}
              className={primary}
            >
              Sign in to submit
            </Link>
            <Link
              href={`/auth/signup?next=${encodeURIComponent(`/journey/${slug}`)}`}
              className="rounded-full border border-slate-200 px-5 py-3 text-sm font-semibold transition hover:border-orange-500 hover:text-orange-500 dark:border-slate-700"
            >
              Create account
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="journey-stl" className="text-sm font-semibold">
              Select your STL file (.stl, up to 25 MB)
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
                  setError("That file is over 25 MB. Export a smaller STL.");
                  return;
                }
                setError(null);
                setFile(picked);
              }}
              className="mt-2 block w-full text-sm file:mr-4 file:rounded-full file:border-0 file:bg-slate-100 file:px-4 file:py-2 file:text-sm font-semibold dark:file:bg-slate-800"
            />
            {file && (
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                {file.name} ({(file.size / 1024).toFixed(0)} KB)
              </p>
            )}
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-600 dark:text-rose-400"
            >
              {error}
            </p>
          )}

          {outcome?.completed && (
            <div
              role="status"
              className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200"
            >
              <p className="font-semibold">
                Level {level} complete!
                {outcome.streak
                  ? ` Daily streak: ${outcome.streak.currentStreak} day${outcome.streak.currentStreak === 1 ? "" : "s"}.`
                  : ""}
              </p>
              <p className="mt-1 text-xs opacity-90">
                {outcome.validationMode === "mass_verified"
                  ? `Verified solid: ${outcome.massG} g (${outcome.volumeCm3} cm³, ${outcome.errorPct}% from target).`
                  : `Watertight solid verified: ${outcome.volumeCm3} cm³ (${outcome.massG} g in ${material}).`}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={!file || submitting || isPending}
              className={primary}
            >
              {submitting
                ? "Verifying STL…"
                : alreadyCompleted
                  ? "Re-submit STL"
                  : "Verify & unlock next level"}
            </button>

            {(outcome?.completed || alreadyCompleted) &&
              (outcome?.nextLevel?.slug ?? nextSlug) && (
                <Link
                  href={`/journey/${outcome?.nextLevel?.slug ?? nextSlug}`}
                  className="inline-flex items-center rounded-full border border-orange-500 px-5 py-3 text-sm font-semibold text-orange-600 transition hover:bg-orange-500 hover:text-white dark:text-orange-400"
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
