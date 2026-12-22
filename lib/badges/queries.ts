import "server-only";
import { and, eq, inArray, isNotNull, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  attemptsTable,
  challengesTable,
  galleryCommentsTable,
  galleryLikesTable,
  gallerySubmissionsTable,
  galleryThemesTable,
  ordersTable,
  quoteRequestsTable,
} from "@/db/schema";
import { INVALIDATING_FLAGS } from "@/lib/challenges/constants";
import {
  buildLeaderboard,
  isEligible,
  type AttemptRecord,
} from "@/lib/challenges/leaderboard";
import { getChallengeLeaderboard, getGlobalLeaderboard } from "@/lib/challenges/queries";
import type { LeaderboardPeriod } from "@/lib/challenges/leaderboard";
import {
  computeConsecutiveMonthStreak,
  countDistinctTools,
  evaluateBuilderProfile,
  evaluateRank,
  type BuilderLevel,
  type BuilderBadgeProfile,
} from "./index";

/** Resolve ranks for a leaderboard in batches using the same rank evaluator as profiles. */
export async function getLeaderboardRankLevels(
  entries: readonly { participantKey: string; points: number }[],
): Promise<Map<string, BuilderLevel>> {
  const ids = [...new Set(entries.filter((entry) => entry.participantKey.startsWith("u:"))
    .map((entry) => entry.participantKey.slice(2)))];
  const levels = new Map<string, BuilderLevel>();
  const gallery = ids.length ? await db.select({
    userId: gallerySubmissionsTable.userId,
    themeId: gallerySubmissionsTable.themeId,
    featured: gallerySubmissionsTable.featured,
  }).from(gallerySubmissionsTable).where(and(
    inArray(gallerySubmissionsTable.userId, ids),
    eq(gallerySubmissionsTable.status, "published"),
  )) : [];
  const attempts = ids.length ? await db.select({ attempt: attemptsTable })
    .from(attemptsTable).innerJoin(challengesTable, eq(attemptsTable.challengeId, challengesTable.id))
    .where(and(eq(attemptsTable.status, "verified"), eq(challengesTable.isActive, true))) : [];
  const boards = new Map<string, AttemptRecord[]>();
  const challengesByUser = new Map<string, Set<string>>();
  for (const { attempt } of attempts) {
    const record = toAttemptRecord(attempt);
    if (!isEligible(record)) continue;
    const board = boards.get(record.challengeId) ?? [];
    board.push(record);
    boards.set(record.challengeId, board);
    const challenges = challengesByUser.get(record.participantKey) ?? new Set<string>();
    challenges.add(record.challengeId);
    challengesByUser.set(record.participantKey, challenges);
  }
  const podiums = new Map<string, { podium: number; first: number }>();
  for (const records of boards.values()) {
    for (const entry of buildLeaderboard(records, { period: "all" })) {
      if (entry.rank > 3) continue;
      const count = podiums.get(entry.participantKey) ?? { podium: 0, first: 0 };
      count.podium += 1;
      if (entry.rank === 1) count.first += 1;
      podiums.set(entry.participantKey, count);
    }
  }
  for (const entry of entries) {
    const userId = entry.participantKey.startsWith("u:") ? entry.participantKey.slice(2) : null;
    const designs = userId ? gallery.filter((row) => row.userId === userId) : [];
    const themes = new Set(designs.map((row) => row.themeId));
    const challenges = challengesByUser.get(entry.participantKey)?.size ?? 0;
    const finishes = podiums.get(entry.participantKey);
    levels.set(entry.participantKey, evaluateRank({
      points: entry.points,
      publishedDesignsCount: designs.length,
      publishedSubmissionsCount: designs.length,
      qualifyingThemeCount: themes.size + challenges,
      featuredSubmissionsCount: designs.filter((row) => row.featured).length,
      podiumCount: finishes?.podium ?? 0,
      firstPlaceCount: finishes?.first ?? 0,
      legendVerified: false,
    }));
  }
  return levels;
}

