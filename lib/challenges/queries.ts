import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { attemptsTable } from "@/db/schema";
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
    participantKey: row.userId ? `u:${row.userId}` : `g:${row.guestToken}`,
    displayName: row.displayName,
    isGuest: !row.userId,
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
  const rows = await db
    .select()
    .from(attemptsTable)
    .where(
      challengeId
        ? and(eq(attemptsTable.status, "verified"), eq(attemptsTable.challengeId, challengeId))
        : eq(attemptsTable.status, "verified"),
    );
  return rows.map(toRecord);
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
