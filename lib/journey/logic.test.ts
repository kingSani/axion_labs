import assert from "node:assert/strict";
import test from "node:test";
import {
  computeJourneyUnlockState,
  computeStreakUpdate,
  effectiveCurrentStreak,
  validateJourneyStl,
} from "./logic";

test("computeStreakUpdate starts at 1, increments on consecutive days, ignores same-day repeats, and resets after a gap", () => {
  const day1 = computeStreakUpdate(null, "2026-12-20");
  assert.deepEqual(day1, {
    currentStreak: 1,
    longestStreak: 1,
    lastActivityDate: "2026-12-20",
  });

  const sameDay = computeStreakUpdate(day1, "2026-12-20");
  assert.equal(sameDay.currentStreak, 1);
  assert.equal(sameDay.longestStreak, 1);

  const day2 = computeStreakUpdate(sameDay, "2026-12-21");
  assert.equal(day2.currentStreak, 2);
  assert.equal(day2.longestStreak, 2);

  const day3 = computeStreakUpdate(day2, "2026-12-22");
  assert.equal(day3.currentStreak, 3);
  assert.equal(day3.longestStreak, 3);

  // Missed Dec 23 -> resets to 1 on Dec 24, preserves longestStreak = 3
  const afterGap = computeStreakUpdate(day3, "2026-12-24");
  assert.equal(afterGap.currentStreak, 1);
  assert.equal(afterGap.longestStreak, 3);
  assert.equal(afterGap.lastActivityDate, "2026-12-24");

  assert.equal(effectiveCurrentStreak(day3, "2026-12-23"), 3);
  assert.equal(effectiveCurrentStreak(day3, "2026-12-24"), 0);
});

test("computeJourneyUnlockState unlocks sequentially from Level 1 through Level 17", () => {
  const levels = Array.from({ length: 17 }, (_, i) => ({
    id: `id-${i + 1}`,
    slug: `lvl-${i + 1}`,
    level: i + 1,
    title: `Level ${i + 1}`,
    difficulty: i < 5 ? "beginner" : i < 13 ? "intermediate" : "advanced",
  }));

  const fresh = computeJourneyUnlockState(levels, []);
  assert.equal(fresh.items[0].status, "unlocked");
  assert.equal(fresh.items[1].status, "locked");
  assert.equal(fresh.items[1].requiresLevel, 1);
  assert.equal(fresh.nextUnlockedLevel, 1);
  assert.equal(fresh.percentComplete, 0);

  const mid = computeJourneyUnlockState(levels, [1, 2, 3]);
  assert.equal(mid.items[0].status, "completed");
  assert.equal(mid.items[2].status, "completed");
  assert.equal(mid.items[3].status, "unlocked");
  assert.equal(mid.items[4].status, "locked");
  assert.equal(mid.nextUnlockedLevel, 4);
  assert.equal(mid.completedCount, 3);
});

test("validateJourneyStl uses flexible watertight-only validation when uncalibrated and mass tolerance when calibrated", () => {
  const watertightResult = { volumeCm3: 50, massG: 135, watertight: true };
  const openResult = { volumeCm3: 50, massG: 135, watertight: false };

  const flexOk = validateJourneyStl(watertightResult, {
    calibrated: false,
    targetMassG: 0,
    tolerancePct: 2,
  });
  assert.equal(flexOk.valid, true);
  assert.equal(flexOk.validationMode, "watertight_only");

  const flexOpenFail = validateJourneyStl(openResult, {
    calibrated: false,
    targetMassG: 0,
    tolerancePct: 2,
  });
  assert.equal(flexOpenFail.valid, false);

  const calPass = validateJourneyStl(watertightResult, {
    calibrated: true,
    targetMassG: 136,
    tolerancePct: 2,
  });
  assert.equal(calPass.valid, true);
  assert.equal(calPass.validationMode, "mass_verified");

  const calFail = validateJourneyStl(watertightResult, {
    calibrated: true,
    targetMassG: 200,
    tolerancePct: 2,
  });
  assert.equal(calFail.valid, false);
  assert.equal(calFail.validationMode, "mass_verified");
});
