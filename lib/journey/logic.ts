// Pure Zero-to-Hero Journey domain logic: sequential unlocks, daily streaks,
// and flexible STL validation (watertight-only when uncalibrated, mass-checked when calibrated).

import { checkMass, type MassResult } from "../challenges/stl-mass";

export type StreakState = {
  currentStreak: number;
  longestStreak: number;
  lastActivityDate: string | null; // "YYYY-MM-DD" in UTC
};

/** Formats a Date as UTC "YYYY-MM-DD". */
export function toUtcDateKey(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Number of whole calendar days between two "YYYY-MM-DD" UTC date keys (b - a). */
export function diffUtcDays(fromYmd: string, toYmd: string): number {
  const a = Date.parse(`${fromYmd}T00:00:00Z`);
  const b = Date.parse(`${toYmd}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

/**
 * Computes the next daily streak state when a user completes a Journey level
 * or gets a verified challenge attempt on `activityDateYmd`.
 */
export function computeStreakUpdate(
  current: StreakState | null | undefined,
  activityDateYmd: string,
): StreakState {
  if (!current || !current.lastActivityDate) {
    return {
      currentStreak: 1,
      longestStreak: Math.max(1, current?.longestStreak ?? 0),
      lastActivityDate: activityDateYmd,
    };
  }

  const delta = diffUtcDays(current.lastActivityDate, activityDateYmd);
  if (delta <= 0) {
    // Already counted today (or out-of-order older timestamp).
    return {
      currentStreak: Math.max(1, current.currentStreak),
      longestStreak: Math.max(current.longestStreak, current.currentStreak, 1),
      lastActivityDate: current.lastActivityDate,
    };
  }

  const nextStreak = delta === 1 ? current.currentStreak + 1 : 1;
  return {
    currentStreak: nextStreak,
    longestStreak: Math.max(current.longestStreak, nextStreak),
    lastActivityDate: activityDateYmd,
  };
}

/**
 * Returns the live displayed streak (0 if the user missed yesterday and hasn't
 * completed anything today yet).
 */
export function effectiveCurrentStreak(
  state: StreakState | null | undefined,
  todayYmd: string = toUtcDateKey(),
): number {
  if (!state || !state.lastActivityDate || state.currentStreak <= 0) return 0;
  const delta = diffUtcDays(state.lastActivityDate, todayYmd);
  return delta <= 1 ? state.currentStreak : 0;
}

export type JourneyLevelInput = {
  id: string;
  slug: string;
  level: number;
  title: string;
  difficulty: string;
};

export type JourneyLevelStatus = "completed" | "unlocked" | "locked";

export type JourneyLevelState<T extends JourneyLevelInput = JourneyLevelInput> = T & {
  status: JourneyLevelStatus;
  requiresLevel: number | null;
};

/**
 * Sequential unlock rule: Level 1 is always unlocked. Level N unlocks once
 * Level N-1 is completed (or if Level N itself is already completed).
 */
export function computeJourneyUnlockState<T extends JourneyLevelInput>(
  levels: T[],
  completedLevels: Iterable<number>,
): {
  items: JourneyLevelState<T>[];
  completedCount: number;
  totalCount: number;
  percentComplete: number;
  nextUnlockedLevel: number | null;
} {
  const done = new Set(completedLevels);
  const sorted = [...levels].sort((a, b) => a.level - b.level);

  let nextUnlockedLevel: number | null = null;
  const items: JourneyLevelState<T>[] = sorted.map((lvl, idx) => {
    const prevLevel = idx > 0 ? sorted[idx - 1].level : null;
    let status: JourneyLevelStatus;
    if (done.has(lvl.level)) {
      status = "completed";
    } else if (prevLevel === null || done.has(prevLevel)) {
      status = "unlocked";
      if (nextUnlockedLevel === null) nextUnlockedLevel = lvl.level;
    } else {
      status = "locked";
    }
    return {
      ...lvl,
      status,
      requiresLevel: status === "locked" ? prevLevel : null,
    };
  });

  const completedCount = items.filter((i) => i.status === "completed").length;
  const totalCount = items.length;
  const percentComplete =
    totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);

  return {
    items,
    completedCount,
    totalCount,
    percentComplete,
    nextUnlockedLevel,
  };
}

export type JourneyValidationResult = {
  valid: boolean;
  validationMode: "watertight_only" | "mass_verified";
  massG: number;
  volumeCm3: number;
  targetMassG: number | null;
  errorPct: number | null;
  reason?: string;
};

/**
 * Flexible Journey validation:
 * - Always requires a closed (watertight) STL mesh with positive volume.
 * - If the Journey level has been calibrated (`calibrated === true` and `targetMassG > 0`),
 *   enforces the mass tolerance check as well.
 * - Otherwise, accepts any valid watertight STL so beginners can progress immediately.
 */
export function validateJourneyStl(
  massResult: MassResult,
  config: { calibrated: boolean; targetMassG: number; tolerancePct: number },
): JourneyValidationResult {
  if (!massResult.watertight) {
    return {
      valid: false,
      validationMode: config.calibrated ? "mass_verified" : "watertight_only",
      massG: massResult.massG,
      volumeCm3: massResult.volumeCm3,
      targetMassG: config.calibrated ? config.targetMassG : null,
      errorPct: null,
      reason:
        "The mesh is not watertight. Export a single closed solid from your CAD software and try again.",
    };
  }

  if (!Number.isFinite(massResult.volumeCm3) || massResult.volumeCm3 <= 0) {
    return {
      valid: false,
      validationMode: config.calibrated ? "mass_verified" : "watertight_only",
      massG: 0,
      volumeCm3: 0,
      targetMassG: config.calibrated ? config.targetMassG : null,
      errorPct: null,
      reason: "The STL has zero volume. Make sure your model is a solid body.",
    };
  }

  if (config.calibrated && config.targetMassG > 0) {
    const check = checkMass(
      massResult.massG,
      config.targetMassG,
      config.tolerancePct,
    );
    return {
      valid: check.valid,
      validationMode: "mass_verified",
      massG: massResult.massG,
      volumeCm3: massResult.volumeCm3,
      targetMassG: config.targetMassG,
      errorPct: check.errorPct,
      reason: check.valid
        ? undefined
        : `Submitted mass (${massResult.massG.toFixed(2)} g) was outside ±${config.tolerancePct}% of target ${config.targetMassG.toFixed(2)} g (${check.errorPct.toFixed(2)}% error).`,
    };
  }

  return {
    valid: true,
    validationMode: "watertight_only",
    massG: massResult.massG,
    volumeCm3: massResult.volumeCm3,
    targetMassG: null,
    errorPct: null,
  };
}
