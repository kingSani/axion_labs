import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import Headers from "@/app/components/Headers";
import { resolveParticipant } from "@/lib/challenges/identity";
import { getJourneyRoadmap } from "@/lib/journey/queries";

export const metadata = {
  title: "Zero to Hero CAD Journey | Axion Labs",
  description:
    "17 progressive CAD levels from beginner brackets to an engine piston. Unlock each level in sequence and build your daily modelling streak.",
};

const phases = [
  {
    key: "beginner",
    title: "Phase 1 · Foundations",
    subtitle: "Levels 1–5 · Core sketching, extrudes, revolves, holes & slots",
    range: [1, 5] as const,
    badge: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  },
  {
    key: "intermediate",
    title: "Phase 2 · Core Mechanical Modeling",
    subtitle: "Levels 6–13 · Patterns, ribs, shells, sweeps, splines & lofts",
    range: [6, 13] as const,
    badge: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  },
  {
    key: "advanced",
    title: "Phase 3 · Mastery",
    subtitle: "Levels 14–17 · Complex mechanical parts culminating in the Engine Piston",
    range: [14, 17] as const,
    badge: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
  },
];

async function JourneyContent() {
  await connection();
  const participant = await resolveParticipant();
  const userId = participant.kind === "user" ? participant.userId : null;
  const roadmap = await getJourneyRoadmap(userId);

  return (
    <div className="mt-8 space-y-10">
      {/* Progress & Daily Streak Banner */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-3xl bg-white p-6 shadow-sm sm:col-span-2 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-500">
                Journey progress
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums">
                {roadmap.completedCount} / {roadmap.totalCount} levels completed
              </p>
            </div>
            <span className="rounded-full bg-orange-500/10 px-3.5 py-1.5 font-mono text-sm font-bold text-orange-600 dark:text-orange-400">
              {roadmap.percentComplete}%
            </span>
          </div>
          <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-orange-500 transition-all"
              style={{ width: `${roadmap.percentComplete}%` }}
            />
          </div>
          {!userId && (
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              <Link
                href="/auth/signin?next=/journey"
                className="font-semibold text-orange-500 hover:underline"
              >
                Sign in
              </Link>{" "}
              to save your unlocked levels and track your daily streak.
            </p>
          )}
        </div>

        <div className="rounded-3xl bg-white p-6 shadow-sm dark:bg-slate-900">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-500">
            Daily streak
          </p>
          <p className="mt-2 font-mono text-4xl font-bold tabular-nums text-orange-500">
            {roadmap.streak.currentStreak}
            <span className="ml-1.5 font-sans text-base font-semibold text-slate-600 dark:text-slate-300">
              {roadmap.streak.currentStreak === 1 ? "day" : "days"}
            </span>
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Longest streak: <b>{roadmap.streak.longestStreak}</b>{" "}
            {roadmap.streak.longestStreak === 1 ? "day" : "days"}
          </p>
        </div>
      </section>

      {roadmap.items.length === 0 ? (
        <div className="rounded-3xl bg-white p-8 text-center text-sm text-slate-500 shadow-sm dark:bg-slate-900 dark:text-slate-400">
          Journey levels have not been imported yet. Run{" "}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-slate-800">
            npx tsx scripts/import-drawings.ts
          </code>{" "}
          to populate all 17 levels.
        </div>
      ) : (
        phases.map((phase) => {
          const items = roadmap.items.filter(
            (i) => i.level >= phase.range[0] && i.level <= phase.range[1],
          );
          if (items.length === 0) return null;

          return (
            <section key={phase.key}>
              <div className="mb-4">
                <h2 className="text-xl font-bold tracking-tight">
                  {phase.title}
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {phase.subtitle}
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((item) => {
                  const locked = item.status === "locked";
                  const completed = item.status === "completed";
                  const cardClass = locked
                    ? "rounded-3xl border border-slate-200/80 bg-white/60 p-5 opacity-70 dark:border-slate-800 dark:bg-slate-900/50"
                    : "group rounded-3xl border border-transparent bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-md dark:bg-slate-900 dark:hover:border-orange-500/40";

                  const inner = (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex rounded-full px-3 py-1 text-[11px] font-bold ${phase.badge}`}
                        >
                          Level {item.level}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            completed
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                              : locked
                                ? "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                                : "bg-orange-500/10 text-orange-600 dark:text-orange-400"
                          }`}
                        >
                          {completed
                            ? "Completed"
                            : locked
                              ? `Locked · finish Lv.${item.requiresLevel}`
                              : "Unlocked"}
                        </span>
                      </div>

                      <h3 className="mt-3 text-base font-semibold tracking-tight group-hover:text-orange-500">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                        {item.skillFocus || item.description}
                      </p>
                      <p className="mt-3 font-mono text-[11px] text-slate-400">
                        {item.drawingNumber ?? `LV-${item.level}`} ·{" "}
                        {item.calibrated
                          ? `Target ${item.targetMassG} g`
                          : "Watertight STL check"}
                      </p>
                    </>
                  );

                  return locked ? (
                    <div key={item.id} className={cardClass} aria-disabled="true">
                      {inner}
                    </div>
                  ) : (
                    <Link
                      key={item.id}
                      href={`/journey/${item.slug}`}
                      className={cardClass}
                    >
                      {inner}
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}

export default function JourneyPage() {
  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Suspense fallback={null}>
        <Headers />
      </Suspense>
      <div className="mx-auto max-w-7xl px-6 pb-24 pt-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-500">
              Guided CAD Track
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              Zero to Hero Journey
            </h1>
            <p className="mt-3 max-w-2xl text-slate-600 dark:text-slate-400">
              17 hand-picked engineering drawings progressing from simple
              brackets to an engine piston. Complete each level to unlock the
              next and keep your daily streak alive.
            </p>
          </div>
          <Link
            href="/challenges"
            className="rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold transition hover:border-orange-500 hover:text-orange-500 dark:border-slate-700"
          >
            Weekly Challenges →
          </Link>
        </div>

        <Suspense
          fallback={
            <div className="mt-8 h-64 animate-pulse rounded-3xl bg-white dark:bg-slate-900" />
          }
        >
          <JourneyContent />
        </Suspense>
      </div>
    </main>
  );
}
