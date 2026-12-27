#!/usr/bin/env python3
"""
Axion Labs — Apply the Duolingo-inspired, vibrant, informal UI concept
across BOTH the Challenges section and the Community Gallery section.

Run from the root of your `axion_labs` repository:
    python3 install_challenges_gallery_vibe.py
"""

from pathlib import Path
import sys

ROOT = Path.cwd()
FILES: dict[str, str] = {}

# ---------------------------------------------------------------------------
# 1. app/challenges/page.tsx — Duolingo-style Challenges Hub
# ---------------------------------------------------------------------------
FILES["app/challenges/page.tsx"] = r'''import Link from "next/link";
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
import { formatElapsed, type LeaderboardEntry } from "@/lib/challenges/leaderboard";
import { pointsForWeeklyRank, type WeeklyTrack } from "@/lib/challenges/weekly";

export const metadata = {
  title: "Modelling Challenges | Axion Labs",
  description:
    "Race the clock on weekly CAD sprints, climb the weekly board, and stack points on the global standings!",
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
        Board&apos;s wide open — drop the first verified run to grab 🥇 #1!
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
              {pointsForWeeklyRank(entry.rank, track)} pts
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
        {/* Zero to Hero Warm-up Banner */}
        <div className="relative overflow-hidden rounded-3xl border-2 border-emerald-400/60 bg-gradient-to-r from-emerald-500 via-teal-500 to-orange-500 p-[2px] shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[22px] bg-white px-6 py-5 dark:bg-slate-900">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.18em] text-emerald-600 dark:text-emerald-400">
                <Flame size={14} className="fill-orange-500 text-orange-500" />
                Zero to Hero
              </p>
              <p className="mt-1 text-base font-extrabold tracking-tight">
                Wanna warm up before racing the clock?
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                17 bite-sized levels, unlock one at a time, and keep your daily streak burning!
              </p>
            </div>
            <Link
              href="/journey"
              className="inline-flex items-center rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wide text-white transition hover:bg-emerald-400 active:translate-y-0.5 active:border-b-0"
            >
              Start Journey →
            </Link>
          </div>
        </div>

        {/* Automated Weekly Challenges — ONLY rendered when calibrated challenges are live */}
        {hasWeekly && (
          <section>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.18em] text-orange-500">
                  <Zap size={13} /> Fresh drops every Monday
                </p>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight">
                  This week&apos;s sprints
                </h2>
              </div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Weekly points hit the global board at month-end
              </p>
            </div>

            <div className={`grid gap-5 ${bothWeekly ? "sm:grid-cols-2" : "grid-cols-1"}`}>
              {weekly.standard && (
                <div className="flex flex-col justify-between rounded-[2rem] border-2 border-emerald-300/70 bg-white p-6 shadow-md transition hover:-translate-y-0.5 dark:border-emerald-700/50 dark:bg-slate-900">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                        ⚡ Weekly Pick · Beginner / Mid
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
                    Let&apos;s race →
                  </Link>
                </div>
              )}

              {weekly.difficult && (
                <div className="flex flex-col justify-between rounded-[2rem] border-2 border-rose-400/70 bg-white p-6 shadow-md transition hover:-translate-y-0.5 dark:border-rose-700/50 dark:bg-slate-900">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex rounded-full bg-rose-500/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-rose-700 dark:text-rose-300">
                        🔥 Boss Track · 1.5× Points
                      </span>
                      <span className="font-mono text-[11px] font-bold text-slate-400">
                        {weekly.difficult.cycle.weekKey}
                      </span>
                    </div>
                    <p className="mt-2 text-xs font-semibold text-rose-600/80 dark:text-rose-400/90">
                      Feeling confident? This one&apos;s for the heavy hitters.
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
                    Take on the Boss →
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
                Open CAD sprints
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
                      Race →
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {!hasWeekly && standalone.length === 0 && (
          <div className="rounded-[2rem] border-2 border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-lg font-extrabold">New sprints dropping soon 👀</p>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              While we prep the next timed drop, jump into the 17-level Zero to Hero track and keep your streak alive!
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
            Weekly challenge points roll in at the end of every month.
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
                    <span className="italic">Open spot — could be you</span>
                  </div>
                  <span className="rounded-full border border-dashed border-slate-300 px-2 py-0.5 text-[10px] font-semibold dark:border-slate-700">
                    Up for grabs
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
              + Gallery design
            </Link>
            <Link
              href="/journey"
              className="flex-1 rounded-xl border-b-2 border-emerald-700 bg-emerald-500 px-3 py-2 text-center text-xs font-extrabold text-white transition hover:bg-emerald-400"
            >
              🔥 Zero to Hero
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
        {/* Vibrant Duolingo-style Hero Header */}
        <div className="rounded-[2rem] bg-gradient-to-r from-orange-500 via-amber-500 to-rose-500 p-7 text-white shadow-lg sm:p-9">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3.5 py-1 text-xs font-extrabold uppercase tracking-[0.18em] backdrop-blur">
            <Zap size={13} /> Timed CAD Arena
          </span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-5xl">
            Modelling challenges
          </h1>
          <p className="mt-2 max-w-2xl text-sm font-medium text-orange-50 sm:text-base">
            Beat the clock, nail the target mass, and flex on the leaderboard.
            Sign in to lock in your verified times!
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
'''

