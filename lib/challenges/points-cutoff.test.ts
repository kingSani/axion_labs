import assert from "node:assert/strict";
import { it } from "node:test";
import { POINTS_CUTOFF, scaledPoints } from "./leaderboard";

it("keeps earlier points and gives 10% from the cutoff", () => {
  assert.equal(scaledPoints(100, new Date(POINTS_CUTOFF.getTime() - 1)), 100);
  assert.equal(scaledPoints(100, POINTS_CUTOFF), 10);
  assert.equal(scaledPoints(5, POINTS_CUTOFF), 1);
  assert.equal(scaledPoints(0, POINTS_CUTOFF), 0);
});
