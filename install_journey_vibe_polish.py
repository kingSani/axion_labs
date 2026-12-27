#!/usr/bin/env python3
"""
Axion Labs — Zero to Hero Duolingo-style UI, Landing Page Spotlight,
Clean Calibrated-Only Weekly Challenges, and Smart Global Leaderboard Spacing.

Run from the root of your `axion_labs` repository:
    python3 install_journey_vibe_polish.py
"""

from pathlib import Path
import sys

ROOT = Path.cwd()

FILES: dict[str, str] = {}

# ---------------------------------------------------------------------------
# 1. lib/community/queries.ts — Never leak uncalibrated or journey drawings
#    into the landing page's timed Modelling Challenges list.
# ---------------------------------------------------------------------------
FILES["lib/community/queries.ts"] = r'''import "server-only";
import { and, desc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { attemptsTable, challengesTable, gallerySubmissionsTable, galleryThemesTable } from "@/db/schema";
import { getGlobalLeaderboard } from "@/lib/challenges/queries";
import { monthLabel, publicUrl } from "@/lib/gallery/keys";
import { listThemesWithPreview } from "@/lib/gallery/queries";
import { getLeaderboardRankLevels } from "@/lib/badges/queries";
import type { BuilderLevel } from "@/lib/badges";

export type LandingCommunityData = {
  leaders: {
    rank: number;
    displayName: string;
    points: number;
    challengesCompleted: number;
    gallerySubmissions: number;
    userId: string | null;
    level: BuilderLevel | null;
  }[];
  challenges: {
    id: string;
    slug: string;
    title: string;
    description: string;
    difficulty: string;
    material: string;
    targetMassG: string;
    drawingUrl: string | null;
  }[];
  themes: {
    id: string;
    slug: string;
    title: string;
    description: string;
    monthLabel: string;
    submissionsOpen: boolean;
    count: number;
    likeCount: number;
    thumbnailUrl: string | null;
    covers: string[];
  }[];
  events: {
    id: string;
    type: "theme" | "challenge" | "activity";
    badge: string;
    title: string;
    subtitle: string;
    href: string;
  }[];
};

export async function getLandingCommunityData(): Promise<LandingCommunityData> {
  const [themes, standings, activeChallenges, recentVerified] = await Promise.all([
    listThemesWithPreview(),
    getGlobalLeaderboard("all"),
    db
      .select()
      .from(challengesTable)
      .where(
        and(
          eq(challengesTable.isActive, true),
          eq(challengesTable.calibrated, true),
          ne(challengesTable.mode, "journey"),
        ),
      )
      .orderBy(desc(challengesTable.createdAt))
      .limit(6),
    db
      .select({
        id: attemptsTable.id,
        displayName: attemptsTable.displayName,
        challengeTitle: challengesTable.title,
        challengeSlug: challengesTable.slug,
      })
      .from(attemptsTable)
      .innerJoin(challengesTable, eq(attemptsTable.challengeId, challengesTable.id))
      .where(and(eq(attemptsTable.status, "verified"), eq(attemptsTable.massValid, true)))
      .orderBy(desc(attemptsTable.submittedAt))
      .limit(3),
  ]);
  const levels = await getLeaderboardRankLevels(standings.slice(0, 8));
  const formattedThemes = themes.slice(0, 6).map((t) => ({
    id: t.id,
    slug: t.slug,
    title: t.title,
    description: t.description,
    monthLabel: monthLabel(t.monthKey),
    submissionsOpen: t.submissionsOpen,
    count: t.count,
    likeCount: t.likeCount,
    thumbnailUrl: t.thumbnailUrl ?? t.covers[0] ?? null,
    covers: t.covers,
  }));
  const formattedChallenges = activeChallenges.map((c) => ({
    id: c.id,
    slug: c.slug,
    title: c.title,
    description: c.description,
    difficulty: c.difficulty,
    material: c.material,
    targetMassG: c.targetMassG,
    drawingUrl: c.drawingSvgKey ? publicUrl(c.drawingSvgKey) : null,
  }));
  const events: LandingCommunityData["events"] = [
    ...formattedThemes
      .filter((t) => t.submissionsOpen)
      .slice(0, 2)
      .map((t) => ({
        id: `theme-${t.id}`,
        type: "theme" as const,
        badge: "Submissions Open",
        title: `${t.monthLabel}: ${t.title}`,
        subtitle: `${t.count} published ${t.count === 1 ? "entry" : "entries"} · Share your render or 3D model`,
        href: `/gallery/${t.slug}`,
      })),
    ...formattedChallenges.slice(0, 2).map((c) => ({
      id: `challenge-${c.id}`,
      type: "challenge" as const,
      badge: "Live CAD Sprint",
      title: c.title,
      subtitle: `${c.difficulty} · ${c.material} · Target ${Number(c.targetMassG).toFixed(0)} g`,
      href: `/challenges/${c.slug}`,
    })),
    ...recentVerified.map((run) => ({
      id: `run-${run.id}`,
      type: "activity" as const,
      badge: "Verified Run",
      title: `${run.displayName} completed ${run.challengeTitle}`,
      subtitle: "Verified mass & screen recording",
      href: `/challenges/${run.challengeSlug}`,
    })),
  ];
  return {
    leaders: standings.slice(0, 8).map((entry) => ({
      rank: entry.rank,
      displayName: entry.displayName,
      points: entry.points,
      challengesCompleted: entry.challengesCompleted,
      gallerySubmissions: entry.gallerySubmissions,
      userId: entry.participantKey.startsWith("u:") ? entry.participantKey.slice(2) : null,
      level: levels.get(entry.participantKey) ?? null,
    })),
    challenges: formattedChallenges,
    themes: formattedThemes,
    events,
  };
}

export type CommunitySummary = {
  leaders: { rank: number; displayName: string; points: number; userId: string | null }[];
  featured: {
    id: string;
    title: string;
    creatorName: string;
    userId: string | null;
    coverUrl: string;
    href: string;
  } | null;
  theme: {
    title: string;
    monthLabel: string;
    count: number;
    submissionsOpen: boolean;
    href: string;
  } | null;
};

export async function getCommunitySummary(): Promise<CommunitySummary> {
  const [themes, standings, featuredRows] = await Promise.all([
    listThemesWithPreview(),
    getGlobalLeaderboard("all"),
    db
      .select({
        id: gallerySubmissionsTable.id,
        title: gallerySubmissionsTable.title,
        creatorName: gallerySubmissionsTable.creatorName,
        userId: gallerySubmissionsTable.userId,
        imageKeys: gallerySubmissionsTable.imageKeys,
        themeSlug: galleryThemesTable.slug,
      })
      .from(gallerySubmissionsTable)
      .innerJoin(galleryThemesTable, eq(gallerySubmissionsTable.themeId, galleryThemesTable.id))
      .where(eq(gallerySubmissionsTable.status, "published"))
      .orderBy(desc(gallerySubmissionsTable.featured), desc(gallerySubmissionsTable.publishedAt))
      .limit(1),
  ]);

  const activeTheme = themes.find((theme) => theme.submissionsOpen) ?? null;
  const featured = featuredRows[0] ?? null;

  return {
    leaders: standings.slice(0, 3).map((entry) => ({
      rank: entry.rank,
      displayName: entry.displayName,
      points: entry.points,
      userId: entry.participantKey.startsWith("u:")
        ? entry.participantKey.slice(2)
        : null,
    })),
    featured: featured
      ? {
          id: featured.id,
          title: featured.title,
          creatorName: featured.creatorName,
          userId: featured.userId,
          coverUrl: publicUrl(featured.imageKeys[0]),
          href: `/gallery/${featured.themeSlug}/${featured.id}`,
        }
      : null,
    theme: activeTheme
      ? {
          title: activeTheme.title,
          monthLabel: monthLabel(activeTheme.monthKey),
          count: activeTheme.count,
          submissionsOpen: activeTheme.submissionsOpen,
          href: `/gallery/${activeTheme.slug}`,
        }
      : null,
  };
}
'''