# ---------------------------------------------------------------------------
# 2. app/challenges/[slug]/page.tsx — Duolingo-style Challenge Detail Page
# ---------------------------------------------------------------------------
FILES["app/challenges/[slug]/page.tsx"] = r'''import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { and, eq } from "drizzle-orm";
import { Zap } from "lucide-react";
import { db } from "@/db";
import { challengesTable } from "@/db/schema";
import Headers from "@/app/components/Headers";
import ShareButton from "@/app/components/ShareButton";
import ChallengeAttempt from "@/app/components/challenges/ChallengeAttempt";
import ChallengeDrawing from "@/app/components/challenges/ChallengeDrawing";
import { InfoPopover } from "@/app/components/challenges/ChallengeExplainer";
import LeaderboardTable from "@/app/components/challenges/LeaderboardTable";
import { getChallengeLeaderboardWithRanks } from "@/lib/badges/queries";
import { publicUrl } from "@/lib/gallery/keys";

const diffPill: Record<string, string> = {
  beginner: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  intermediate: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  advanced: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
};

async function ChallengeContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const [challenge] = await db
    .select()
    .from(challengesTable)
    .where(
      and(eq(challengesTable.slug, slug), eq(challengesTable.isActive, true)),
    )
    .limit(1);
  if (!challenge) notFound();

  const entries = await getChallengeLeaderboardWithRanks(challenge.id, "all");

  return (
    <div className="mx-auto max-w-7xl px-6 pb-24 pt-8">
      <Link
        href="/challenges"
        className="inline-flex items-center gap-1 rounded-full bg-white px-4 py-1.5 text-xs font-extrabold text-slate-600 shadow-sm transition hover:text-orange-500 dark:bg-slate-900 dark:text-slate-300"
      >
        ← All challenges
      </Link>

      <div className="mt-5 rounded-[2rem] border-2 border-slate-200/80 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider ${diffPill[challenge.difficulty] ?? diffPill.beginner}`}
          >
            <Zap size={12} /> {challenge.difficulty}
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {challenge.material} · {Number(challenge.densityGCm3)} g/cm³
          </span>
          <InfoPopover
            label="Explain material density calculation"
            title="Mass = Volume × Density"
            body={`Set your CAD units to millimetres and export a closed (watertight) STL. We compute volume in cm³ and multiply by ${Number(challenge.densityGCm3)} g/cm³ to check if you hit within ±${Number(challenge.tolerancePct)}% of target mass.`}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              {challenge.title}
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
              {challenge.description}
            </p>
          </div>
          <ShareButton
            title={`${challenge.title} — Axion Labs CAD Challenge`}
            text={challenge.description}
            path={`/challenges/${challenge.slug}`}
            label="Share sprint"
          />
        </div>
      </div>

      <ChallengeDrawing
        title={challenge.title}
        slug={challenge.slug}
        material={challenge.material}
        drawingUrl={challenge.drawingSvgKey ? publicUrl(challenge.drawingSvgKey) : undefined}
      />

      <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1fr_380px]">
        <ChallengeAttempt
          slug={challenge.slug}
          material={challenge.material}
          targetMassG={Number(challenge.targetMassG)}
          tolerancePct={Number(challenge.tolerancePct)}
          randomiseTarget={challenge.randomiseTarget}
        />
        <LeaderboardTable slug={challenge.slug} initialEntries={entries} />
      </div>
    </div>
  );
}

export default function ChallengePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Suspense fallback={null}>
        <Headers />
      </Suspense>
      <Suspense
        fallback={
          <div className="mx-auto h-96 max-w-7xl animate-pulse px-6 pt-12">
            <div className="h-full rounded-3xl bg-white dark:bg-slate-900" />
          </div>
        }
      >
        <ChallengeContent params={params} />
      </Suspense>
    </main>
  );
}
'''

