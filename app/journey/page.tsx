import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { CheckCircle2, Flame, Sparkles, Trophy, Zap } from "lucide-react";
import Headers from "@/app/components/Headers";
import { resolveParticipant } from "@/lib/challenges/identity";
import { getJourneyRoadmap } from "@/lib/journey/queries";

export const metadata = {
  title: "Zero to Hero CAD Journey | Axion Labs",
  description:
    "Fun, bite-sized CAD levels from basic brackets to an Engine Piston. Unlock one level at a time and keep your daily streak burning!",
};

function phaseStyle(level: number) {
  if (level <= 5) {
    return {
      label: "Foundations",
      pill: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
      ring: "border-emerald-400 dark:border-emerald-500/60",
      btn: "border-emerald-700 bg-emerald-500 hover:bg-emerald-400",
      node: "bg-emerald-500 text-white",
    };
  }
  if (level <= 13) {
    return {
      label: "Core Mechanical",
      pill: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
      ring: "border-amber-400 dark:border-amber-500/60",
      btn: "border-orange-700 bg-orange-500 hover:bg-orange-400",
      node: "bg-orange-500 text-white",
    };
  }
  return {
    label: "Boss Tier",
    pill: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
    ring: "border-rose-400 dark:border-rose-500/60",
    btn: "border-rose-800 bg-rose-600 hover:bg-rose-500",
    node: "bg-rose-600 text-white",
  };
}