# ---------------------------------------------------------------------------
# 2. lib/challenges/queries.ts — Only return CALIBRATED active weekly challenges
# ---------------------------------------------------------------------------
FILES["lib/challenges/queries.ts"] = r'''import "server-only";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import {
  attemptsTable,
  challengesTable,
  gallerySubmissionsTable,
  userInNeonAuth,
  weeklyCyclesTable,
  weeklyPointAwardsTable,
} from "@/db/schema";
import {
  buildGlobalLeaderboard,
  buildLeaderboard,
  type AttemptRecord,
  type GallerySubmissionRecord,
  type LeaderboardPeriod,
  type ReleasedWeeklyAwardRecord,
} from "./leaderboard";
import { INVALIDATING_FLAGS } from "./constants";

function toRecord(row: typeof attemptsTable.$inferSelect): AttemptRecord {
  return {
    id: row.id,
    challengeId: row.challengeId,
    participantKey: row.userId
      ? `u:${row.userId}`
      : row.guestToken
        ? `g:${row.guestToken}`
        : `d:${row.id}`,
    displayName: row.displayName,
    isGuest: !row.userId && Boolean(row.guestToken),
    status: row.status as AttemptRecord["status"],
    massValid: row.massValid,
    elapsedMs: row.elapsedMs,
    submittedAt: row.submittedAt,
    massErrorPct: row.massErrorPct === null ? null : Number(row.massErrorPct),
    flagged: row.flags.some((f) => INVALIDATING_FLAGS.includes(f.type)),
    reviewStatus: row.reviewStatus as AttemptRecord["reviewStatus"],
  };
}

export async function verifiedRecords(challengeId?: string) {
  if (challengeId) {
    const rows = await db
      .select()
      .from(attemptsTable)
      .where(
        and(
          eq(attemptsTable.status, "verified"),
          eq(attemptsTable.challengeId, challengeId),
        ),
      );
    return rows.map(toRecord);
  }

  const rows = await db
    .select({ attempt: attemptsTable })
    .from(attemptsTable)
    .innerJoin(challengesTable, eq(attemptsTable.challengeId, challengesTable.id))
    .where(
      and(
        eq(attemptsTable.status, "verified"),
        eq(challengesTable.isActive, true),
        eq(challengesTable.calibrated, true),
        eq(challengesTable.mode, "challenge"),
      ),
    );
  return rows.map((row) => toRecord(row.attempt));
}

async function releasedWeeklyAwardRecords(): Promise<
  ReleasedWeeklyAwardRecord[]
> {
  const rows = await db
    .select()
    .from(weeklyPointAwardsTable)
    .where(eq(weeklyPointAwardsTable.releasedToGlobal, true));

  return rows.map((row) => ({
    participantKey: row.participantKey,
    displayName: row.displayName,
    isGuest: row.isGuest,
    points: row.points,
    elapsedMs: row.elapsedMs,
    releasedAt: row.releasedAt ?? row.createdAt,
  }));
}

async function publishedGalleryRecords(): Promise<GallerySubmissionRecord[]> {
  const rows = await db
    .select({
      id: gallerySubmissionsTable.id,
      userId: gallerySubmissionsTable.userId,
      creatorName: gallerySubmissionsTable.creatorName,
      userName: userInNeonAuth.name,
      featured: gallerySubmissionsTable.featured,
      publishedAt: gallerySubmissionsTable.publishedAt,
      createdAt: gallerySubmissionsTable.createdAt,
    })
    .from(gallerySubmissionsTable)
    .leftJoin(userInNeonAuth, eq(gallerySubmissionsTable.userId, userInNeonAuth.id))
    .where(
      and(
        eq(gallerySubmissionsTable.status, "published"),
        isNotNull(gallerySubmissionsTable.userId),
      ),
    );

  return rows
    .filter((row): row is typeof row & { userId: string } => Boolean(row.userId))
    .map((row) => ({
      id: row.id,
      userId: row.userId,
      creatorName: row.userName?.trim() || row.creatorName,
      featured: row.featured,
      publishedAt: row.publishedAt,
      createdAt: row.createdAt,
    }));
}

export async function getChallengeLeaderboard(
  challengeId: string,
  period: LeaderboardPeriod = "all",
) {
  return buildLeaderboard(await verifiedRecords(challengeId), { period });
}

export async function getGlobalLeaderboard(period: LeaderboardPeriod = "all") {
  const [attempts, gallerySubmissions, releasedWeeklyAwards] = await Promise.all([
    verifiedRecords(),
    publishedGalleryRecords(),
    releasedWeeklyAwardRecords(),
  ]);
  return buildGlobalLeaderboard(attempts, {
    period,
    gallerySubmissions,
    releasedWeeklyAwards,
  });
}

export async function getActiveWeeklyChallenges() {
  const rows = await db
    .select({
      cycle: weeklyCyclesTable,
      challenge: challengesTable,
    })
    .from(weeklyCyclesTable)
    .innerJoin(
      challengesTable,
      eq(weeklyCyclesTable.challengeId, challengesTable.id),
    )
    .where(
      and(
        eq(weeklyCyclesTable.status, "active"),
        eq(challengesTable.calibrated, true),
        eq(challengesTable.isActive, true),
      ),
    )
    .orderBy(desc(weeklyCyclesTable.startsAt));

  const enriched = await Promise.all(
    rows.map(async ({ cycle, challenge }) => {
      const allAttempts = await verifiedRecords(challenge.id);
      const inWindow = allAttempts.filter((a) => {
        if (!a.submittedAt) return false;
        const ts = new Date(a.submittedAt).getTime();
        return ts >= cycle.startsAt.getTime() && ts < cycle.endsAt.getTime();
      });
      const leaderboard = buildLeaderboard(inWindow, { period: "all" });
      return { cycle, challenge, leaderboard };
    }),
  );

  return {
    standard: enriched.find((item) => item.cycle.track === "standard") ?? null,
    difficult: enriched.find((item) => item.cycle.track === "difficult") ?? null,
  };
}
'''

