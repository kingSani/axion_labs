#!/usr/bin/env python3
"""
Axion Labs — Refine Challenges & Gallery UI + Landing Page Sections:
- Natural, friendly informal wording (no "builds" or cringe slang)
- Calmer, sleek dark-slate + crisp accent palette for Challenges & Gallery heroes
- Matching tactile Duolingo-style cards & chunky buttons on the Landing Page too

Run from the root of your `axion_labs` repository:
    python3 install_vibe_refinement.py
"""

from pathlib import Path
import sys

ROOT = Path.cwd()
FILES: dict[str, str] = {}

# ---------------------------------------------------------------------------
# 1. app/challenges/page.tsx — Calmer dark-slate hero, natural casual copy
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
                  <Zap size={13} /> New drawings every Monday
                </p>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight">
                  This week&apos;s challenges
                </h2>
              </div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Weekly points roll into the global board at month-end
              </p>
            </div>

            <div className={`grid gap-5 ${bothWeekly ? "sm:grid-cols-2" : "grid-cols-1"}`}>
              {weekly.standard && (
                <div className="flex flex-col justify-between rounded-[2rem] border-2 border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-500/60">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                        Weekly Pick · Beginner / Mid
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
                        Difficult Track · 1.5× Points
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
'''

# ---------------------------------------------------------------------------
# 2. app/gallery/page.tsx — Tasteful deep-slate hero, natural wording ("designs")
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
    "A new theme every month. Browse community designs, spin the 3D models, and share your own work.",
};

async function ThemeGrid() {
  await connection();
  const themes = await listThemesWithPreview();
  if (themes.length === 0) {
    return (
      <div className="mt-10 rounded-[2rem] border-2 border-slate-200 bg-white p-10 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <p className="text-lg font-extrabold">First theme coming soon</p>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Hang tight — new monthly design themes are on the way.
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
          {totalDesigns} published {totalDesigns === 1 ? "design" : "designs"}
        </span>
        {openCount > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-500/15 px-4 py-2 text-emerald-700 dark:text-emerald-300">
            <Flame size={14} className="fill-orange-500 text-orange-500" />
            {openCount} {openCount === 1 ? "theme" : "themes"} open for submissions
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
                  No designs yet — be the first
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
                    Open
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
                  {t.count} {t.count === 1 ? "design" : "designs"}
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
        {/* Sleek, grounded dark-slate gallery hero with warm accent */}
        <div className="flex flex-col justify-between gap-6 rounded-[2rem] border-2 border-slate-800 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-7 text-white shadow-lg sm:flex-row sm:items-end sm:p-9">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/20 px-3.5 py-1 text-xs font-extrabold uppercase tracking-[0.16em] text-orange-300">
              Community Showcase
            </span>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-5xl">
              Community gallery
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-300 sm:text-base">
              A new theme every month. Browse community designs, spin the 3D
              models, and share your own work.
            </p>
          </div>
          <Link
            href="/gallery/submit"
            className="inline-flex w-fit shrink-0 items-center rounded-2xl border-b-4 border-orange-700 bg-orange-500 px-6 py-3.5 text-sm font-extrabold uppercase tracking-wide text-white transition hover:bg-orange-400 active:translate-y-0.5 active:border-b-0"
          >
            Submit your design →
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
# 3. app/gallery/[themeSlug]/page.tsx — Clean, natural wording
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
              Submissions open
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <Sparkles size={12} /> {submissions.length}{" "}
            {submissions.length === 1 ? "design" : "designs"}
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
              Submit to this theme →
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
          <p className="text-lg font-extrabold">No designs published yet</p>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Be the first to share a render or 3D model for this theme.
          </p>
          {theme.submissionsOpen && (
            <Link
              href="/gallery/submit"
              className="mt-5 inline-flex rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-6 py-3 text-xs font-extrabold uppercase tracking-wide text-white transition hover:bg-emerald-400"
            >
              Submit first design →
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
# 4. app/gallery/submit/page.tsx — Clean, natural wording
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
  title: "Submit a design | Axion Labs",
  robots: { index: false, follow: false },
};

async function SubmitContent() {
  await connection();
  const { data } = await getAuth().getSession();

  if (!data?.session?.userId) {
    return (
      <div className="mt-8 rounded-[2rem] border-2 border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-xl font-extrabold">Sign in to submit your design</h2>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Sign in so your images and 3D models show up under your profile.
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
        No theme is accepting submissions right now —{" "}
        <Link href="/gallery" className="font-extrabold text-orange-500 hover:underline">
          browse the gallery
        </Link>{" "}
        while you wait for the next theme.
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
          Submit your design
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Share your renders and optional 3D model for this month&apos;s theme.
          A moderator reviews every entry before it goes live.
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
# 5. app/components/CommunitySection.tsx — Apply the exact same tactile UI &
#    natural informal copy to Challenges, Gallery, Zero to Hero, and Leaderboard
#    on the Landing Page!
# ---------------------------------------------------------------------------
FILES["app/components/CommunitySection.tsx"] = r'''import { Flame, Heart, LockOpen, Trophy, Zap } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { getLandingCommunityData } from "@/lib/community/queries";
import { LevelPill } from "@/app/components/badges/BadgeShowcase";

function medal(rank: number) {
  if (rank === 1) return "🥇";
  if (rank === 2) return "🥈";
  if (rank === 3) return "🥉";
  return `#${rank}`;
}

export default async function CommunitySection() {
  await connection();
  const { leaders, challenges, themes, events } =
    await getLandingCommunityData();

  const openLeaderSpots = Math.max(0, 5 - leaders.length);

  return (
    <>
      {/* 1. LIVE LEADERBOARD & EVENT BOARD */}
      <section id="live" className="bg-white px-6 py-24 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl">
          <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.2em] text-orange-500">
            Happening now
          </p>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h2 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
                Live community pulse
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600 dark:text-slate-400">
                Live CAD challenge standings, open monthly themes, and recent
                verified runs from engineers across Axion Labs.
              </p>
            </div>
            <Link
              href="/challenges"
              className="text-sm font-extrabold text-orange-500 hover:text-orange-600"
            >
              Full standings ↗
            </Link>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-12">
            {/* Live Leaderboard — balanced height even with few entries */}
            <div className="flex flex-col justify-between rounded-[2rem] border-2 border-slate-200 bg-slate-50 p-6 sm:p-8 lg:col-span-7 dark:border-slate-800 dark:bg-slate-950">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" />
                    <h3 className="text-lg font-extrabold tracking-tight">
                      Global Leaderboard
                    </h3>
                  </div>
                  <span className="text-xs font-semibold text-slate-500">
                    Challenges + Gallery points
                  </span>
                </div>

                <ol className="mt-5 divide-y divide-slate-200/70 dark:divide-slate-800">
                  {leaders.map((leader) => {
                    const details: string[] = [];
                    if (leader.challengesCompleted > 0) {
                      details.push(
                        `${leader.challengesCompleted} challenge${leader.challengesCompleted === 1 ? "" : "s"} verified`,
                      );
                    }
                    if (leader.gallerySubmissions > 0) {
                      details.push(
                        `${leader.gallerySubmissions} gallery ${leader.gallerySubmissions === 1 ? "design" : "designs"}`,
                      );
                    }
                    return (
                      <li
                        key={`${leader.rank}-${leader.displayName}`}
                        className="flex items-center justify-between gap-4 py-3.5"
                      >
                        <div className="flex min-w-0 items-center gap-3.5">
                          <span className="w-7 text-center font-mono text-sm font-extrabold text-orange-500">
                            {medal(leader.rank)}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              {leader.userId ? (
                                <Link
                                  href={`/creators/${leader.userId}`}
                                  className="block truncate text-sm font-bold hover:text-orange-500"
                                >
                                  {leader.displayName}
                                </Link>
                              ) : (
                                <span className="block truncate text-sm font-bold">
                                  {leader.displayName}
                                </span>
                              )}
                              {leader.level && <LevelPill level={leader.level} compact />}
                            </div>
                            <p className="text-xs text-slate-500">
                              {details.join(" · ") || "Community member"}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-sm font-extrabold tabular-nums">
                          {leader.points} pts
                        </span>
                      </li>
                    );
                  })}

                  {Array.from({ length: openLeaderSpots }).map((_, idx) => {
                    const rank = leaders.length + idx + 1;
                    return (
                      <li
                        key={`open-spot-${rank}`}
                        className="flex items-center justify-between gap-4 py-3.5 text-slate-400 dark:text-slate-500"
                      >
                        <div className="flex items-center gap-3.5">
                          <span className="w-7 text-center font-mono text-sm font-bold opacity-60">
                            #{rank}
                          </span>
                          <span className="text-xs italic">
                            {rank === 1
                              ? "Top spot is open — complete a challenge or submit a design"
                              : `Open Top-5 spot — claim #${rank}`}
                          </span>
                        </div>
                        <span className="rounded-full border border-dashed border-slate-300 px-2.5 py-0.5 text-[10px] font-semibold dark:border-slate-700">
                          Open
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  <b className="text-slate-900 dark:text-slate-100">Want your name up here?</b>{" "}
                  Submit a gallery design or join a weekly challenge.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/gallery/submit"
                    className="rounded-xl border-b-2 border-orange-700 bg-orange-500 px-3.5 py-1.5 text-xs font-extrabold text-white transition hover:bg-orange-400"
                  >
                    Submit design
                  </Link>
                  <Link
                    href="/challenges"
                    className="rounded-xl border-2 border-slate-200 px-3.5 py-1.5 text-xs font-bold transition hover:border-orange-500 hover:text-orange-500 dark:border-slate-700"
                  >
                    Challenges
                  </Link>
                </div>
              </div>
            </div>

            {/* Event Board */}
            <div className="rounded-[2rem] border-2 border-slate-200 bg-slate-50 p-6 sm:p-8 lg:col-span-5 dark:border-slate-800 dark:bg-slate-950">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-lg font-extrabold tracking-tight">
                  Event &amp; Activity Board
                </h3>
                <span className="rounded-full bg-orange-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-orange-600 dark:text-orange-400">
                  Live
                </span>
              </div>

              {events.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-500">
                  New community events and themes are coming soon.
                </p>
              ) : (
                <ul className="mt-5 space-y-3">
                  {events.map((event) => (
                    <li key={event.id}>
                      <Link
                        href={event.href}
                        className="block rounded-2xl border border-slate-200/80 bg-white p-4 transition hover:-translate-y-0.5 hover:border-orange-400 dark:border-slate-800 dark:bg-slate-900"
                      >
                        <span className="inline-block rounded-full bg-orange-500/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-orange-600 dark:text-orange-400">
                          {event.badge}
                        </span>
                        <p className="mt-2 text-sm font-bold">
                          {event.title}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {event.subtitle}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. ZERO TO HERO JOURNEY — LANDING SPOTLIGHT */}
      <section id="journey" className="mx-auto max-w-7xl px-6 py-20">
        <div className="relative overflow-hidden rounded-[2rem] border-2 border-emerald-400/50 bg-gradient-to-br from-emerald-600 via-teal-700 to-slate-900 p-8 text-white shadow-xl sm:p-12">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-extrabold uppercase tracking-[0.16em] text-lime-200 backdrop-blur">
                <Flame size={14} className="fill-orange-400 text-orange-300" />
                Zero to Hero · 17 Levels
              </span>
              <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
                Go from basic brackets to an Engine Piston.
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-7 text-emerald-50/90 sm:text-base">
                Start at Level 1, model the drawing in your CAD app, upload your
                STL, and unlock the next level. Keep your daily streak going and
                watch your skills grow one part at a time.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-4">
                <Link
                  href="/journey"
                  className="inline-flex items-center gap-2 rounded-2xl border-b-4 border-lime-700 bg-lime-400 px-7 py-3.5 text-sm font-extrabold uppercase tracking-wide text-slate-950 transition hover:bg-lime-300 active:translate-y-0.5 active:border-b-0"
                >
                  Start Level 1 Free →
                </Link>
                <span className="text-xs font-semibold text-emerald-100/90">
                  5 Beginner · 8 Mid · 4 Difficult
                </span>
              </div>
            </div>

            <div className="grid gap-3 lg:col-span-5">
              <div className="flex items-center gap-4 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-lime-400 font-mono text-base font-black text-slate-950 shadow">
                  01
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-lime-200">
                    Foundations · Lv 1–5
                  </p>
                  <p className="truncate text-sm font-bold">
                    Stepped L-Bracket → Split Shaft Clamp
                  </p>
                </div>
                <LockOpen size={18} className="shrink-0 text-lime-300" />
              </div>

              <div className="flex items-center gap-4 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-amber-400 font-mono text-base font-black text-slate-950 shadow">
                  06
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-amber-200">
                    Core Mechanical · Lv 6–13
                  </p>
                  <p className="truncate text-sm font-bold">
                    18-Tooth Spur Gear, Pipe Elbow &amp; Lofts
                  </p>
                </div>
                <Flame size={18} className="shrink-0 text-amber-300" />
              </div>

              <div className="flex items-center gap-4 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-rose-400 font-mono text-base font-black text-slate-950 shadow">
                  17
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-rose-200">
                    Mastery · Lv 14–17
                  </p>
                  <p className="truncate text-sm font-bold">
                    U-Manifold &amp; Full Engine Piston
                  </p>
                </div>
                <Trophy size={18} className="shrink-0 text-rose-200" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. FULL-SECTION MODELLING CHALLENGES (Duolingo-tactile cards, calm dark accent) */}
      {challenges.length > 0 && (
        <section id="challenges" className="mx-auto max-w-7xl px-6 pb-24 pt-4">
          <div className="flex flex-col justify-between gap-6 rounded-[2rem] border-2 border-slate-800 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-7 text-white shadow-lg md:flex-row md:items-end sm:p-9">
            <div>
              <p className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/20 px-3 py-1 text-xs font-extrabold uppercase tracking-[0.16em] text-orange-300">
                <Zap size={13} /> Timed CAD Challenges
              </p>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
                Modelling challenges
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
                Read the orthographic drawing, model the part to target mass, and
                submit your STL to climb the leaderboard.
              </p>
            </div>
            <Link
              href="/challenges"
              className="inline-flex w-fit shrink-0 rounded-2xl border-b-4 border-orange-700 bg-orange-500 px-6 py-3 text-xs font-extrabold uppercase tracking-wide text-white transition hover:bg-orange-400 active:translate-y-0.5 active:border-b-0"
            >
              All challenges →
            </Link>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {challenges.map((challenge) => (
              <Link
                key={challenge.id}
                href={`/challenges/${challenge.slug}`}
                className="group flex flex-col overflow-hidden rounded-[2rem] border-2 border-slate-200/80 bg-white shadow-sm transition hover:-translate-y-1 hover:border-orange-400 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                  {challenge.drawingUrl ? (
                    <Image
                      src={challenge.drawingUrl}
                      alt={`${challenge.title} orthographic drawing`}
                      fill
                      unoptimized
                      sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                      className="object-contain p-3 transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="grid h-full place-items-center text-xs font-mono uppercase tracking-widest text-slate-400">
                      CAD Drawing · {challenge.material}
                    </div>
                  )}
                  <span className="absolute left-3 top-3 rounded-full bg-slate-950/80 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white backdrop-blur">
                    {challenge.difficulty}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-6">
                  <h3 className="text-lg font-extrabold tracking-tight group-hover:text-orange-500">
                    {challenge.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                    {challenge.description}
                  </p>
                  <div className="mt-auto flex items-center justify-between pt-5 text-xs font-bold text-slate-500">
                    <span>{challenge.material}</span>
                    <span className="rounded-xl bg-orange-500/10 px-2.5 py-1 font-mono text-orange-600 dark:text-orange-400">
                      Target {Number(challenge.targetMassG).toFixed(0)} g
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 4. FULL-SECTION MONTHLY GALLERY THEMES (Tactile cards, clean wording) */}
      <section
        id="themes"
        className="bg-white px-6 py-24 dark:bg-slate-900/40"
      >
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col justify-between gap-6 rounded-[2rem] border-2 border-slate-200 bg-slate-50 p-7 md:flex-row md:items-end sm:p-9 dark:border-slate-800 dark:bg-slate-950">
            <div>
              <p className="inline-flex rounded-full bg-orange-500/15 px-3 py-1 text-xs font-extrabold uppercase tracking-[0.16em] text-orange-600 dark:text-orange-400">
                Community gallery
              </p>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
                Monthly design themes
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-400">
                A new theme every month. Browse community designs, spin the 3D
                models, and share your own work.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/gallery/submit"
                className="inline-flex rounded-2xl border-b-4 border-orange-700 bg-orange-500 px-6 py-3 text-xs font-extrabold uppercase tracking-wide text-white transition hover:bg-orange-400 active:translate-y-0.5 active:border-b-0"
              >
                Submit your design →
              </Link>
              <Link
                href="/gallery"
                className="inline-flex rounded-2xl border-2 border-slate-300 bg-white px-6 py-3 text-xs font-extrabold uppercase tracking-wide transition hover:border-orange-500 hover:text-orange-500 dark:border-slate-700 dark:bg-slate-900"
              >
                Explore gallery ↗
              </Link>
            </div>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {themes.map((theme) => (
              <Link
                key={theme.id}
                href={`/gallery/${theme.slug}`}
                className={`group flex flex-col overflow-hidden rounded-[2rem] border-2 bg-slate-50 shadow-sm transition hover:-translate-y-1 hover:shadow-lg dark:bg-slate-950 ${
                  theme.submissionsOpen
                    ? "border-orange-300/80 hover:border-orange-500 dark:border-orange-700/60"
                    : "border-slate-200/80 hover:border-orange-400 dark:border-slate-800"
                }`}
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-200 dark:bg-slate-800">
                  {theme.thumbnailUrl ? (
                    <Image
                      src={theme.thumbnailUrl}
                      alt={theme.title}
                      fill
                      unoptimized
                      sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                      className="object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="grid h-full place-items-center text-xs font-extrabold uppercase tracking-widest text-slate-400">
                      {theme.monthLabel}
                    </div>
                  )}
                  <div className="absolute left-3 top-3 flex gap-2">
                    <span className="rounded-full bg-slate-950/80 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white backdrop-blur">
                      {theme.monthLabel}
                    </span>
                    {theme.submissionsOpen && (
                      <span className="rounded-full bg-emerald-500 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white shadow">
                        Open
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-6">
                  <h3 className="text-lg font-extrabold tracking-tight group-hover:text-orange-500">
                    {theme.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                    {theme.description}
                  </p>
                  <div className="mt-auto flex items-center justify-between gap-2 pt-5 text-xs font-bold text-slate-500">
                    <span>
                      {theme.count} published{" "}
                      {theme.count === 1 ? "design" : "designs"} →
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 tabular-nums text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                      <Heart
                        size={12}
                        aria-hidden="true"
                        className={theme.likeCount > 0 ? "fill-orange-500 text-orange-500" : "text-slate-400"}
                      />
                      {theme.likeCount}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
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