# ---------------------------------------------------------------------------
# 3. app/components/challenges/LeaderboardTable.tsx — Tactile Duolingo Board
# ---------------------------------------------------------------------------
FILES["app/components/challenges/LeaderboardTable.tsx"] = r'''"use client";

import { useState } from "react";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { InfoPopover } from "./ChallengeExplainer";
import type { LeaderboardEntry, LeaderboardPeriod } from "@/lib/challenges/leaderboard";
import type { BuilderLevel } from "@/lib/badges";
import { LevelPill } from "@/app/components/badges/BadgeShowcase";

type RankedEntry = LeaderboardEntry & { level: BuilderLevel | null };

function medal(rank: number) {
  if (rank === 1) return "🥇";
  if (rank === 2) return "🥈";
  if (rank === 3) return "🥉";
  return `#${rank}`;
}

export default function LeaderboardTable({
  slug,
  initialEntries,
}: {
  slug: string;
  initialEntries: RankedEntry[];
}) {
  const [period, setPeriod] = useState<LeaderboardPeriod>("all");
  const [monthEntries, setMonthEntries] = useState<RankedEntry[]>(initialEntries);
  const [loading, setLoading] = useState(false);

  const entries = period === "all" ? initialEntries : monthEntries;
  const openSpots = Math.max(0, 3 - entries.length);

  async function choose(next: LeaderboardPeriod) {
    if (next === period) return;
    setPeriod(next);
    if (next === "all") return;
    setLoading(true);
    try {
      const res = await fetch(`/api/challenges/${slug}/leaderboard?period=${next}`);
      if (res.ok) setMonthEntries((await res.json()).entries);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-[2rem] border-2 border-slate-200/80 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-orange-500/15 text-orange-500">
            <Trophy size={16} />
          </span>
          <h2 className="font-extrabold tracking-tight">Leaderboard</h2>
          <InfoPopover
            label="Explain challenge leaderboard rules"
            title="How rankings work"
            body="Fastest verified server time wins! Only your personal best counts. Ties break by earliest run, then tightest mass accuracy."
          />
        </div>
        <div className="flex rounded-2xl bg-slate-100 p-1 text-xs font-extrabold dark:bg-slate-800">
          {(["all", "month"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => choose(value)}
              className={`rounded-xl px-3 py-1.5 transition ${
                period === value
                  ? "bg-orange-500 text-white shadow-sm"
                  : "text-slate-600 hover:text-orange-500 dark:text-slate-300"
              }`}
            >
              {value === "all" ? "All time" : "This month"}
            </button>
          ))}
        </div>
      </div>

      <ol className={`divide-y divide-slate-100 dark:divide-slate-800 ${loading ? "opacity-50" : ""}`}>
        {entries.map((entry) => {
          const userId = entry.participantKey.startsWith("u:")
            ? entry.participantKey.slice(2)
            : null;
          return (
            <li key={entry.attemptId} className="flex items-center gap-3.5 py-3">
              <span className="w-8 text-center font-mono text-sm font-extrabold text-orange-500">
                {medal(entry.rank)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
                  {userId ? (
                    <Link href={`/creators/${userId}`} className="hover:text-orange-500">
                      {entry.displayName}
                    </Link>
                  ) : (
                    entry.displayName
                  )}
                  {entry.level && <LevelPill level={entry.level} compact />}
                </div>
                <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>{entry.massErrorPct.toFixed(2)}% off target</span>
                  {entry.isGuest && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold dark:bg-slate-800">
                      Guest
                    </span>
                  )}
                  {entry.reviewed && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-700 dark:text-emerald-300">
                      Verified
                      <InfoPopover
                        label="Explain Verified badge"
                        title="Moderator checked"
                        body="An Axion Labs moderator reviewed this screen recording and stamped it legit."
                        align="right"
                      />
                    </span>
                  )}
                </p>
              </div>
              <span className="font-mono text-sm font-extrabold tabular-nums">
                {entry.formattedTime}
              </span>
            </li>
          );
        })}

        {Array.from({ length: openSpots }).map((_, idx) => {
          const rank = entries.length + idx + 1;
          return (
            <li
              key={`podium-open-${rank}`}
              className="flex items-center justify-between gap-3 py-3 text-xs text-slate-400 dark:text-slate-500"
            >
              <div className="flex items-center gap-3.5">
                <span className="w-8 text-center font-mono text-sm font-bold opacity-65">
                  {medal(rank)}
                </span>
                <span className="italic">
                  {rank === 1
                    ? "No runs yet — claim the #1 time!"
                    : `Open podium spot #${rank}`}
                </span>
              </div>
              <span className="rounded-full border border-dashed border-slate-300 px-2 py-0.5 text-[10px] font-semibold dark:border-slate-700">
                Open
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
'''

