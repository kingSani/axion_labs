import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  challengesTable,
  journeyProgressTable,
  userStreaksTable,
} from "@/db/schema";
import { publicUrl } from "@/lib/gallery/keys";
import {
  computeJourneyUnlockState,
  computeStreakUpdate,
  effectiveCurrentStreak,
  toUtcDateKey,
  type StreakState,
} from "./logic";

export async function getUserStreak(userId: string | null): Promise<{
  currentStreak: number;
  longestStreak: number;
  lastActivityDate: string | null;
}> {
  if (!userId) {
    return { currentStreak: 0, longestStreak: 0, lastActivityDate: null };
  }
  const [row] = await db
    .select()
    .from(userStreaksTable)
    .where(eq(userStreaksTable.userId, userId))
    .limit(1);

  if (!row) {
    return { currentStreak: 0, longestStreak: 0, lastActivityDate: null };
  }
  return {
    currentStreak: effectiveCurrentStreak(row),
    longestStreak: row.longestStreak,
    lastActivityDate: row.lastActivityDate,
  };
}

/**
 * Records a verified modelling activity for `userId` and returns their updated
 * daily streak. Safe to call multiple times on the same day.
 */
export async function recordDailyStreakActivity(
  userId: string,
  now: Date = new Date(),
): Promise<StreakState> {
  const today = toUtcDateKey(now);
  const [existing] = await db
    .select()
    .from(userStreaksTable)
    .where(eq(userStreaksTable.userId, userId))
    .limit(1);

  const next = computeStreakUpdate(existing, today);

  await db
    .insert(userStreaksTable)
    .values({
      userId,
      currentStreak: next.currentStreak,
      longestStreak: next.longestStreak,
      lastActivityDate: next.lastActivityDate,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: userStreaksTable.userId,
      set: {
        currentStreak: next.currentStreak,
        longestStreak: next.longestStreak,
        lastActivityDate: next.lastActivityDate,
        updatedAt: now,
      },
    });

  return next;
}

export async function getJourneyRoadmap(userId: string | null) {
  const [levels, progressRows, streak] = await Promise.all([
    db
      .select()
      .from(challengesTable)
      .where(eq(challengesTable.mode, "journey"))
      .orderBy(asc(challengesTable.journeyLevel)),
    userId
      ? db
          .select()
          .from(journeyProgressTable)
          .where(eq(journeyProgressTable.userId, userId))
      : Promise.resolve([]),
    getUserStreak(userId),
  ]);

  const progressByLevel = new Map(progressRows.map((row) => [row.level, row]));
  const mapped = levels
    .filter((row): row is typeof row & { journeyLevel: number } =>
      Number.isInteger(row.journeyLevel),
    )
    .map((row) => {
      const progress = progressByLevel.get(row.journeyLevel);
      return {
        id: row.id,
        slug: row.slug,
        level: row.journeyLevel,
        title: row.title,
        description: row.description,
        skillFocus: row.skillFocus,
        drawingNumber: row.drawingNumber,
        difficulty: row.difficulty,
        material: row.material,
        densityGCm3: Number(row.densityGCm3),
        targetMassG: Number(row.targetMassG),
        tolerancePct: Number(row.tolerancePct),
        calibrated: row.calibrated,
        drawingUrl: row.drawingSvgKey ? publicUrl(row.drawingSvgKey) : undefined,
        completedAt: progress?.completedAt ?? null,
        validationMode: progress?.validationMode ?? null,
      };
    });

  const state = computeJourneyUnlockState(
    mapped,
    progressRows.map((p) => p.level),
  );

  return { ...state, streak };
}