async function JourneyContent() {
  await connection();
  const participant = await resolveParticipant();
  const userId = participant.kind === "user" ? participant.userId : null;
  const roadmap = await getJourneyRoadmap(userId);

  // ONLY show unlocked & completed drawings — never overwhelm with locked cards!
  const unlockedNow =
    roadmap.items.find((i) => i.status === "unlocked") ?? null;
  const completedItems = roadmap.items
    .filter((i) => i.status === "completed")
    .sort((a, b) => b.level - a.level);
  const lockedCount = roadmap.items.filter((i) => i.status === "locked").length;
  const allDone =
    roadmap.totalCount > 0 && roadmap.completedCount === roadmap.totalCount;

  const streakMsg =
    roadmap.streak.currentStreak >= 7
      ? "Unstoppable! You're on a serious heater 🔥"
      : roadmap.streak.currentStreak >= 3
        ? "Nice rhythm — don't break the chain!"
        : roadmap.streak.currentStreak >= 1
          ? "Streak started! Come back tomorrow to keep it alive."
          : "Drop 1 model today to ignite your streak!";

  return (
    <div className="mt-8 space-y-8">
      {/* Duolingo-style Top HUD: Progress + Daily Streak */}
      <section className="grid gap-4 md:grid-cols-12">
        <div className="rounded-3xl border-2 border-slate-200/80 bg-white p-6 shadow-sm md:col-span-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <Trophy size={20} />
              </span>
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-emerald-600 dark:text-emerald-400">
                  Your quest
                </p>
                <p className="text-xl font-extrabold tabular-nums">
                  {roadmap.completedCount} of {roadmap.totalCount} levels
                  crushed
                </p>
              </div>
            </div>
            <span className="rounded-2xl bg-emerald-500/15 px-3.5 py-1.5 font-mono text-sm font-black text-emerald-700 dark:text-emerald-300">
              {roadmap.percentComplete}%
            </span>
          </div>

          {/* Chunky Duolingo Progress Bar */}
          <div className="mt-5 h-4 w-full overflow-hidden rounded-full bg-slate-100 p-0.5 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-linear-to-r from-emerald-500 via-lime-400 to-orange-500 transition-all duration-500"
              style={{
                width: `${Math.max(roadmap.percentComplete, roadmap.completedCount > 0 ? 6 : 0)}%`,
              }}
            />
          </div>

          {!userId && (
            <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Link
                href="/auth/signin?next=/journey"
                className="font-bold text-orange-500 hover:underline"
              >
                Sign in
              </Link>{" "}
              so we can save your unlocked levels and streak!
            </p>
          )}
        </div>

        {/* Glowing Streak Card */}
        <div className="flex flex-col justify-between rounded-3xl border-2 border-orange-300/70 bg-gradient-to-br from-orange-500 to-amber-500 p-6 text-white shadow-md md:col-span-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-[0.18em] text-orange-100">
              Daily Streak
            </span>
            <Flame size={24} className="fill-yellow-200 text-yellow-100" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-5xl font-black tabular-nums">
              {roadmap.streak.currentStreak}
            </span>
            <span className="text-base font-bold text-orange-100">
              {roadmap.streak.currentStreak === 1 ? "day" : "days"}
            </span>
          </div>
          <p className="mt-2 text-xs font-medium text-orange-50/95">
            {streakMsg}
            {roadmap.streak.longestStreak > 0 && (
              <span className="block pt-1 text-[11px] font-bold text-yellow-100">
                Best ever: {roadmap.streak.longestStreak}{" "}
                {roadmap.streak.longestStreak === 1 ? "day" : "days"}
              </span>
            )}
          </p>
        </div>
      </section>

      {roadmap.items.length === 0 ? (
        <div className="rounded-3xl bg-white p-10 text-center shadow-sm dark:bg-slate-900">
          <p className="text-base font-bold">Levels are loading up soon! 🚀</p>
        </div>
      ) : allDone ? (
        /* Hero Completion Celebration */
        <section className="rounded-3xl border-2 border-emerald-400 bg-gradient-to-r from-emerald-500 to-teal-500 p-8 text-white shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-lime-200">
                🎉 Zero to Hero Complete!
              </p>
              <h2 className="mt-2 text-3xl font-extrabold">
                You beat all {roadmap.totalCount} levels — absolute legend!
              </h2>
              <p className="mt-2 text-sm text-emerald-50">
                Ready to flex on the community? Jump into the timed Weekly
                Challenges and claim the top spot.
              </p>
            </div>
            <Link
              href="/challenges"
              className="inline-flex rounded-2xl border-b-4 border-lime-700 bg-lime-400 px-6 py-3.5 text-sm font-extrabold uppercase tracking-wide text-slate-950 transition hover:bg-lime-300"
            >
              Hit Weekly Challenges →
            </Link>
          </div>
        </section>
      ) : (
        unlockedNow &&
        (() => {
          const style = phaseStyle(unlockedNow.level);
          return (
            /* Current Active Level — Big Tactile Duolingo Spotlight */
            <section
              className={`rounded-[2rem] border-2 ${style.ring} bg-white p-6 shadow-md sm:p-8 dark:bg-slate-900`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider ${style.pill}`}
                  >
                    <Zap size={13} /> Up next · Level {unlockedNow.level}
                  </span>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {style.label}
                  </span>
                </div>
                {unlockedNow.drawingNumber && (
                  <span className="font-mono text-xs font-bold text-slate-400">
                    {unlockedNow.drawingNumber}
                  </span>
                )}
              </div>

              <div className="mt-5 flex flex-col justify-between gap-6 md:flex-row md:items-end">
                <div className="max-w-2xl">
                  <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                    {unlockedNow.title}
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                    {unlockedNow.description}
                  </p>
                  {unlockedNow.skillFocus && (
                    <p className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-orange-500/10 px-3 py-1.5 text-xs font-bold text-orange-600 dark:text-orange-400">
                      <Sparkles size={14} /> Skill you&apos;ll pick up:{" "}
                      {unlockedNow.skillFocus}
                    </p>
                  )}
                </div>

                <Link
                  href={`/journey/${unlockedNow.slug}`}
                  className={`inline-flex shrink-0 items-center justify-center rounded-2xl border-b-4 px-7 py-4 text-sm font-extrabold uppercase tracking-wide text-white transition active:translate-y-0.5 active:border-b-0 ${style.btn}`}
                >
                  Let&apos;s build Level {unlockedNow.level} →
                </Link>
              </div>

              {lockedCount > 0 && (
                <p className="mt-6 border-t border-slate-100 pt-4 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  🔒 {lockedCount} more{" "}
                  {lockedCount === 1 ? "level is" : "levels are"} waiting behind
                  this one — knock out Level {unlockedNow.level} to see
                  what&apos;s next!
                </p>
              )}
            </section>
          );
        })()
      )}

      {/* Completed Levels Trophy Strip (only shown once user has crushed at least 1 level) */}
      {completedItems.length > 0 && (
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-extrabold tracking-tight">
              ✅ Crushed it ({completedItems.length})
            </h2>
            <span className="text-xs font-medium text-slate-500">
              Tap any level to revisit or re-upload
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {completedItems.map((item) => (
              <Link
                key={item.id}
                href={`/journey/${item.slug}`}
                className="group flex items-start gap-4 rounded-3xl border border-emerald-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md dark:border-emerald-900/40 dark:bg-slate-900"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-500 text-white shadow-sm">
                  <CheckCircle2 size={22} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Level {item.level} · Done
                  </p>
                  <h3 className="mt-0.5 truncate text-base font-bold group-hover:text-orange-500">
                    {item.title}
                  </h3>
                  <p className="mt-1 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                    {item.skillFocus || item.description}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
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
      <div className="mx-auto max-w-5xl px-6 pb-24 pt-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-400">
              🚀 Zero to Hero
            </p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Level up your CAD game
            </h1>
            <p className="mt-2 max-w-xl text-sm text-slate-600 dark:text-slate-400">
              One drawing at a time — no overwhelm. Model the current level,
              drop your STL, unlock the next one, and keep your streak alive!
            </p>
          </div>
          <Link
            href="/challenges"
            className="rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 text-xs font-bold transition hover:border-orange-500 hover:text-orange-500 dark:border-slate-800 dark:bg-slate-900"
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
