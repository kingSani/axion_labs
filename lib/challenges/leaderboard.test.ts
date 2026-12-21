import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildGlobalLeaderboard,
  buildLeaderboard,
  formatElapsed,
  GALLERY_FEATURED_BONUS_POINTS,
  GALLERY_SUBMISSION_POINTS,
  pointsForGallerySubmission,
  pointsForRank,
  type AttemptRecord,
  type GallerySubmissionRecord,
} from "./leaderboard";

let counter = 0;
function attempt(overrides: Partial<AttemptRecord> = {}): AttemptRecord {
  counter += 1;
  return {
    id: `a${counter}`,
    challengeId: "c1",
    participantKey: `u:user${counter}`,
    displayName: `User ${counter}`,
    isGuest: false,
    status: "verified",
    massValid: true,
    elapsedMs: 60_000,
    submittedAt: "2026-11-10T10:00:00.000Z",
    massErrorPct: 0.5,
    flagged: false,
    reviewStatus: "none",
    ...overrides,
  };
}

function gallerySub(
  overrides: Partial<GallerySubmissionRecord> = {},
): GallerySubmissionRecord {
  counter += 1;
  return {
    id: `g${counter}`,
    userId: `creator${counter}`,
    creatorName: `Creator ${counter}`,
    featured: false,
    publishedAt: "2026-11-10T10:00:00.000Z",
    createdAt: "2026-11-09T10:00:00.000Z",
    ...overrides,
  };
}

const NOW = new Date("2026-11-20T00:00:00.000Z");

describe("formatElapsed", () => {
  it("formats mm:ss.s and truncates to tenths", () => {
    assert.equal(formatElapsed(0), "00:00.0");
    assert.equal(formatElapsed(83_450), "01:23.4");
    assert.equal(formatElapsed(59_999), "00:59.9");
    assert.equal(formatElapsed(600_000), "10:00.0");
  });
});

describe("buildLeaderboard", () => {
  it("ranks faster times first", () => {
    const board = buildLeaderboard([
      attempt({ elapsedMs: 90_000, participantKey: "u:slow" }),
      attempt({ elapsedMs: 30_000, participantKey: "u:fast" }),
      attempt({ elapsedMs: 60_000, participantKey: "u:mid" }),
    ]);
    assert.deepEqual(
      board.map((e) => [e.participantKey, e.rank]),
      [["u:fast", 1], ["u:mid", 2], ["u:slow", 3]],
    );
  });

  it("keeps only each participant's best attempt", () => {
    const board = buildLeaderboard([
      attempt({ participantKey: "u:a", elapsedMs: 80_000, id: "slow" }),
      attempt({ participantKey: "u:a", elapsedMs: 40_000, id: "best" }),
      attempt({ participantKey: "u:b", elapsedMs: 50_000 }),
    ]);
    assert.equal(board.length, 2);
    assert.equal(board[0].attemptId, "best");
    assert.equal(board[0].rank, 1);
  });

  it("excludes invalid mass, unverified, and rejected attempts", () => {
    const board = buildLeaderboard([
      attempt({ massValid: false, elapsedMs: 1_000 }),
      attempt({ status: "submitted", elapsedMs: 2_000 }),
      attempt({ status: "rejected", elapsedMs: 3_000 }),
      attempt({ reviewStatus: "rejected", elapsedMs: 4_000 }),
      attempt({ elapsedMs: null }),
      attempt({ elapsedMs: 0 }),
      attempt({ elapsedMs: 70_000, participantKey: "u:ok" }),
    ]);
    assert.deepEqual(board.map((e) => e.participantKey), ["u:ok"]);
  });

  it("excludes flagged runs unless a reviewer approved them", () => {
    const board = buildLeaderboard([
      attempt({ flagged: true, elapsedMs: 10_000, participantKey: "u:flagged" }),
      attempt({
        flagged: true,
        reviewStatus: "approved",
        elapsedMs: 20_000,
        participantKey: "u:cleared",
      }),
    ]);
    assert.deepEqual(board.map((e) => e.participantKey), ["u:cleared"]);
    assert.equal(board[0].reviewed, true);
  });

  it("shares a rank on equal times (1, 2, 2, 4) and orders ties by submit time", () => {
    const board = buildLeaderboard([
      attempt({ participantKey: "u:a", elapsedMs: 30_000 }),
      attempt({
        participantKey: "u:b",
        elapsedMs: 40_000,
        submittedAt: "2026-11-10T12:00:00.000Z",
      }),
      attempt({
        participantKey: "u:c",
        elapsedMs: 40_000,
        submittedAt: "2026-11-10T11:00:00.000Z",
      }),
      attempt({ participantKey: "u:d", elapsedMs: 50_000 }),
    ]);
    assert.deepEqual(
      board.map((e) => [e.participantKey, e.rank]),
      [["u:a", 1], ["u:c", 2], ["u:b", 2], ["u:d", 4]],
    );
  });

  it("breaks a full tie by smaller mass error", () => {
    const board = buildLeaderboard([
      attempt({ participantKey: "u:loose", massErrorPct: 1.9 }),
      attempt({ participantKey: "u:tight", massErrorPct: 0.1 }),
    ]);
    assert.equal(board[0].participantKey, "u:tight");
  });

  it("includes guests and marks them", () => {
    const board = buildLeaderboard([
      attempt({ participantKey: "g:tok", isGuest: true, elapsedMs: 20_000 }),
      attempt({ participantKey: "u:reg", elapsedMs: 25_000 }),
    ]);
    assert.equal(board[0].isGuest, true);
    assert.equal(board[1].isGuest, false);
  });

  it("filters to the current month when asked", () => {
    const board = buildLeaderboard(
      [
        attempt({ participantKey: "u:old", submittedAt: "2026-10-31T23:59:59.000Z" }),
        attempt({ participantKey: "u:new", submittedAt: "2026-11-01T00:00:00.000Z" }),
      ],
      { period: "month", now: NOW },
    );
    assert.deepEqual(board.map((e) => e.participantKey), ["u:new"]);
  });
});