# ---------------------------------------------------------------------------
# 4. app/gallery/page.tsx — Duolingo-style Community Gallery Hub
# ---------------------------------------------------------------------------
FILES["app/gallery/page.tsx"] = r'''import { Flame, Sparkles } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import Headers from "@/app/components/Headers";
import { listThemesWithPreview } from "@/lib/gallery/queries";
import { monthLabel } from "@/lib/gallery/keys";

export const metadata = {
  title: "Community Gallery | Axion Labs",
  description:
    "Check out what the Axion Labs crew builds every month — spin the 3D models, drop your renders, and get inspired!",
};

async function ThemeGrid() {
  await connection();
  const themes = await listThemesWithPreview();
  if (themes.length === 0) {
    return (
      <div className="mt-10 rounded-[2rem] border-2 border-slate-200 bg-white p-10 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <p className="text-lg font-extrabold">First theme dropping soon! 👀</p>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Hang tight — fresh monthly build prompts are right around the corner.
        </p>
      </div>
    );
  }
  const totalDesigns = themes.reduce((sum, t) => sum + t.count, 0);
  const openCount = themes.filter((t) => t.submissionsOpen).length;

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center gap-3 text-xs font-extrabold">
        <span className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-slate-200 bg-white px-4 py-2 text-slate-700 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
          <Sparkles size={14} className="text-orange-500" />
          {totalDesigns} published {totalDesigns === 1 ? "build" : "builds"}
        </span>
        {openCount > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-500/15 px-4 py-2 text-emerald-700 dark:text-emerald-300">
            <Flame size={14} className="fill-orange-500 text-orange-500" />
            {openCount} {openCount === 1 ? "theme" : "themes"} open right now!
          </span>
        )}
      </div>

      <div
        id="themes"
        className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
      >
        {themes.map((t) => (
          <Link
            key={t.id}
            href={`/gallery/${t.slug}`}
            className={`group flex flex-col overflow-hidden rounded-[2rem] border-2 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg dark:bg-slate-900 ${
              t.submissionsOpen
                ? "border-orange-300/80 hover:border-orange-500 dark:border-orange-700/60"
                : "border-slate-200/80 hover:border-orange-400 dark:border-slate-800"
            }`}
          >
            <div className="relative aspect-[16/10] overflow-hidden bg-slate-200 dark:bg-slate-800">
              {t.thumbnailUrl ? (
                <Image
                  src={t.thumbnailUrl}
                  alt={`${t.title} theme thumbnail`}
                  fill
                  unoptimized
                  sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                  className="object-cover transition duration-300 group-hover:scale-105"
                />
              ) : t.covers.length === 0 ? (
                <div className="grid h-full w-full place-items-center text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Be the first to drop a build!
                </div>
              ) : (
                <div className="grid h-full grid-cols-2 grid-rows-2 gap-0.5">
                  {t.covers.map((url, i) => (
                    <div
                      key={url}
                      className={`relative overflow-hidden ${t.covers.length === 1 ? "col-span-2 row-span-2" : t.covers.length === 3 && i === 0 ? "row-span-2" : ""}`}
                    >
                      <Image
                        src={url}
                        alt=""
                        fill
                        unoptimized
                        sizes="33vw"
                        className="object-cover"
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="absolute left-3 top-3 flex flex-wrap gap-2">
                <span className="rounded-full bg-slate-950/80 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white backdrop-blur">
                  {monthLabel(t.monthKey)}
                </span>
                {t.submissionsOpen && (
                  <span className="rounded-full bg-emerald-500 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white shadow">
                    🔥 Open
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-1 flex-col p-5">
              <h2 className="text-xl font-extrabold tracking-tight group-hover:text-orange-500">
                {t.title}
              </h2>
              <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                {t.description}
              </p>
              <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-xs font-bold text-slate-600 dark:text-slate-300">
                <span>
                  {t.count} {t.count === 1 ? "build" : "builds"}
                </span>
                <span className="rounded-xl bg-slate-100 px-3 py-1 text-orange-600 transition group-hover:bg-orange-500 group-hover:text-white dark:bg-slate-800 dark:text-orange-400">
                  Explore →
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}

export default function GalleryPage() {
  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Suspense fallback={null}>
        <Headers />
      </Suspense>
      <div className="mx-auto max-w-7xl px-6 pb-24 pt-8">
        {/* Vibrant Duolingo-style Gallery Hero */}
        <div className="flex flex-col justify-between gap-6 rounded-[2rem] bg-gradient-to-r from-violet-600 via-fuchsia-600 to-orange-500 p-7 text-white shadow-lg sm:flex-row sm:items-end sm:p-9">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3.5 py-1 text-xs font-extrabold uppercase tracking-[0.18em] backdrop-blur">
              🎨 Community Showcase
            </span>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-5xl">
              Community gallery
            </h1>
            <p className="mt-2 max-w-2xl text-sm font-medium text-white/90 sm:text-base">
              New build prompt every month! Spin the 3D models, check out wild
              renders, and flex what you&apos;ve been cooking up.
            </p>
          </div>
          <Link
            href="/gallery/submit"
            className="inline-flex w-fit shrink-0 items-center rounded-2xl border-b-4 border-lime-700 bg-lime-400 px-6 py-3.5 text-sm font-extrabold uppercase tracking-wide text-slate-950 transition hover:bg-lime-300 active:translate-y-0.5 active:border-b-0"
          >
            Drop your build →
          </Link>
        </div>

        <Suspense
          fallback={
            <div className="mt-12 grid animate-pulse gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-72 rounded-3xl bg-white dark:bg-slate-900"
                />
              ))}
            </div>
          }
        >
          <ThemeGrid />
        </Suspense>
      </div>
    </main>
  );
}
'''

