// Pure automated challenge scheduling (bi-weekly standard, monthly difficult)
// & end-of-month global leaderboard rollup helpers.

import { pointsForRank } from "./leaderboard";

export type WeeklyTrack = "standard" | "difficult";

export type PoolCandidate = {
  id: string;
  slug: string;
  calibrated: boolean;
  lastScheduledAt: Date | string | null;
};

/** Bi-weekly cadence for Standard track (14 days). */
export const STANDARD_CADENCE_DAYS = 14;

/**
 * Target start for the very first scheduled challenges:
 * Monday, January 4, 2027 at 08:00 UTC (09:00 WAT — first week of January 2027).
 * The first cycle per track always waits for manual admin approval before going live.
 */
export const FIRST_CHALLENGE_LAUNCH_UTC = new Date("2027-01-04T08:00:00.000Z");

export const TRACK_CADENCE_LABEL: Record<WeeklyTrack, string> = {
  standard: "Bi-weekly",
  difficult: "Monthly",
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

/** Calendar month key in UTC, e.g. "2027-01". */
export function getMonthKey(date: Date = new Date()): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** UTC date stamp "YYYY-MM-DD". */
export function getUtcDateStamp(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

/**
 * Adds one calendar month in UTC while preserving time-of-day and clamping
 * end-of-month dates (e.g. Jan 31 -> Feb 28/29).
 */
export function addOneMonthUtc(date: Date): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = date.getUTCDate();
  const targetYear = month === 11 ? year + 1 : year;
  const targetMonth = (month + 1) % 12;
  const lastDayOfTargetMonth = new Date(
    Date.UTC(targetYear, targetMonth + 1, 0),
  ).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfTargetMonth);
  return new Date(
    Date.UTC(
      targetYear,
      targetMonth,
      clampedDay,
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds(),
      date.getUTCMilliseconds(),
    ),
  );
}

/**
 * Computes the end timestamp of a cycle relative to its start/approval time:
 * - Standard track: +14 days (bi-weekly)
 * - Difficult track: +1 calendar month (monthly)
 */
export function computeCycleEnd(startsAt: Date, track: WeeklyTrack): Date {
  if (track === "difficult") {
    return addOneMonthUtc(startsAt);
  }
  return new Date(startsAt.getTime() + STANDARD_CADENCE_DAYS * 86_400_000);
}

/**
 * Unique cycle key stored in `weekly_cycles.week_key`:
 * e.g. "biweekly-2027-01-04" or "monthly-2027-01-04".
 */
export function makeCycleKey(startsAt: Date, track: WeeklyTrack): string {
  const prefix = track === "difficult" ? "monthly" : "biweekly";
  return `${prefix}-${getUtcDateStamp(startsAt)}`;
}

/** Legacy helper retained for compatibility with existing callers/tests. */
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
 * Picks the next challenge drawing at random from the pool while guaranteeing
 * every calibrated drawing is cycled before any repeats:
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
  // (at least 1) so rotation remains non-deterministic without immediate repeats.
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
 * Challenge cycle leaderboard points:
 * - Standard (bi-weekly) track: base pointsForRank (100, 80, 65, 55, ...)
 * - Difficult (monthly) track: 1.5x multiplier (150, 120, 98, 83, ...)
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
