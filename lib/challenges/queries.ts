import "server-only";
import { and, eq, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import {
  attemptsTable,
  challengesTable,
  gallerySubmissionsTable,
  userInNeonAuth,
} from "@/db/schema";
import {
  buildGlobalLeaderboard,
  buildLeaderboard,
  type AttemptRecord,
  type GallerySubmissionRecord,
  type LeaderboardPeriod,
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

async function verifiedRecords(challengeId?: string) {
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
      ),
    );
  return rows.map((row) => toRecord(row.attempt));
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
  const [attempts, gallerySubmissions] = await Promise.all([
    verifiedRecords(),
    publishedGalleryRecords(),
  ]);
  return buildGlobalLeaderboard(attempts, { period, gallerySubmissions });
}
