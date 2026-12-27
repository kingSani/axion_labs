// Pure automated weekly challenge scheduling & monthly rollup helpers.

import { pointsForRank } from "./leaderboard";

export type WeeklyTrack = "standard" | "difficult";

export type PoolCandidate = {
  id: string;
  slug: string;
  calibrated: boolean;
  lastScheduledAt: Date | string | null;
};

/** ISO-8601 week key in UTC, e.g. "2026-W52". */
export function getIsoWeekKey(date: Date = new Date()): string {
  const d = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  const dayNum = d.getUTCDay() || 7; // Mon=1 .. Sun=7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7,
  );
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

/** Calendar month key in UTC, e.g. "2026-12". */
export function getMonthKey(date: Date = new Date()): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

/**
 * Returns the Monday 00:00 UTC -> next Monday 00:00 UTC window containing `date`.
 * (Matches the Vercel Cron trigger on Sunday 23:00 UTC / Monday 00:00 WAT.)
 */
export function getWeekWindowUtc(date: Date = new Date()): {
  weekKey: string;
  monthKey: string;
  startsAt: Date;
  endsAt: Date;
} {
  const d = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  const dayNum = d.getUTCDay() || 7; // Mon=1 .. Sun=7
  const monday = new Date(d.getTime() - (dayNum - 1) * 86_400_000);
  const nextMonday = new Date(monday.getTime() + 7 * 86_400_000);
  return {
    weekKey: getIsoWeekKey(monday),
    monthKey: getMonthKey(monday),
    startsAt: monday,
    endsAt: nextMonday,
  };
}

/**
 * Picks the next weekly challenge drawing at random from the pool while
 * guaranteeing every calibrated drawing is cycled before any repeats:
 *  1. Filters to calibrated drawings only (unless `requireCalibrated: false`).
 *  2. Prefers never-used drawings (`lastScheduledAt === null`); once all have
 *     been used, prefers the oldest `lastScheduledAt` tier.
 *  3. Selects uniformly at random within the eligible tier.
 */
export function pickNextPoolDrawing<T extends PoolCandidate>(
  candidates: T[],
  options: { requireCalibrated?: boolean; rng?: () => number } = {},
): T | null {
  const { requireCalibrated = true, rng = Math.random } = options;
  const eligible = requireCalibrated
    ? candidates.filter((c) => c.calibrated)
    : [...candidates];
  if (eligible.length === 0) return null;

  const neverUsed = eligible.filter((c) => c.lastScheduledAt === null);
  if (neverUsed.length > 0) {
    const idx = Math.floor(rng() * neverUsed.length);
    return neverUsed[Math.min(idx, neverUsed.length - 1)];
  }

  // All drawings have been used at least once: pick randomly among the oldest half
  // (at least 1) so rotation remains non-deterministic without repeating last week.
  const sorted = [...eligible].sort((a, b) => {
    const ta = new Date(a.lastScheduledAt as Date | string).getTime();
    const tb = new Date(b.lastScheduledAt as Date | string).getTime();
    return ta - tb;
  });
  const poolSize = Math.max(1, Math.ceil(sorted.length / 2));
  const tier = sorted.slice(0, poolSize);
  const idx = Math.floor(rng() * tier.length);
  return tier[Math.min(idx, tier.length - 1)];
}

/**
 * Weekly challenge leaderboard points:
 * - Standard track: base pointsForRank (100, 80, 65, 55, ...)
 * - Standalone Difficult track: 1.5x multiplier (150, 120, 98, 83, ...)
 */
export function pointsForWeeklyRank(rank: number, track: WeeklyTrack): number {
  const base = pointsForRank(rank);
  return track === "difficult" ? Math.round(base * 1.5) : base;
}

/** True when a monthly award's monthKey is strictly before the current month. */
export function isMonthReadyForGlobalRelease(
  awardMonthKey: string,
  now: Date = new Date(),
): boolean {
  return awardMonthKey < getMonthKey(now);
}