describe("global leaderboard", () => {
  it("awards points per challenge and sums them", () => {
    assert.equal(pointsForRank(1), 100);
    assert.equal(pointsForRank(2), 80);
    assert.equal(pointsForRank(3), 65);
    assert.equal(pointsForRank(11), 15);
    assert.equal(pointsForRank(99), 5);

    const board = buildGlobalLeaderboard([
      attempt({ challengeId: "c1", participantKey: "u:a", elapsedMs: 10_000 }),
      attempt({ challengeId: "c1", participantKey: "u:b", elapsedMs: 20_000 }),
      attempt({ challengeId: "c2", participantKey: "u:b", elapsedMs: 10_000 }),
      attempt({ challengeId: "c2", participantKey: "u:a", elapsedMs: 20_000 }),
      attempt({ challengeId: "c3", participantKey: "u:a", elapsedMs: 5_000 }),
    ]);
    assert.deepEqual(
      board.map((e) => [e.participantKey, e.points, e.rank]),
      [["u:a", 280, 1], ["u:b", 180, 2]],
    );
  });

  it("awards gallery points retroactively including for gallery-only creators", () => {
    assert.equal(pointsForGallerySubmission(false), GALLERY_SUBMISSION_POINTS);
    assert.equal(
      pointsForGallerySubmission(true),
      GALLERY_SUBMISSION_POINTS + GALLERY_FEATURED_BONUS_POINTS,
    );

    const board = buildGlobalLeaderboard(
      [
        attempt({ challengeId: "c1", participantKey: "u:alice", elapsedMs: 20_000 }),
      ],
      {
        gallerySubmissions: [
          gallerySub({ userId: "alice", creatorName: "Alice", featured: false }),
          gallerySub({ userId: "bob", creatorName: "Bob", featured: true }),
          gallerySub({ userId: "bob", creatorName: "Bob", featured: false }),
        ],
      },
    );

    assert.deepEqual(
      board.map((e) => [
        e.participantKey,
        e.points,
        e.challengePoints,
        e.galleryPoints,
        e.gallerySubmissions,
        e.rank,
      ]),
      [
        ["u:alice", 125, 100, 25, 1, 1],
        ["u:bob", 65, 0, 65, 2, 2],
      ],
    );
  });

  it("filters gallery submission points by month when period is month", () => {
    const board = buildGlobalLeaderboard([], {
      period: "month",
      now: NOW,
      gallerySubmissions: [
        gallerySub({
          userId: "old",
          creatorName: "Old",
          publishedAt: "2026-10-15T10:00:00.000Z",
        }),
        gallerySub({
          userId: "recent",
          creatorName: "Recent",
          publishedAt: "2026-11-05T10:00:00.000Z",
        }),
      ],
    });
    assert.deepEqual(board.map((e) => e.participantKey), ["u:recent"]);
  });
});
