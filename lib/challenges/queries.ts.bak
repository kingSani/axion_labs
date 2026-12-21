import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { attemptsTable, challengesTable } from "@/db/schema";
import {
  buildGlobalLeaderboard,
  buildLeaderboard,
  type AttemptRecord,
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

export async function getChallengeLeaderboard(
  challengeId: string,
  period: LeaderboardPeriod = "all",
) {
  return buildLeaderboard(await verifiedRecords(challengeId), { period });
}

export async function getGlobalLeaderboard(period: LeaderboardPeriod = "all") {
  return buildGlobalLeaderboard(await verifiedRecords(), { period });
}
