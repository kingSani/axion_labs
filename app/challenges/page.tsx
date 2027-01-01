import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { Flame, Sparkles, Trophy, Zap } from "lucide-react";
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
import { formatElapsed, scaledPoints, type LeaderboardEntry } from "@/lib/challenges/leaderboard";
import { pointsForWeeklyRank, type WeeklyTrack } from "@/lib/challenges/weekly";

export const metadata = {
  title: "Modelling Challenges | Axion Labs",
  description:
    "Pick a drawing, beat the clock, hit the target mass, and climb the weekly and global leaderboards.",
};

const difficultyStyle: Record<string, string> = {
  beginner: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  intermediate: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  advanced: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
};

function rankBadge(rank: number) {
  if (rank === 1) return "🥇";
  if (rank === 2) return "🥈";
  if (rank === 3) return "🥉";
  return `#${rank}`;
}

function WeeklyBoardPreview({
  entries,
  track,
}: {
  entries: LeaderboardEntry[];
  track: WeeklyTrack;
}) {
  if (entries.length === 0) {
    return (
      <p className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
        No times on the board yet — be the first to claim #1 this week.
      </p>
    );
  }

  return (
    <ol className="mt-4 divide-y divide-slate-100 rounded-2xl bg-slate-50/80 px-3.5 py-1 text-xs dark:divide-slate-800 dark:bg-slate-950/60">
      {entries.slice(0, 5).map((entry) => (
        <li key={entry.attemptId} className="flex items-center justify-between gap-2 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="w-6 text-center font-mono font-extrabold text-orange-500">
              {rankBadge(entry.rank)}
            </span>
            <span className="truncate font-bold">{entry.displayName}</span>
          </div>
          <span className="shrink-0 font-mono text-slate-600 dark:text-slate-300">
            {entry.formattedTime} ·{" "}
            <b className="text-orange-600 dark:text-orange-400">
              {scaledPoints(pointsForWeeklyRank(entry.rank, track), entry.submittedAt)} pts
            </b>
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
          eq(challengesTable.calibrated, true),
          eq(challengesTable.mode, "challenge"),
        ),
      )
      .orderBy(asc(challengesTable.createdAt)),
    getGlobalLeaderboard("all"),
  ]);
  const levels = await getLeaderboardRankLevels(global.slice(0, 10));

  const hasWeekly = Boolean(weekly.standard || weekly.difficult);
  const bothWeekly = Boolean(weekly.standard && weekly.difficult);
  const openSpots = Math.max(0, 5 - global.length);

  return (
    <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_360px]">
      <div className="space-y-8">
        {/* Zero to Hero Warm-up Card */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border-2 border-emerald-500/35 bg-white px-6 py-5 shadow-sm dark:border-emerald-500/30 dark:bg-slate-900">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.16em] text-emerald-600 dark:text-emerald-400">
              <Flame size={14} className="fill-orange-500 text-orange-500" />
              Zero to Hero
            </p>
            <p className="mt-1 text-base font-extrabold tracking-tight">
              New to CAD or want a warm-up first?
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              17 guided levels — unlock one drawing at a time and keep your daily streak going.
            </p>
          </div>
          <Link
            href="/journey"
            className="inline-flex items-center rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wide text-white transition hover:bg-emerald-400 active:translate-y-0.5 active:border-b-0"
          >
            Start Journey →
          </Link>
        </div>

        {/* Automated Weekly Challenges — ONLY rendered when calibrated challenges are live */}
        {hasWeekly && (
          <section>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.16em] text-orange-500">
                  <Zap size={13} /> Bi-weekly & monthly rotations
                </p>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight">
                  Active scheduled challenges
                </h2>
              </div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Challenge points roll into the global board at month-end
              </p>
            </div>

            <div className={`grid gap-5 ${bothWeekly ? "sm:grid-cols-2" : "grid-cols-1"}`}>
              {weekly.standard && (
                <div className="flex flex-col justify-between rounded-[2rem] border-2 border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-500/60">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                        Bi-Weekly Pick · Beginner / Mid
                      </span>
                      <span className="font-mono text-[11px] font-bold text-slate-400">
                        {weekly.standard.cycle.weekKey}
                      </span>
                    </div>

                    <Link
                      href={`/challenges/${weekly.standard.challenge.slug}`}
                      className="mt-4 block text-xl font-extrabold tracking-tight hover:text-orange-500"
                    >
                      {weekly.standard.challenge.title}
                    </Link>
                    <p className="mt-2 line-clamp-3 text-sm text-slate-500 dark:text-slate-400">
                      {weekly.standard.challenge.description}
                    </p>
                    <p className="mt-3 inline-flex rounded-xl bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {weekly.standard.challenge.material} ·{" "}
                      {Number(weekly.standard.challenge.targetMassG)} g · ±
                      {Number(weekly.standard.challenge.tolerancePct)}%
                    </p>
                    <WeeklyBoardPreview
                      entries={weekly.standard.leaderboard}
                      track="standard"
                    />
                  </div>

                  <Link
                    href={`/challenges/${weekly.standard.challenge.slug}`}
                    className="mt-5 inline-flex w-fit rounded-2xl border-b-4 border-orange-700 bg-orange-500 px-6 py-3 text-xs font-extrabold uppercase tracking-wide text-white transition hover:bg-orange-400 active:translate-y-0.5 active:border-b-0"
                  >
                    Start challenge →
                  </Link>
                </div>
              )}

              {weekly.difficult && (
                <div className="flex flex-col justify-between rounded-[2rem] border-2 border-rose-300/70 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-rose-400 dark:border-rose-900/60 dark:bg-slate-900">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex rounded-full bg-rose-500/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-rose-700 dark:text-rose-300">
                        Monthly Difficult · 1.5× Points
                      </span>
                      <span className="font-mono text-[11px] font-bold text-slate-400">
                        {weekly.difficult.cycle.weekKey}
                      </span>
                    </div>
                    <p className="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                      Standalone tough drawing for confident CAD modellers.
                    </p>

                    <Link
                      href={`/challenges/${weekly.difficult.challenge.slug}`}
                      className="mt-2 block text-xl font-extrabold tracking-tight hover:text-rose-500"
                    >
                      {weekly.difficult.challenge.title}
                    </Link>
                    <p className="mt-2 line-clamp-3 text-sm text-slate-500 dark:text-slate-400">
                      {weekly.difficult.challenge.description}
                    </p>
                    <p className="mt-3 inline-flex rounded-xl bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {weekly.difficult.challenge.material} ·{" "}
                      {Number(weekly.difficult.challenge.targetMassG)} g · ±
                      {Number(weekly.difficult.challenge.tolerancePct)}%
                    </p>
                    <WeeklyBoardPreview
                      entries={weekly.difficult.leaderboard}
                      track="difficult"
                    />
                  </div>

                  <Link
                    href={`/challenges/${weekly.difficult.challenge.slug}`}
                    className="mt-5 inline-flex w-fit rounded-2xl border-b-4 border-rose-800 bg-rose-600 px-6 py-3 text-xs font-extrabold uppercase tracking-wide text-white transition hover:bg-rose-500 active:translate-y-0.5 active:border-b-0"
                  >
                    Try Difficult →
                  </Link>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Evergreen / Open Practice Challenges */}
        {standalone.length > 0 && (
          <section>
            <div className="mb-4 flex items-center gap-2">
              <Sparkles size={18} className="text-orange-500" />
              <h2 className="text-xl font-extrabold tracking-tight">
                Open challenges
              </h2>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              {standalone.map((c) => (
                <Link
                  key={c.id}
                  href={`/challenges/${c.slug}`}
                  className="group flex flex-col justify-between rounded-[2rem] border-2 border-slate-200/80 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:border-orange-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-orange-500/60"
                >
                  <div>
                    <span
                      className={`inline-flex rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide ${difficultyStyle[c.difficulty] ?? difficultyStyle.beginner}`}
                    >
                      {c.difficulty}
                    </span>
                    <h3 className="mt-4 text-xl font-extrabold tracking-tight group-hover:text-orange-500">
                      {c.title}
                    </h3>
                    <p className="mt-2 line-clamp-3 text-sm text-slate-500 dark:text-slate-400">
                      {c.description}
                    </p>
                  </div>
                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                      {c.material} ·{" "}
                      {c.randomiseTarget
                        ? "random target"
                        : `${Number(c.targetMassG)} g`}
                    </span>
                    <span className="rounded-xl bg-orange-500/10 px-3 py-1 text-xs font-extrabold text-orange-600 group-hover:bg-orange-500 group-hover:text-white dark:text-orange-400">
                      Start →
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {!hasWeekly && standalone.length === 0 && (
          <div className="rounded-[2rem] border-2 border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-lg font-extrabold">New challenges coming soon</p>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              While we line up the next timed challenge, jump into the 17-level Zero to Hero track and keep your streak going.
            </p>
            <Link
              href="/journey"
              className="mt-5 inline-flex rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-6 py-3 text-xs font-extrabold uppercase tracking-wide text-white transition hover:bg-emerald-400"
            >
              Go to Zero to Hero →
            </Link>
          </div>
        )}
      </div>

      {/* Global Leaderboard Sidebar */}
      <aside className="flex flex-col gap-4">
        <div className="rounded-[2rem] border-2 border-slate-200/80 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-orange-500/15 text-orange-500">
                <Trophy size={16} />
              </span>
              <h2 className="font-extrabold tracking-tight">Overall standings</h2>
            </div>
            <span className="rounded-full bg-orange-500/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-orange-600 dark:text-orange-400">
              Global
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Scheduled challenge points roll in at the end of every month.
          </p>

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
                  <span className="w-7 text-center font-mono text-sm font-extrabold text-orange-500">
                    {rankBadge(entry.rank)}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-sm font-bold">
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
                  <span className="text-right text-sm font-extrabold tabular-nums">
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

            {Array.from({ length: openSpots }).map((_, idx) => {
              const spotRank = global.length + idx + 1;
              return (
                <li
                  key={`open-${spotRank}`}
                  className="flex items-center justify-between gap-3 py-2.5 text-xs text-slate-400 dark:text-slate-500"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-7 text-center font-mono font-bold opacity-60">
                      #{spotRank}
                    </span>
                    <span className="italic">Open spot — could be yours</span>
                  </div>
                  <span className="rounded-full border border-dashed border-slate-300 px-2 py-0.5 text-[10px] font-semibold dark:border-slate-700">
                    Open
                  </span>
                </li>
              );
            })}
          </ol>

          <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <Link
              href="/gallery/submit"
              className="flex-1 rounded-xl border-b-2 border-slate-300 bg-slate-100 px-3 py-2 text-center text-xs font-extrabold text-slate-700 transition hover:border-orange-600 hover:bg-orange-500 hover:text-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-orange-500"
            >
              + Submit design
            </Link>
            <Link
              href="/journey"
              className="flex-1 rounded-xl border-b-2 border-emerald-700 bg-emerald-500 px-3 py-2 text-center text-xs font-extrabold text-white transition hover:bg-emerald-400"
            >
              Zero to Hero
            </Link>
          </div>
        </div>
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
        {/* Sleek, grounded dark-slate hero with crisp orange accent */}
        <div className="rounded-[2rem] border-2 border-slate-800 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-7 text-white shadow-lg sm:p-9">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/20 px-3.5 py-1 text-xs font-extrabold uppercase tracking-[0.16em] text-orange-300">
            <Zap size={13} /> Timed CAD Challenges
          </span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-5xl">
            Modelling challenges
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-300 sm:text-base">
            Pick a drawing, beat the clock, and hit the target mass. Sign in to
            record your verified times on the leaderboard.
          </p>
        </div>

        <ChallengesWelcomePopup />
        <Suspense fallback={<ListLoading />}>
          <ChallengeList />
        </Suspense>
      </div>
    </main>
  );
}
