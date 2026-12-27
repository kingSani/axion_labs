import "server-only";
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

  // Only standalone ("challenge" mode) active challenges count live on the global
  // leaderboard. Weekly challenges accumulate in weekly_point_awards and roll
  // into the global leaderboard at the end of each month.
  const rows = await db
    .select({ attempt: attemptsTable })
    .from(attemptsTable)
    .innerJoin(challengesTable, eq(attemptsTable.challengeId, challengesTable.id))
    .where(
      and(
        eq(attemptsTable.status, "verified"),
        eq(challengesTable.isActive, true),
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
    .where(eq(weeklyCyclesTable.status, "active"))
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
