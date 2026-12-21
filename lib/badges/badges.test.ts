import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  BUILDER_LEVELS,
  computeConsecutiveMonthStreak,
  countDistinctTools,
  evaluateBuilderProfile,
  getLevelForPoints,
  type BuilderBadgeMetrics,
} from "./index";

function emptyMetrics(
  overrides: Partial<BuilderBadgeMetrics> = {},
): BuilderBadgeMetrics {
  return {
    points: 0,
    globalRank: null,
    verifiedChallengesCount: 0,
    cleanVerifiedChallengesCount: 0,
    firstPlaceCount: 0,
    podiumCount: 0,
    bestMassErrorPct: null,
    hasApprovedVideo: false,
    hasRandomisedChallenge: false,
    hasAdvancedChallenge: false,
    publishedSubmissionsCount: 0,
    featuredSubmissionsCount: 0,
    interactiveModelCount: 0,
    consecutiveThemeMonths: 0,
    totalLikesReceived: 0,
    distinctToolsCount: 0,
    commentsPostedCount: 0,
    repliesPostedCount: 0,
    paidOrdersCount: 0,
    quoteRequestsCount: 0,
    hasDualThreatMonth: false,
    ...overrides,
  };
}

describe("Builder progression levels", () => {
  it("starts at Origin Point and climbs through Extrude Legend", () => {
    assert.equal(getLevelForPoints(0).title, "Origin Point");
    assert.equal(getLevelForPoints(25).title, "Sketch Novice");
    assert.equal(getLevelForPoints(100).title, "Fully Constrained");
    assert.equal(getLevelForPoints(250).title, "Revolve Builder");
    assert.equal(getLevelForPoints(500).title, "Loft Artisan");
    assert.equal(getLevelForPoints(1000).title, "Assembly Architect");
    assert.equal(getLevelForPoints(2000).title, "Parametric Master");
    assert.equal(getLevelForPoints(3500).title, "Extrude Legend");
    assert.equal(BUILDER_LEVELS[BUILDER_LEVELS.length - 1].title, "Extrude Legend");
  });

  it("unlocks Extrude Legend via the prestige path at 2,500+ pts with #1 finish and featured design", () => {
    const withoutPrestige = evaluateBuilderProfile(
      emptyMetrics({ points: 2600, firstPlaceCount: 1, featuredSubmissionsCount: 0 }),
    );
    assert.equal(withoutPrestige.level.id, "parametric-master");
    assert.equal(withoutPrestige.unlockedViaPrestige, false);

    const withPrestige = evaluateBuilderProfile(
      emptyMetrics({ points: 2600, firstPlaceCount: 1, featuredSubmissionsCount: 1 }),
    );
    assert.equal(withPrestige.level.id, "extrude-legend");
    assert.equal(withPrestige.unlockedViaPrestige, true);
    assert.equal(withPrestige.progressPct, 100);
    assert.ok(
      withPrestige.unlockedBadges.some((b) => b.id === "extrude-legend-crest"),
    );
  });

  it("computes progress toward the next level accurately", () => {
    const profile = evaluateBuilderProfile(emptyMetrics({ points: 175 }));
    assert.equal(profile.level.id, "fully-constrained");
    assert.equal(profile.nextLevel?.id, "revolve-builder");
    assert.equal(profile.pointsToNextLevel, 75);
    assert.equal(profile.progressPct, 50);
  });
});

describe("Badge helpers and unlocks", () => {
  it("computes consecutive monthly theme streaks across year boundaries", () => {
    assert.equal(
      computeConsecutiveMonthStreak(["2026-11", "2026-12", "2027-01", "2026-08"]),
      3,
    );
    assert.equal(computeConsecutiveMonthStreak(["2026-01", "2026-03"]), 1);
    assert.equal(computeConsecutiveMonthStreak([]), 0);
  });

  it("counts distinct normalized CAD tools", () => {
    assert.equal(
      countDistinctTools(["SolidWorks, Blender", "solidworks / Fusion 360"]),
      3,
    );
  });

  it("unlocks expected achievement badges from metrics", () => {
    const profile = evaluateBuilderProfile(
      emptyMetrics({
        points: 540,
        globalRank: 4,
        verifiedChallengesCount: 5,
        cleanVerifiedChallengesCount: 5,
        firstPlaceCount: 1,
        podiumCount: 3,
        bestMassErrorPct: 0.12,
        hasApprovedVideo: true,
        hasRandomisedChallenge: true,
        hasAdvancedChallenge: true,
        publishedSubmissionsCount: 4,
        featuredSubmissionsCount: 2,
        interactiveModelCount: 3,
        consecutiveThemeMonths: 3,
        totalLikesReceived: 18,
        distinctToolsCount: 3,
        commentsPostedCount: 12,
        repliesPostedCount: 6,
        paidOrdersCount: 1,
        quoteRequestsCount: 1,
        hasDualThreatMonth: true,
      }),
    );

    const unlockedIds = new Set(profile.unlockedBadges.map((b) => b.id));
    for (const expected of [
      "top-10-builder",
      "dual-threat",
      "speed-modeler",
      "podium-regular",
      "tolerance-sniper",
      "tape-verified",
      "dynamic-solver",
      "heavy-metal",
      "clean-run",
      "3d-maker",
      "curators-pick",
      "monthly-streak",
      "crowd-favorite",
      "multi-tool-polymath",
      "design-reviewer",
      "thread-helper",
      "off-the-bed",
      "custom-spec",
    ]) {
      assert.ok(unlockedIds.has(expected), `Expected badge ${expected} to unlock`);
    }
    assert.ok(!unlockedIds.has("extrude-legend-crest"));
  });
});