# ---------------------------------------------------------------------------
# 5. app/gallery/[themeSlug]/page.tsx — Duolingo-style Theme Page
# ---------------------------------------------------------------------------
FILES["app/gallery/[themeSlug]/page.tsx"] = r'''import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Flame, Sparkles } from "lucide-react";
import Headers from "@/app/components/Headers";
import ShareButton from "@/app/components/ShareButton";
import SubmissionCard from "@/app/components/gallery/SubmissionCard";
import { monthLabel } from "@/lib/gallery/keys";
import {
  getAdjacentThemes,
  getThemeBySlug,
  listThemeSubmissions,
} from "@/lib/gallery/queries";

async function ThemeContent({
  params,
}: {
  params: Promise<{ themeSlug: string }>;
}) {
  const { themeSlug } = await params;
  const theme = await getThemeBySlug(themeSlug);
  if (!theme) notFound();
  const [submissions, { older, newer }] = await Promise.all([
    listThemeSubmissions(theme.id),
    getAdjacentThemes(theme.monthKey),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-6 pb-24 pt-8">
      <Link
        href="/gallery"
        className="inline-flex items-center gap-1 rounded-full bg-white px-4 py-1.5 text-xs font-extrabold text-slate-600 shadow-sm transition hover:text-orange-500 dark:bg-slate-900 dark:text-slate-300"
      >
        ← All themes
      </Link>

      <div className="mt-5 rounded-[2rem] border-2 border-slate-200/80 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-full bg-orange-500/15 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-orange-600 dark:text-orange-400">
            {monthLabel(theme.monthKey)}
          </span>
          {theme.submissionsOpen && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
              <Flame size={12} className="fill-orange-500 text-orange-500" />
              Submissions open!
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <Sparkles size={12} /> {submissions.length}{" "}
            {submissions.length === 1 ? "build" : "builds"}
          </span>
        </div>

        <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
          {theme.title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-400">
          {theme.description}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {theme.submissionsOpen && (
            <Link
              href="/gallery/submit"
              className="inline-flex rounded-2xl border-b-4 border-orange-700 bg-orange-500 px-6 py-3 text-xs font-extrabold uppercase tracking-wide text-white transition hover:bg-orange-400 active:translate-y-0.5 active:border-b-0"
            >
              Drop your build →
            </Link>
          )}
          <ShareButton
            title={`${monthLabel(theme.monthKey)}: ${theme.title} — Axion Labs`}
            text={theme.description}
            path={`/gallery/${theme.slug}`}
            label="Share theme"
          />
        </div>
      </div>

      {submissions.length === 0 ? (
        <div className="mt-10 rounded-[2rem] border-2 border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-lg font-extrabold">First spot is wide open! 🚀</p>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Nobody&apos;s posted for this theme yet — drop your render or 3D model and kick it off!
          </p>
          {theme.submissionsOpen && (
            <Link
              href="/gallery/submit"
              className="mt-5 inline-flex rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-6 py-3 text-xs font-extrabold uppercase tracking-wide text-white transition hover:bg-emerald-400"
            >
              Be the first to submit →
            </Link>
          )}
        </div>
      ) : (
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {submissions.map((s) => (
            <SubmissionCard key={s.id} themeSlug={theme.slug} {...s} />
          ))}
        </div>
      )}

      <nav className="mt-14 flex justify-between gap-4 text-xs font-extrabold uppercase tracking-wide">
        {older ? (
          <Link
            href={`/gallery/${older.slug}`}
            className="rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 transition hover:border-orange-500 hover:text-orange-500 dark:border-slate-800 dark:bg-slate-900"
          >
            ← {monthLabel(older.monthKey)}
          </Link>
        ) : (
          <span />
        )}
        {newer ? (
          <Link
            href={`/gallery/${newer.slug}`}
            className="rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 transition hover:border-orange-500 hover:text-orange-500 dark:border-slate-800 dark:bg-slate-900"
          >
            {monthLabel(newer.monthKey)} →
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </div>
  );
}

export default function ThemePage({
  params,
}: {
  params: Promise<{ themeSlug: string }>;
}) {
  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Suspense fallback={null}>
        <Headers />
      </Suspense>
      <Suspense
        fallback={
          <div className="mx-auto h-96 max-w-7xl animate-pulse px-6 pt-12">
            <div className="h-full rounded-3xl bg-white dark:bg-slate-900" />
          </div>
        }
      >
        <ThemeContent params={params} />
      </Suspense>
    </main>
  );
}
'''

