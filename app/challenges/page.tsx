import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { challengesTable } from "@/db/schema";
import Headers from "@/app/components/Headers";
import { ChallengesWelcomePopup } from "@/app/components/challenges/ChallengeExplainer";
import {
  getActiveWeeklyChallenges,
  getGlobalLeaderboard,
} from "@/lib/challenges/queries";
import { getLeaderboardRankLevels } from "@/lib/badges/queries";
import { LevelPill } from "@/app/components/badges/BadgeShowcase";
import { formatElapsed, type LeaderboardEntry } from "@/lib/challenges/leaderboard";
import { pointsForWeeklyRank, type WeeklyTrack } from "@/lib/challenges/weekly";

export const metadata = {
  title: "Modelling Challenges | Axion Labs",
  description:
    "Compete in automated weekly CAD challenges across Standard and Standalone Difficult tracks, climb weekly leaderboards, and roll points into the monthly global standings.",
};

const difficultyStyle: Record<string, string> = {
  beginner: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  intermediate: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  advanced: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
};

function WeeklyBoardPreview({
  entries,
  track,
}: {
  entries: LeaderboardEntry[];
  track: WeeklyTrack;
}) {
  if (entries.length === 0) {
    return (
      <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
        No verified runs yet this week. Be the first on the weekly board!
      </p>
    );
  }

  return (
    <ol className="mt-4 divide-y divide-slate-100 text-xs dark:divide-slate-800">
      {entries.slice(0, 5).map((entry) => (
        <li key={entry.attemptId} className="flex items-center justify-between gap-2 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="w-5 font-mono font-bold text-orange-500">
              #{entry.rank}
            </span>
            <span className="truncate font-semibold">{entry.displayName}</span>
          </div>
          <span className="shrink-0 font-mono text-slate-600 dark:text-slate-300">
            {entry.formattedTime} ·{" "}
            <b>{pointsForWeeklyRank(entry.rank, track)} pts</b>
          </span>
        </li>
      ))}
    </ol>
  );
}

