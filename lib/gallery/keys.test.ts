import assert from "node:assert/strict";
import { test } from "node:test";
import { isImageKey, isModelKey, isUuid, modelFormatOf, monthLabel, ownsKey } from "./keys";

const uid = "11111111-1111-4111-8111-111111111111";

test("monthLabel formats valid keys and passes through junk", () => {
  assert.equal(monthLabel("2026-11"), "November 2026");
  assert.equal(monthLabel("2027-01"), "January 2027");
  assert.equal(monthLabel("nope"), "nope");
});

test("ownsKey only accepts flat keys inside the caller's folder", () => {
  assert.equal(ownsKey(uid, `gallery/${uid}/a.webp`), true);
  assert.equal(ownsKey(uid, `gallery/other/a.webp`), false);
  assert.equal(ownsKey(uid, `gallery/${uid}/../x.webp`), false);
  assert.equal(ownsKey(uid, `gallery/${uid}/sub/a.webp`), false);
});

test("key type checks", () => {
  assert.equal(isImageKey("gallery/u/a.webp"), true);
  assert.equal(isImageKey("gallery/u/a.stl"), false);
  assert.equal(isModelKey("gallery/u/a.STL"), true);
  assert.equal(modelFormatOf("gallery/u/a.glb"), "glb");
  assert.equal(modelFormatOf("gallery/u/a.png"), null);
  assert.equal(isUuid(uid), true);
  assert.equal(isUuid("abc"), false);
});