export async function getChallengeLeaderboardWithRanks(challengeId: string, period: LeaderboardPeriod) {
  const [entries, standings] = await Promise.all([
    getChallengeLeaderboard(challengeId, period),
    getGlobalLeaderboard("all"),
  ]);
  const keys = new Set(entries.map((entry) => entry.participantKey));
  const levels = await getLeaderboardRankLevels(standings.filter((entry) => keys.has(entry.participantKey)));
  return entries.map((entry) => ({ ...entry, level: levels.get(entry.participantKey) ?? null }));
}

function toUtcMonthKey(date: Date | null | undefined): string | null {
  if (!date) return null;
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function toAttemptRecord(row: typeof attemptsTable.$inferSelect): AttemptRecord {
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

/**
 * Computes a user's full progression level and unlocked/locked badges
 * directly from existing database tables (no extra schema migration needed).
 */
export async function getUserBadgeProfile(
  userId: string,
): Promise<BuilderBadgeProfile> {
  const participantKey = `u:${userId}`;

  const [
    globalBoard,
    userAttemptRows,
    allVerifiedActiveRows,
    publishedSubmissions,
    commentStats,
    paidOrdersRow,
    quoteRequestsRow,
  ] = await Promise.all([
    getGlobalLeaderboard("all"),
    db
      .select({
        attempt: attemptsTable,
        difficulty: challengesTable.difficulty,
        randomiseTarget: challengesTable.randomiseTarget,
      })
      .from(attemptsTable)
      .innerJoin(challengesTable, eq(attemptsTable.challengeId, challengesTable.id))
      .where(
        and(
          eq(attemptsTable.userId, userId),
          eq(attemptsTable.status, "verified"),
          eq(attemptsTable.massValid, true),
          isNotNull(attemptsTable.elapsedMs),
          ne(attemptsTable.reviewStatus, "rejected"),
          eq(challengesTable.isActive, true),
        ),
      ),
    db
      .select({ attempt: attemptsTable })
      .from(attemptsTable)
      .innerJoin(challengesTable, eq(attemptsTable.challengeId, challengesTable.id))
      .where(
        and(
          eq(attemptsTable.status, "verified"),
          eq(challengesTable.isActive, true),
        ),
      ),
    db
      .select({
        id: gallerySubmissionsTable.id,
        themeId: gallerySubmissionsTable.themeId,
        featured: gallerySubmissionsTable.featured,
        modelKey: gallerySubmissionsTable.modelKey,
        tools: gallerySubmissionsTable.tools,
        publishedAt: gallerySubmissionsTable.publishedAt,
        createdAt: gallerySubmissionsTable.createdAt,
        monthKey: galleryThemesTable.monthKey,
      })
      .from(gallerySubmissionsTable)
      .innerJoin(
        galleryThemesTable,
        eq(gallerySubmissionsTable.themeId, galleryThemesTable.id),
      )
      .where(
        and(
          eq(gallerySubmissionsTable.userId, userId),
          eq(gallerySubmissionsTable.status, "published"),
        ),
      ),
    db
      .select({
        total: sql<number>`count(*)::int`,
        replies: sql<number>`count(${galleryCommentsTable.parentId})::int`,
      })
      .from(galleryCommentsTable)
      .where(eq(galleryCommentsTable.userId, userId)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(ordersTable)
      .where(
        and(eq(ordersTable.userId, userId), eq(ordersTable.status, "paid")),
      ),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(quoteRequestsTable)
      .where(eq(quoteRequestsTable.userId, userId)),
  ]);

  const submissionIds = publishedSubmissions.map((s) => s.id);
  let totalLikesReceived = 0;
  if (submissionIds.length > 0) {
    const [likesRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(galleryLikesTable)
      .where(inArray(galleryLikesTable.submissionId, submissionIds));
    totalLikesReceived = likesRow?.count ?? 0;
  }

  // Filter eligible user attempts (matching leaderboard eligibility)
  const eligibleUserAttempts = userAttemptRows.filter(({ attempt }) => {
    if (attempt.elapsedMs === null || attempt.elapsedMs <= 0) return false;
    const hasInvalidatingFlag = attempt.flags.some((f) =>
      INVALIDATING_FLAGS.includes(f.type),
    );
    return !hasInvalidatingFlag || attempt.reviewStatus === "approved";
  });

  // Per-challenge rankings for #1 and Top 3 badges
  const byChallenge = new Map<string, AttemptRecord[]>();
  for (const row of allVerifiedActiveRows) {
    const rec = toAttemptRecord(row.attempt);
    const list = byChallenge.get(rec.challengeId) ?? [];
    list.push(rec);
    byChallenge.set(rec.challengeId, list);
  }

  let firstPlaceCount = 0;
  let podiumCount = 0;
  for (const list of byChallenge.values()) {
    const board = buildLeaderboard(list, { period: "all" });
    const entry = board.find((item) => item.participantKey === participantKey);
    if (!entry) continue;
    if (entry.rank === 1) firstPlaceCount += 1;
    if (entry.rank <= 3) podiumCount += 1;
  }

  const verifiedChallengeIds = new Set<string>();
  const cleanChallengeIds = new Set<string>();
  const challengeMonths = new Set<string>();
  let bestMassErrorPct: number | null = null;
  let hasApprovedVideo = false;
  let hasRandomisedChallenge = false;
  let hasAdvancedChallenge = false;

  for (const { attempt, difficulty, randomiseTarget } of eligibleUserAttempts) {
    verifiedChallengeIds.add(attempt.challengeId);
    const hasAnyFlag = attempt.flags.length > 0;
    if (!hasAnyFlag) {
      cleanChallengeIds.add(attempt.challengeId);
      if (attempt.reviewStatus === "approved") {
        hasApprovedVideo = true;
      }
    }
    if (attempt.massErrorPct !== null) {
      const err = Math.abs(Number(attempt.massErrorPct));
      if (Number.isFinite(err) && (bestMassErrorPct === null || err < bestMassErrorPct)) {
        bestMassErrorPct = err;
      }
    }
    if (randomiseTarget) hasRandomisedChallenge = true;
    if (difficulty.toLowerCase() === "advanced") hasAdvancedChallenge = true;

    const mk = toUtcMonthKey(attempt.submittedAt ?? attempt.createdAt);
    if (mk) challengeMonths.add(mk);
  }

  const galleryMonths = new Set<string>();
  for (const sub of publishedSubmissions) {
    const mk = toUtcMonthKey(sub.publishedAt ?? sub.createdAt);
    if (mk) galleryMonths.add(mk);
  }

  const hasDualThreatMonth = [...challengeMonths].some((m) =>
    galleryMonths.has(m),
  );

  const standing = globalBoard.find(
    (entry) => entry.participantKey === participantKey,
  );

  return evaluateBuilderProfile({
    points: standing?.points ?? 0,
    globalRank: standing?.rank ?? null,
    verifiedChallengesCount: verifiedChallengeIds.size,
    cleanVerifiedChallengesCount: cleanChallengeIds.size,
    firstPlaceCount,
    podiumCount,
    bestMassErrorPct,
    hasApprovedVideo,
    hasRandomisedChallenge,
    hasAdvancedChallenge,
    publishedSubmissionsCount: publishedSubmissions.length,
    // Published gallery submissions are the repository's persisted design records.
    publishedDesignsCount: new Set(publishedSubmissions.map((s) => s.id)).size,
    // Each distinct gallery theme or verified challenge is one participation.
    qualifyingThemeCount: new Set(publishedSubmissions.map((s) => s.themeId)).size + verifiedChallengeIds.size,
    featuredSubmissionsCount: publishedSubmissions.filter((s) => s.featured).length,
    interactiveModelCount: publishedSubmissions.filter((s) => Boolean(s.modelKey))
      .length,
    consecutiveThemeMonths: computeConsecutiveMonthStreak(
      publishedSubmissions.map((s) => s.monthKey),
    ),
    totalLikesReceived,
    distinctToolsCount: countDistinctTools(
      publishedSubmissions.map((s) => s.tools),
    ),
    commentsPostedCount: commentStats[0]?.total ?? 0,
    repliesPostedCount: commentStats[0]?.replies ?? 0,
    paidOrdersCount: paidOrdersRow[0]?.count ?? 0,
    quoteRequestsCount: quoteRequestsRow[0]?.count ?? 0,
    hasDualThreatMonth,
  });
}