async function ChallengeList() {
  await connection();

  const [weekly, standalone, global] = await Promise.all([
    getActiveWeeklyChallenges(),
    db
      .select()
      .from(challengesTable)
      .where(
        and(
          eq(challengesTable.isActive, true),
          eq(challengesTable.mode, "challenge"),
        ),
      )
      .orderBy(asc(challengesTable.createdAt)),
    getGlobalLeaderboard("all"),
  ]);
  const levels = await getLeaderboardRankLevels(global.slice(0, 10));

  return (
    <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_360px]">
      <div className="space-y-8">
        {/* Beginner Journey Banner */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-orange-200 bg-orange-50/70 p-5 dark:border-orange-900/40 dark:bg-orange-950/20">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-600 dark:text-orange-400">
              New to CAD modelling?
            </p>
            <p className="mt-1 text-sm font-semibold">
              Start the 17-level Zero to Hero Journey with sequential unlocks &amp; daily streaks.
            </p>
          </div>
          <Link
            href="/journey"
            className="rounded-full bg-orange-500 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-orange-600"
          >
            Open Zero to Hero →
          </Link>
        </div>

        {/* Automated Weekly Challenges */}
        <section>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-500">
                Auto-scheduled every Monday
              </p>
              <h2 className="mt-1 text-xl font-bold tracking-tight">
                Weekly challenges
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Weekly points roll into the Global Leaderboard at month-end
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            {/* Standard Weekly Track */}
            <div className="flex flex-col justify-between rounded-3xl bg-white p-6 shadow-sm dark:bg-slate-900">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex rounded-full bg-emerald-500/10 px-3 py-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    Standard Weekly · Beginner / Mid
                  </span>
                  {weekly.standard && (
                    <span className="font-mono text-[11px] text-slate-400">
                      {weekly.standard.cycle.weekKey}
                    </span>
                  )}
                </div>

                {weekly.standard ? (
                  <>
                    <Link
                      href={`/challenges/${weekly.standard.challenge.slug}`}
                      className="mt-4 block text-lg font-semibold tracking-tight hover:text-orange-500"
                    >
                      {weekly.standard.challenge.title}
                    </Link>
                    <p className="mt-2 line-clamp-3 text-sm text-slate-500 dark:text-slate-400">
                      {weekly.standard.challenge.description}
                    </p>
                    <p className="mt-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {weekly.standard.challenge.material} ·{" "}
                      {Number(weekly.standard.challenge.targetMassG)} g · ±
                      {Number(weekly.standard.challenge.tolerancePct)}%
                    </p>
                    <WeeklyBoardPreview
                      entries={weekly.standard.leaderboard}
                      track="standard"
                    />
                  </>
                ) : (
                  <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                    Next Standard Weekly drawing activates once at least one
                    Standard pool drawing is calibrated in Admin.
                  </p>
                )}
              </div>

              {weekly.standard && (
                <Link
                  href={`/challenges/${weekly.standard.challenge.slug}`}
                  className="mt-5 inline-flex w-fit rounded-full bg-orange-500 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-orange-600"
                >
                  Compete in Standard →
                </Link>
              )}
            </div>

            {/* Standalone Difficult Track */}
            <div className="flex flex-col justify-between rounded-3xl border border-rose-200/70 bg-white p-6 shadow-sm dark:border-rose-900/40 dark:bg-slate-900">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex rounded-full bg-rose-500/10 px-3 py-1 text-[11px] font-bold text-rose-600 dark:text-rose-400">
                    Standalone Difficult · 1.5× Points
                  </span>
                  {weekly.difficult && (
                    <span className="font-mono text-[11px] text-slate-400">
                      {weekly.difficult.cycle.weekKey}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                  Optional advanced track for confident CAD builders.
                </p>

                {weekly.difficult ? (
                  <>
                    <Link
                      href={`/challenges/${weekly.difficult.challenge.slug}`}
                      className="mt-3 block text-lg font-semibold tracking-tight hover:text-orange-500"
                    >
                      {weekly.difficult.challenge.title}
                    </Link>
                    <p className="mt-2 line-clamp-3 text-sm text-slate-500 dark:text-slate-400">
                      {weekly.difficult.challenge.description}
                    </p>
                    <p className="mt-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {weekly.difficult.challenge.material} ·{" "}
                      {Number(weekly.difficult.challenge.targetMassG)} g · ±
                      {Number(weekly.difficult.challenge.tolerancePct)}%
                    </p>
                    <WeeklyBoardPreview
                      entries={weekly.difficult.leaderboard}
                      track="difficult"
                    />
                  </>
                ) : (
                  <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                    Next Standalone Difficult drawing activates once a Difficult
                    pool drawing is calibrated in Admin.
                  </p>
                )}
              </div>

              {weekly.difficult && (
                <Link
                  href={`/challenges/${weekly.difficult.challenge.slug}`}
                  className="mt-5 inline-flex w-fit rounded-full bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-rose-600 dark:bg-rose-600 dark:hover:bg-rose-500"
                >
                  Take on Difficult →
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* Evergreen / Standalone Challenges */}
        {standalone.length > 0 && (
          <section>
            <h2 className="mb-4 text-lg font-bold tracking-tight">
              Open practice challenges
            </h2>
            <div className="grid gap-5 sm:grid-cols-2">
              {standalone.map((c) => (
                <Link
                  key={c.id}
                  href={`/challenges/${c.slug}`}
                  className="group rounded-3xl bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:bg-slate-900"
                >
                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-[11px] font-bold capitalize ${difficultyStyle[c.difficulty] ?? difficultyStyle.beginner}`}
                  >
                    {c.difficulty}
                  </span>
                  <h3 className="mt-4 text-lg font-semibold tracking-tight group-hover:text-orange-500">
                    {c.title}
                  </h3>
                  <p className="mt-2 line-clamp-3 text-sm text-slate-500 dark:text-slate-400">
                    {c.description}
                  </p>
                  <p className="mt-4 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {c.material} ·{" "}
                    {c.randomiseTarget
                      ? "random target"
                      : `${Number(c.targetMassG)} g`}{" "}
                    · ±{Number(c.tolerancePct)}%
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Global Leaderboard Sidebar */}
      <aside className="h-fit rounded-3xl bg-white p-5 shadow-sm sm:p-7 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold tracking-tight">Overall standings</h2>
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Weekly challenge points are added at the end of each month.
        </p>
        {global.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
            No results yet.
          </p>
        ) : (
          <ol className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {global.slice(0, 10).map((entry) => {
              const userId = entry.participantKey.startsWith("u:")
                ? entry.participantKey.slice(2)
                : null;
              const breakdownParts: string[] = [];
              if (entry.challengesCompleted > 0) {
                breakdownParts.push(
                  `${formatElapsed(entry.totalElapsedMs)} · ${entry.challengesCompleted} ch`,
                );
              }
              if (entry.gallerySubmissions > 0) {
                breakdownParts.push(
                  `${entry.gallerySubmissions} ${entry.gallerySubmissions === 1 ? "design" : "designs"}`,
                );
              }

              return (
                <li
                  key={entry.participantKey}
                  className="flex items-center gap-3 py-2.5"
                >
                  <span className="w-7 text-center font-mono text-sm font-bold text-orange-500">
                    {entry.rank}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-sm font-semibold">
                    {userId ? (
                      <Link
                        href={`/creators/${userId}`}
                        className="hover:text-orange-500"
                      >
                        {entry.displayName}
                      </Link>
                    ) : (
                      entry.displayName
                    )}
                    {entry.isGuest && (
                      <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold dark:bg-slate-800">
                        Guest
                      </span>
                    )}
                    {levels.has(entry.participantKey) && (
                      <LevelPill level={levels.get(entry.participantKey)!} compact />
                    )}
                  </div>
                  <span className="text-right text-sm font-bold tabular-nums">
                    {entry.points} pts
                    {breakdownParts.length > 0 && (
                      <span className="block font-mono text-[10px] font-normal text-slate-500">
                        {breakdownParts.join(" · ")}
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </aside>
    </div>
  );
}

function ListLoading() {
  return (
    <div className="mt-10 grid animate-pulse gap-8 lg:grid-cols-[1fr_360px]">
      <div className="grid gap-5 sm:grid-cols-2">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-44 rounded-3xl bg-white dark:bg-slate-900"
          />
        ))}
      </div>
      <div className="h-80 rounded-3xl bg-white dark:bg-slate-900" />
    </div>
  );
}

export default function ChallengesPage() {
  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Suspense fallback={null}>
        <Headers />
      </Suspense>
      <div className="mx-auto max-w-7xl px-6 pb-24 pt-8">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Modelling challenges
        </h1>
        <p className="mt-3 max-w-2xl text-slate-600 dark:text-slate-400">
          Model a part to a target mass as fast as you can. Your screen is
          recorded and timed by our server, and the fastest verified times top
          the weekly leaderboard.
        </p>
        <ChallengesWelcomePopup />
        <Suspense fallback={<ListLoading />}>
          <ChallengeList />
        </Suspense>
      </div>
    </main>
  );
}