# ---------------------------------------------------------------------------
# 6. app/gallery/submit/page.tsx — Duolingo-style Submit Page
# ---------------------------------------------------------------------------
FILES["app/gallery/submit/page.tsx"] = r'''import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import Headers from "@/app/components/Headers";
import SubmitForm from "@/app/components/gallery/SubmitForm";
import { getAuth } from "@/lib/auth/server";
import { monthLabel } from "@/lib/gallery/keys";
import { listOpenThemes } from "@/lib/gallery/queries";

export const metadata = {
  title: "Drop Your Build | Axion Labs",
  robots: { index: false, follow: false },
};

async function SubmitContent() {
  await connection();
  const { data } = await getAuth().getSession();

  if (!data?.session?.userId) {
    return (
      <div className="mt-8 rounded-[2rem] border-2 border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-xl font-extrabold">Sign in to drop your build 🚀</h2>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Quick sign-in so your renders and 3D models show up under your profile!
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/auth/signin?next=/gallery/submit"
            className="rounded-2xl border-b-4 border-orange-700 bg-orange-500 px-6 py-3 text-xs font-extrabold uppercase tracking-wide text-white transition hover:bg-orange-400 active:translate-y-0.5 active:border-b-0"
          >
            Sign in →
          </Link>
          <Link
            href="/auth/signup?next=/gallery/submit"
            className="rounded-2xl border-2 border-slate-200 px-6 py-3 text-xs font-extrabold uppercase tracking-wide transition hover:border-orange-500 hover:text-orange-500 dark:border-slate-700"
          >
            Create account
          </Link>
        </div>
      </div>
    );
  }

  const themes = await listOpenThemes();
  if (themes.length === 0) {
    return (
      <div className="mt-8 rounded-[2rem] border-2 border-slate-200 bg-white p-7 text-sm text-slate-600 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        No theme is open right this second —{" "}
        <Link href="/gallery" className="font-extrabold text-orange-500 hover:underline">
          check out the gallery
        </Link>{" "}
        while we get the next prompt ready!
      </div>
    );
  }

  return (
    <div className="mt-8">
      <SubmitForm
        themes={themes.map((t) => ({
          id: t.id,
          slug: t.slug,
          title: t.title,
          label: monthLabel(t.monthKey),
        }))}
      />
    </div>
  );
}

export default function SubmitPage() {
  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Suspense fallback={null}>
        <Headers />
      </Suspense>
      <div className="mx-auto max-w-2xl px-6 pb-24 pt-8">
        <Link
          href="/gallery"
          className="inline-flex items-center gap-1 rounded-full bg-white px-4 py-1.5 text-xs font-extrabold text-slate-600 shadow-sm transition hover:text-orange-500 dark:bg-slate-900 dark:text-slate-300"
        >
          ← Back to Gallery
        </Link>
        <h1 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl">
          ✨ Show off your build!
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Drop your renders and optional 3D model for this month&apos;s theme.
          We&apos;ll give it a quick look and put it live!
        </p>
        <Suspense fallback={<div className="mt-8 h-96 animate-pulse rounded-3xl bg-white dark:bg-slate-900" />}>
          <SubmitContent />
        </Suspense>
      </div>
    </main>
  );
}
'''

