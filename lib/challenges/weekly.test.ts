import assert from "node:assert/strict";
import test from "node:test";
import { buildGlobalLeaderboard } from "./leaderboard";
import {
  addOneMonthUtc,
  computeCycleEnd,
  getIsoWeekKey,
  getWeekWindowUtc,
  isMonthReadyForGlobalRelease,
  makeCycleKey,
  pickNextPoolDrawing,
  pointsForWeeklyRank,
} from "./weekly";

test("getIsoWeekKey and getWeekWindowUtc compute clean Monday-to-Monday UTC windows", () => {
  const sun = new Date("2026-12-27T21:30:00Z");
  const win = getWeekWindowUtc(sun);
  assert.equal(win.weekKey, "2026-W52");
  assert.equal(win.startsAt.toISOString(), "2026-12-21T00:00:00.000Z");
  assert.equal(win.endsAt.toISOString(), "2026-12-28T00:00:00.000Z");
  assert.equal(getIsoWeekKey(new Date("2026-12-28T00:00:00Z")), "2026-W53");
});

test("computeCycleEnd schedules bi-weekly (14d) for standard and 1 calendar month for difficult", () => {
  const approvedAt = new Date("2027-01-05T10:30:00.000Z");
  assert.equal(
    computeCycleEnd(approvedAt, "standard").toISOString(),
    "2027-01-19T10:30:00.000Z",
  );
  assert.equal(
    computeCycleEnd(approvedAt, "difficult").toISOString(),
    "2027-02-05T10:30:00.000Z",
  );
  // End-of-month clamping: Jan 31 -> Feb 28 (non-leap year 2027)
  assert.equal(
    addOneMonthUtc(new Date("2027-01-31T08:00:00.000Z")).toISOString(),
    "2027-02-28T08:00:00.000Z",
  );
  assert.equal(makeCycleKey(approvedAt, "standard"), "biweekly-2027-01-05");
  assert.equal(makeCycleKey(approvedAt, "difficult"), "monthly-2027-01-05");
});

test("pickNextPoolDrawing only selects calibrated drawings and exhausts unused items before repeating", () => {
  const pool = [
    { id: "1", slug: "a", calibrated: false, lastScheduledAt: null },
    { id: "2", slug: "b", calibrated: true, lastScheduledAt: "2026-12-01T00:00:00Z" },
    { id: "3", slug: "c", calibrated: true, lastScheduledAt: null },
  ];

  const picked = pickNextPoolDrawing(pool, { rng: () => 0.5 });
  assert.equal(picked?.id, "3");

  // Once all calibrated drawings have been used, picks from oldest tier
  const usedPool = [
    { id: "2", slug: "b", calibrated: true, lastScheduledAt: "2026-12-01T00:00:00Z" },
    { id: "3", slug: "c", calibrated: true, lastScheduledAt: "2026-12-15T00:00:00Z" },
  ];
  const next = pickNextPoolDrawing(usedPool, { rng: () => 0.0 });
  assert.equal(next?.id, "2");
});

test("pointsForWeeklyRank awards 1.5x for standalone difficult challenges and monthly release checks month boundary", () => {
  assert.equal(pointsForWeeklyRank(1, "standard"), 100);
  assert.equal(pointsForWeeklyRank(1, "difficult"), 150);
  assert.equal(pointsForWeeklyRank(2, "difficult"), 120);

  assert.equal(
    isMonthReadyForGlobalRelease("2026-11", new Date("2026-12-01T00:01:00Z")),
    true,
  );
  assert.equal(
    isMonthReadyForGlobalRelease("2026-12", new Date("2026-12-27T21:00:00Z")),
    false,
  );
});

test("buildGlobalLeaderboard rolls up released end-of-month weekly awards alongside gallery & standalone challenge points", () => {
  const board = buildGlobalLeaderboard([], {
    releasedWeeklyAwards: [
      {
        participantKey: "u:alice",
        displayName: "Alice",
        isGuest: false,
        points: 150,
        elapsedMs: 120_000,
        releasedAt: "2026-12-01T00:00:00Z",
      },
      {
        participantKey: "u:alice",
        displayName: "Alice",
        isGuest: false,
        points: 100,
        elapsedMs: 90_000,
        releasedAt: "2026-12-01T00:00:00Z",
      },
      {
        participantKey: "u:bob",
        displayName: "Bob",
        isGuest: false,
        points: 80,
        elapsedMs: 100_000,
        releasedAt: "2026-12-01T00:00:00Z",
      },
    ],
  });

  assert.equal(board.length, 2);
  assert.equal(board[0].displayName, "Alice");
  assert.equal(board[0].points, 250);
  assert.equal(board[0].challengesCompleted, 2);
  assert.equal(board[1].displayName, "Bob");
  assert.equal(board[1].points, 80);
});