# ---------------------------------------------------------------------------
# 3. app/challenges/page.tsx — Hide uncalibrated weekly tracks completely,
#    remove admin placeholder messages, and fill sparse Global Leaderboard gracefully.
# ---------------------------------------------------------------------------
FILES["app/challenges/page.tsx"] = r'''import Link from "next/link";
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
    "Race the clock on weekly CAD challenges, climb the weekly leaderboard, and stack points on the monthly global standings.",
};

const difficultyStyle: Record<string, string> = {
  beginner: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  intermediate: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  advanced: "bg-rose-500/15 text-rose-700 dark:text-rose-400",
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
      <p className="mt-4 rounded-2xl bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
        Board is wide open this week — drop the first verified run to grab #1!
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
    <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1fr_360px]">
      <div className="space-y-8">
        {/* Duolingo-style Zero to Hero Banner */}
        <div className="relative overflow-hidden rounded-3xl border-2 border-emerald-400/60 bg-gradient-to-r from-emerald-500 via-teal-500 to-orange-500 p-[2px] shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[22px] bg-white px-6 py-5 dark:bg-slate-900">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-emerald-600 dark:text-emerald-400">
                🔥 Zero to Hero
              </p>
              <p className="mt-1 text-base font-bold tracking-tight">
                New to CAD or wanna warm up first?
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                17 bite-sized levels, unlock one at a time, and keep your daily streak alive.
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
                <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-orange-500">
                  Fresh drops every Monday
                </p>
                <h2 className="mt-1 text-xl font-bold tracking-tight">
                  This week&apos;s challenges
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Weekly points hit the global board at month-end
              </p>
            </div>

            <div className={`grid gap-5 ${bothWeekly ? "sm:grid-cols-2" : "grid-cols-1"}`}>
              {weekly.standard && (
                <div className="flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                        Weekly Pick · Beginner / Mid
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {weekly.standard.cycle.weekKey}
                      </span>
                    </div>

                    <Link
                      href={`/challenges/${weekly.standard.challenge.slug}`}
                      className="mt-4 block text-lg font-bold tracking-tight hover:text-orange-500"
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
                  </div>

                  <Link
                    href={`/challenges/${weekly.standard.challenge.slug}`}
                    className="mt-5 inline-flex w-fit rounded-2xl border-b-4 border-orange-700 bg-orange-500 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wide text-white transition hover:bg-orange-400 active:translate-y-0.5 active:border-b-0"
                  >
                    Jump in →
                  </Link>
                </div>
              )}

              {weekly.difficult && (
                <div className="flex flex-col justify-between rounded-3xl border-2 border-rose-300/70 bg-white p-6 shadow-sm dark:border-rose-900/50 dark:bg-slate-900">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex rounded-full bg-rose-500/15 px-3 py-1 text-[11px] font-bold text-rose-700 dark:text-rose-400">
                        Boss Track · 1.5× Points
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {weekly.difficult.cycle.weekKey}
                      </span>
                    </div>
                    <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                      Feeling confident? This one&apos;s for the heavy hitters.
                    </p>

                    <Link
                      href={`/challenges/${weekly.difficult.challenge.slug}`}
                      className="mt-3 block text-lg font-bold tracking-tight hover:text-rose-500"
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
                  </div>

                  <Link
                    href={`/challenges/${weekly.difficult.challenge.slug}`}
                    className="mt-5 inline-flex w-fit rounded-2xl border-b-4 border-rose-800 bg-rose-600 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wide text-white transition hover:bg-rose-500 active:translate-y-0.5 active:border-b-0"
                  >
                    Take on the Boss →
                  </Link>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Evergreen / Standalone Challenges */}
        {standalone.length > 0 && (
          <section>
            <h2 className="mb-4 text-lg font-bold tracking-tight">
              Open challenges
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

        {!hasWeekly && standalone.length === 0 && (
          <div className="rounded-3xl bg-white p-8 text-center shadow-sm dark:bg-slate-900">
            <p className="text-base font-bold">New sprints dropping soon 👀</p>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              While we prep the next timed drop, jump into the 17-level Zero to Hero track and start your streak!
            </p>
            <Link
              href="/journey"
              className="mt-5 inline-flex rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wide text-white transition hover:bg-emerald-400"
            >
              Go to Zero to Hero →
            </Link>
          </div>
        )}
      </div>

      {/* Global Leaderboard Sidebar — compact, zero awkward whitespace */}
      <aside className="flex flex-col gap-4">
        <div className="rounded-3xl bg-white p-5 shadow-sm sm:p-6 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold tracking-tight">🏆 Overall standings</h2>
            <span className="rounded-full bg-orange-500/10 px-2.5 py-0.5 text-[10px] font-bold text-orange-600 dark:text-orange-400">
              Global
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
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
                  <span className="w-7 text-center font-mono text-sm font-bold text-orange-500">
                    #{entry.rank}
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
              className="flex-1 rounded-xl bg-slate-100 px-3 py-2 text-center text-xs font-semibold text-slate-700 transition hover:bg-orange-500 hover:text-white dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-orange-500"
            >
              + Gallery design
            </Link>
            <Link
              href="/journey"
              className="flex-1 rounded-xl bg-slate-100 px-3 py-2 text-center text-xs font-semibold text-slate-700 transition hover:bg-emerald-500 hover:text-white dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-emerald-500"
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
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          Modelling challenges
        </h1>
        <p className="mt-3 max-w-2xl text-slate-600 dark:text-slate-400">
          Beat the clock, nail the target mass, and flex on the weekly board.
          Sign in to lock in your runs.
        </p>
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
# 4. app/components/CommunitySection.tsx —
#    - Add exciting Duolingo-style Zero to Hero section directly on Landing Page!
#    - Fix Global Leaderboard empty space when entries < 5 (open contender spots
#      + bottom action strip pinned with flex-col justify-between).
#    - Hide Modelling Challenges block if no calibrated challenges are live.
# ---------------------------------------------------------------------------
FILES["app/components/CommunitySection.tsx"] = r'''import { Flame, Heart, LockOpen, Trophy } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { getLandingCommunityData } from "@/lib/community/queries";
import { LevelPill } from "@/app/components/badges/BadgeShowcase";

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
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-orange-500">
            Happening now
          </p>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl">
                Live community pulse
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600 dark:text-slate-400">
                Real-time CAD challenge standings, open design prompts, and
                verified builds from engineers across Axion Labs.
              </p>
            </div>
            <Link
              href="/challenges"
              className="text-sm font-semibold text-orange-500 hover:text-orange-600"
            >
              Full standings ↗
            </Link>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-12">
            {/* Live Leaderboard — balanced height even with few entries */}
            <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-slate-50 p-6 sm:p-8 lg:col-span-7 dark:border-slate-800 dark:bg-slate-950">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" />
                    <h3 className="text-lg font-semibold tracking-tight">
                      Global Leaderboard
                    </h3>
                  </div>
                  <span className="text-xs font-medium text-slate-500">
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
                          <span className="w-7 font-mono text-sm font-bold text-orange-500">
                            #{leader.rank}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              {leader.userId ? (
                                <Link
                                  href={`/creators/${leader.userId}`}
                                  className="block truncate text-sm font-semibold hover:text-orange-500"
                                >
                                  {leader.displayName}
                                </Link>
                              ) : (
                                <span className="block truncate text-sm font-semibold">
                                  {leader.displayName}
                                </span>
                              )}
                              {leader.level && <LevelPill level={leader.level} compact />}
                            </div>
                            <p className="text-xs text-slate-500">
                              {details.join(" · ") || "Community builder"}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-sm font-bold tabular-nums">
                          {leader.points} pts
                        </span>
                      </li>
                    );
                  })}

                  {/* Fill remaining Top-5 slots when board is still early so there's no awkward void */}
                  {Array.from({ length: openLeaderSpots }).map((_, idx) => {
                    const rank = leaders.length + idx + 1;
                    return (
                      <li
                        key={`open-spot-${rank}`}
                        className="flex items-center justify-between gap-4 py-3.5 text-slate-400 dark:text-slate-500"
                      >
                        <div className="flex items-center gap-3.5">
                          <span className="w-7 font-mono text-sm font-bold opacity-60">
                            #{rank}
                          </span>
                          <span className="text-xs italic">
                            {rank === 1
                              ? "Top spot is wide open — drop a build to claim #1"
                              : `Open Top-5 spot — jump in to claim #${rank}`}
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

              {/* Pinned bottom action strip keeps card visually grounded */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 dark:bg-slate-900">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  <b className="text-slate-900 dark:text-slate-100">Want your name up here?</b>{" "}
                  Post a gallery build or crush a weekly sprint.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/gallery/submit"
                    className="rounded-full bg-orange-500 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-orange-600"
                  >
                    Submit design
                  </Link>
                  <Link
                    href="/challenges"
                    className="rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-semibold transition hover:border-orange-500 hover:text-orange-500 dark:border-slate-700"
                  >
                    Challenges
                  </Link>
                </div>
              </div>
            </div>

            {/* Event Board */}
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-6 sm:p-8 lg:col-span-5 dark:border-slate-800 dark:bg-slate-950">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-lg font-semibold tracking-tight">
                  Event &amp; Activity Board
                </h3>
                <span className="rounded-full bg-orange-500/10 px-2.5 py-0.5 text-[11px] font-bold text-orange-500">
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
                        className="block rounded-2xl bg-white p-4 transition hover:ring-1 hover:ring-orange-500/50 dark:bg-slate-900"
                      >
                        <span className="inline-block rounded-full bg-orange-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-orange-500">
                          {event.badge}
                        </span>
                        <p className="mt-2 text-sm font-semibold">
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

      {/* 2. ZERO TO HERO JOURNEY — DUOLINGO-STYLE LANDING SPOTLIGHT */}
      <section id="journey" className="mx-auto max-w-7xl px-6 py-20">
        <div className="relative overflow-hidden rounded-[2rem] border-2 border-emerald-400/50 bg-gradient-to-br from-emerald-500 via-teal-600 to-slate-900 p-8 text-white shadow-xl sm:p-12">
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
                No boring textbooks. Pick up Level 1, model it in your favorite
                CAD app, drop your STL, and unlock the next drawing. Keep your
                daily streak burning and watch your skills level up fast.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-4">
                <Link
                  href="/journey"
                  className="inline-flex items-center gap-2 rounded-2xl border-b-4 border-lime-700 bg-lime-400 px-7 py-3.5 text-sm font-extrabold uppercase tracking-wide text-slate-950 transition hover:bg-lime-300 active:translate-y-0.5 active:border-b-0"
                >
                  Start Level 1 Free →
                </Link>
                <span className="text-xs font-semibold text-emerald-100/90">
                  5 Beginner · 8 Mid · 4 Boss levels
                </span>
              </div>
            </div>

            {/* Playful Duolingo-style Mini Path Preview */}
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
                    Final Boss · Lv 14–17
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

      {/* 3. FULL-SECTION MODELLING CHALLENGES (only when calibrated challenges exist) */}
      {challenges.length > 0 && (
        <section id="challenges" className="mx-auto max-w-7xl px-6 pb-24 pt-4">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-orange-500">
                Timed CAD sprints
              </p>
              <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl">
                Modelling challenges
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600 dark:text-slate-400">
                Read the orthographic drawing, model the part to target mass, and
                submit your STL to climb the global standings.
              </p>
            </div>
            <Link
              href="/challenges"
              className="inline-flex w-fit rounded-full bg-orange-500 px-6 py-3 text-sm font-semibold text-white transition hover:bg-orange-600"
            >
              All challenges ↗
            </Link>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {challenges.map((challenge) => (
              <Link
                key={challenge.id}
                href={`/challenges/${challenge.slug}`}
                className="group flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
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
                  <span className="absolute left-3 top-3 rounded-full bg-slate-900/80 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur">
                    {challenge.difficulty}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-6">
                  <h3 className="text-lg font-semibold tracking-tight group-hover:text-orange-500">
                    {challenge.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                    {challenge.description}
                  </p>
                  <div className="mt-auto flex items-center justify-between pt-5 text-xs font-semibold text-slate-500">
                    <span>{challenge.material}</span>
                    <span className="font-mono text-orange-500">
                      Target {Number(challenge.targetMassG).toFixed(0)} g
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 4. FULL-SECTION MONTHLY GALLERY THEMES */}
      <section
        id="themes"
        className="bg-white px-6 py-24 dark:bg-slate-900/40"
      >
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-orange-500">
                Community gallery
              </p>
              <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl">
                Monthly design themes
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600 dark:text-slate-400">
                Explore renders and interactive 3D models built around each
                month&apos;s prompt. Like, comment, and follow creators.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/gallery/submit"
                className="inline-flex rounded-full bg-orange-500 px-6 py-3 text-sm font-semibold text-white transition hover:bg-orange-600"
              >
                Submit your design
              </Link>
              <Link
                href="/gallery"
                className="inline-flex rounded-full border border-slate-200 px-6 py-3 text-sm font-semibold transition hover:border-orange-500 hover:text-orange-500 dark:border-slate-700"
              >
                Explore gallery ↗
              </Link>
            </div>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {themes.map((theme) => (
              <Link
                key={theme.id}
                href={`/gallery/${theme.slug}`}
                className="group flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-950"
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
                    <div className="grid h-full place-items-center text-xs font-semibold uppercase tracking-widest text-slate-400">
                      {theme.monthLabel}
                    </div>
                  )}
                  <div className="absolute left-3 top-3 flex gap-2">
                    <span className="rounded-full bg-slate-900/80 px-3 py-1 text-[10px] font-bold text-white backdrop-blur">
                      {theme.monthLabel}
                    </span>
                    {theme.submissionsOpen && (
                      <span className="rounded-full bg-orange-500 px-3 py-1 text-[10px] font-bold text-white">
                        Open
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-6">
                  <h3 className="text-lg font-semibold tracking-tight group-hover:text-orange-500">
                    {theme.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                    {theme.description}
                  </p>
                  <div className="mt-auto flex items-center justify-between gap-2 pt-5 text-xs font-semibold text-slate-500">
                    <span>
                      {theme.count} published{" "}
                      {theme.count === 1 ? "entry" : "entries"} →
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums text-slate-600 dark:text-slate-300">
                      <Heart
                        size={13}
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

# ---------------------------------------------------------------------------
# 5. app/journey/page.tsx — Duolingo-inspired, exciting, very informal,
#    and ONLY shows unlocked/completed drawings (zero locked-card overload!).
# ---------------------------------------------------------------------------
FILES["app/journey/page.tsx"] = r'''import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { CheckCircle2, Flame, Sparkles, Trophy, Zap } from "lucide-react";
import Headers from "@/app/components/Headers";
import { resolveParticipant } from "@/lib/challenges/identity";
import { getJourneyRoadmap } from "@/lib/journey/queries";

export const metadata = {
  title: "Zero to Hero CAD Journey | Axion Labs",
  description:
    "17 fun, bite-sized CAD levels from basic brackets to an Engine Piston. Unlock one level at a time and keep your daily streak burning!",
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
  const unlockedNow = roadmap.items.find((i) => i.status === "unlocked") ?? null;
  const completedItems = roadmap.items
    .filter((i) => i.status === "completed")
    .sort((a, b) => b.level - a.level);
  const lockedCount = roadmap.items.filter((i) => i.status === "locked").length;
  const allDone = roadmap.totalCount > 0 && roadmap.completedCount === roadmap.totalCount;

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
                  {roadmap.completedCount} of {roadmap.totalCount} levels crushed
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
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-lime-400 to-orange-500 transition-all duration-500"
              style={{ width: `${Math.max(roadmap.percentComplete, roadmap.completedCount > 0 ? 6 : 0)}%` }}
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
                Ready to flex on the community? Jump into the timed Weekly Challenges and claim the top spot.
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
        unlockedNow && (() => {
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
                  this one — knock out Level {unlockedNow.level} to see what&apos;s next!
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
'''

# ---------------------------------------------------------------------------
# 6. app/journey/[slug]/page.tsx — Fun, informal Duolingo energy
# ---------------------------------------------------------------------------
FILES["app/journey/[slug]/page.tsx"] = r'''import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import Headers from "@/app/components/Headers";
import ChallengeDrawing from "@/app/components/challenges/ChallengeDrawing";
import JourneySubmit from "@/app/components/journey/JourneySubmit";
import { resolveParticipant } from "@/lib/challenges/identity";
import { getJourneyRoadmap } from "@/lib/journey/queries";

async function JourneyLevelContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const participant = await resolveParticipant();
  const userId = participant.kind === "user" ? participant.userId : null;
  const roadmap = await getJourneyRoadmap(userId);

  const item = roadmap.items.find((entry) => entry.slug === slug);
  if (!item) notFound();

  const nextItem =
    roadmap.items.find((entry) => entry.level === item.level + 1) ?? null;

  return (
    <div className="mx-auto max-w-7xl px-6 pb-24 pt-8">
      <Link
        href="/journey"
        className="text-sm font-bold text-slate-500 hover:text-emerald-600 dark:text-slate-400"
      >
        ← Back to Zero to Hero
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <span className="rounded-full bg-emerald-500/15 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
          Level {item.level} of {roadmap.totalCount}
        </span>
        <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-bold capitalize text-slate-700 dark:bg-slate-800 dark:text-slate-300">
          {item.difficulty}
        </span>
        {item.drawingNumber && (
          <span className="font-mono text-xs font-bold text-slate-400">
            {item.drawingNumber}
          </span>
        )}
      </div>

      <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
        {item.title}
      </h1>
      <p className="mt-2 max-w-2xl text-slate-600 dark:text-slate-400">
        {item.description}
      </p>
      {item.skillFocus && (
        <p className="mt-2 text-sm font-bold text-orange-600 dark:text-orange-400">
          ✨ What you&apos;re practicing: {item.skillFocus}
        </p>
      )}

      {item.status === "locked" ? (
        <div className="mt-8 rounded-3xl border-2 border-amber-300 bg-amber-50 p-6 dark:border-amber-900/50 dark:bg-amber-950/20">
          <h2 className="text-lg font-extrabold">Hold up — Level {item.level} is still locked! 🔒</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Knock out Level {item.requiresLevel} first and this one opens right up.
          </p>
          <Link
            href="/journey"
            className="mt-4 inline-flex rounded-2xl border-b-4 border-orange-700 bg-orange-500 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wide text-white hover:bg-orange-400"
          >
            Take me to my current level →
          </Link>
        </div>
      ) : (
        <>
          <ChallengeDrawing
            title={item.title}
            slug={item.slug}
            material={item.material}
            drawingUrl={item.drawingUrl}
          />

          <div className="mt-8 max-w-3xl">
            <JourneySubmit
              slug={item.slug}
              level={item.level}
              material={item.material}
              calibrated={item.calibrated}
              targetMassG={item.targetMassG}
              tolerancePct={item.tolerancePct}
              alreadyCompleted={item.status === "completed"}
              nextSlug={nextItem?.slug ?? null}
              nextTitle={nextItem?.title ?? null}
            />
          </div>
        </>
      )}
    </div>
  );
}

export default function JourneyLevelPage({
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
        <JourneyLevelContent params={params} />
      </Suspense>
    </main>
  );
}
'''

# ---------------------------------------------------------------------------
# 7. app/components/journey/JourneySubmit.tsx — Playful Duolingo feedback
# ---------------------------------------------------------------------------
FILES["app/components/journey/JourneySubmit.tsx"] = r'''"use client";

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
