import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  BUILDER_LEVELS,
  computeConsecutiveMonthStreak,
  countDistinctTools,
  evaluateBuilderProfile,
  evaluateRank,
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
  it("uses the eight rank thresholds with all achievements satisfied", () => {
    for (const [points, title] of [[0, "New Arrival"], [25, "Spark Starter"], [100, "Forge Builder"], [250, "Iron Maker"], [500, "Steel Artisan"], [1500, "Foundry Master"], [3500, "Reactor Elite"], [7500, "Extrude Legend"]] as const) {
      assert.equal(evaluateRank(emptyMetrics({ points, publishedDesignsCount: 50, qualifyingThemeCount: 3, publishedSubmissionsCount: 20, featuredSubmissionsCount: 20, podiumCount: 5, firstPlaceCount: 2, legendVerified: true })).title, title);
    }
    assert.equal(BUILDER_LEVELS[BUILDER_LEVELS.length - 1].title, "Extrude Legend");
  });

  it("withholds gated ranks when any requirement is missing", () => {
    const foundry = { points: 1500, publishedDesignsCount: 10, qualifyingThemeCount: 3, publishedSubmissionsCount: 5 };
    for (const missing of [{ publishedDesignsCount: 9 }, { qualifyingThemeCount: 2 }, { publishedSubmissionsCount: 4 }]) {
      assert.equal(evaluateRank(emptyMetrics({ ...foundry, ...missing })).level, 5);
    }
    const reactor = { points: 3500, publishedDesignsCount: 25, qualifyingThemeCount: 3, publishedSubmissionsCount: 10, podiumCount: 3 };
    for (const missing of [{ publishedDesignsCount: 24 }, { podiumCount: 2 }, { publishedSubmissionsCount: 9 }]) {
      assert.ok(evaluateRank(emptyMetrics({ ...reactor, ...missing })).level < 7);
    }
    const legend = { points: 7500, publishedDesignsCount: 50, qualifyingThemeCount: 3, publishedSubmissionsCount: 20, featuredSubmissionsCount: 20, podiumCount: 5, firstPlaceCount: 2, legendVerified: true };
    for (const missing of [{ publishedDesignsCount: 49 }, { podiumCount: 4 }, { featuredSubmissionsCount: 19 }, { firstPlaceCount: 1 }, { legendVerified: false }]) {
      assert.ok(evaluateRank(emptyMetrics({ ...legend, ...missing })).level < 8);
    }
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