# ---------------------------------------------------------------------------
# 7. app/components/gallery/SubmissionCard.tsx — Tactile Duolingo Card
# ---------------------------------------------------------------------------
FILES["app/components/gallery/SubmissionCard.tsx"] = r'''import { Heart } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export type CardProps = {
  id: string;
  themeSlug: string;
  title: string;
  creatorName: string;
  creatorId: string | null;
  coverUrl: string;
  hasModel: boolean;
  featured: boolean;
  likeCount?: number;
};

export default function SubmissionCard({
  id,
  themeSlug,
  title,
  creatorName,
  creatorId,
  coverUrl,
  hasModel,
  featured,
  likeCount = 0,
}: CardProps) {
  return (
    <article
      className={`group overflow-hidden rounded-[1.75rem] border-2 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg dark:bg-slate-900 ${
        featured
          ? "border-orange-400/80 dark:border-orange-500/60"
          : "border-slate-200/80 hover:border-orange-400 dark:border-slate-800"
      }`}
    >
      <Link href={`/gallery/${themeSlug}/${id}`} className="block">
        <div className="relative aspect-[4/3] overflow-hidden bg-slate-200 dark:bg-slate-800">
          {/* unoptimized: images are pre-resized in the browser and served from R2 */}
          <Image
            src={coverUrl}
            alt={title}
            fill
            unoptimized
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition duration-300 group-hover:scale-105"
          />
          <div className="absolute left-3 top-3 flex gap-2">
            {featured && (
              <span className="rounded-full bg-orange-500 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white shadow">
                ⭐ Featured
              </span>
            )}
            {hasModel && (
              <span className="rounded-full bg-slate-950/80 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white backdrop-blur">
                🧊 3D
              </span>
            )}
          </div>
        </div>
      </Link>
      <div className="p-4">
        <Link
          href={`/gallery/${themeSlug}/${id}`}
          className="block truncate text-base font-extrabold tracking-tight group-hover:text-orange-500"
        >
          {title}
        </Link>
        <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <p className="min-w-0 truncate font-medium">
            by{" "}
            {creatorId ? (
              <Link href={`/creators/${creatorId}`} className="font-bold hover:text-orange-500">
                {creatorName}
              </Link>
            ) : (
              <span className="font-bold">{creatorName}</span>
            )}
          </p>
          <span
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-bold tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-200"
            aria-label={`${likeCount} ${likeCount === 1 ? "like" : "likes"}`}
          >
            <Heart
              size={12}
              aria-hidden="true"
              className={likeCount > 0 ? "fill-orange-500 text-orange-500" : "text-slate-400"}
            />
            {likeCount}
          </span>
        </div>
      </div>
    </article>
  );
}
'''


def main() -> None:
    if not (ROOT / "package.json").exists() or not (ROOT / "app").exists():
        print("Error: run this script from the root of your axion_labs repository.", file=sys.stderr)
        sys.exit(1)

    for rel_path, content in FILES.items():
        target = ROOT / rel_path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding="utf-8")
        print(f"Updated {rel_path}")

    print(f"\nDone! Updated {len(FILES)} files.")
    print("Next: run `npm run lint && npm run build` to verify everything compiles cleanly.")


if __name__ == "__main__":
    main()
