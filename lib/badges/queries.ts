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
  type AttemptRecord,
} from "@/lib/challenges/leaderboard";
import { getGlobalLeaderboard } from "@/lib/challenges/queries";
import {
  computeConsecutiveMonthStreak,
  countDistinctTools,
  evaluateBuilderProfile,
  type BuilderBadgeProfile,
} from "./index";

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
