import test from "node:test";
import assert from "node:assert/strict";
import { defaultEntitlements, isWeeklyActive, grantWeekly, grantEpisode, isFree, isPlayable, isOpen, episodeAccess, WEEK_MS } from "../core/entitlements.js";
import { sampleCatalog, DAY } from "./helpers.mjs";

const cat = sampleCatalog();
const ep = (n) => cat.episodes.find((e) => e.n === n);
const free = cat.series.freeEpisodes;
const T0 = 1_700_000_000_000;

test("WEEK_MS is 7 days", () => assert.equal(WEEK_MS, 7 * DAY));
test("default entitlements", () => assert.deepEqual(defaultEntitlements(), { weeklyUntil: 0, episodes: [] }));
test("free episodes come from config", () => {
  assert.equal(isFree(ep(1), free), true);
  assert.equal(isFree(ep(2), free), true);
  assert.equal(isFree(ep(3), free), false);
  assert.equal(isFree(ep(1), 0), false, "freeEpisodes=0 -> none free");
  assert.equal(isFree(ep(3), 5), true, "config change to 5");
  assert.equal(isFree(ep(1), undefined), false);
});
test("playable = has video", () => {
  assert.equal(isPlayable(ep(1)), true);
  assert.equal(isPlayable(ep(4)), false);
  assert.equal(isPlayable(null), false);
});
test("weekly pass lasts exactly 7 days from purchase", () => {
  const e = grantWeekly(defaultEntitlements(), T0);
  assert.equal(e.weeklyUntil, T0 + 7 * DAY);
  assert.equal(isWeeklyActive(e, T0), true);
  assert.equal(isWeeklyActive(e, T0 + 7 * DAY - 1), true);
  assert.equal(isWeeklyActive(e, T0 + 7 * DAY), false, "expired at the boundary");
  assert.equal(isWeeklyActive(e, T0 + 8 * DAY), false);
  assert.equal(isOpen(ep(3), free, e, T0 + 7 * DAY - 1), true);
  assert.equal(isOpen(ep(3), free, e, T0 + 7 * DAY), false, "locked again after expiry");
});
test("weekly pass does not open coming-soon episodes", () => {
  const e = grantWeekly(defaultEntitlements(), T0);
  assert.equal(isOpen(ep(4), free, e, T0), false);
});
test("grantWeekly does not mutate and re-buy restarts from now", () => {
  const a = defaultEntitlements(); const b = grantWeekly(a, T0);
  assert.equal(a.weeklyUntil, 0); assert.notEqual(a, b);
  assert.equal(grantWeekly(b, T0 + 3 * DAY).weeklyUntil, T0 + 10 * DAY);
});
test("coins unlock only the requested episode", () => {
  const e = grantEpisode(defaultEntitlements(), 3);
  assert.deepEqual(e.episodes, [3]);
  assert.equal(isOpen(ep(3), free, e, T0), true);
  assert.equal(isOpen(ep(5), free, e, T0), false, "other locked episode stays locked");
  assert.equal(isWeeklyActive(e, T0), false);
});
test("grantEpisode is idempotent, sorted, ignores bad n", () => {
  let e = defaultEntitlements();
  e = grantEpisode(e, 5); e = grantEpisode(e, 3); e = grantEpisode(e, 3);
  assert.deepEqual(e.episodes, [3, 5]);
  for (const bad of [0, -1, 1.5, NaN, "3", null, undefined]) assert.deepEqual(grantEpisode(e, bad).episodes, [3, 5]);
});
test("coin unlock survives pass expiry", () => {
  let e = grantEpisode(grantWeekly(defaultEntitlements(), T0), 3);
  assert.equal(isOpen(ep(3), free, e, T0 + 30 * DAY), true);
  assert.equal(isOpen(ep(5), free, e, T0 + 30 * DAY), false);
});
test("isOpen tolerates garbage", () => {
  assert.equal(isOpen(null, free, defaultEntitlements(), T0), false);
  assert.equal(isOpen(ep(3), free, null, T0), false);
  assert.equal(isOpen(ep(1), free, null, T0), true, "free needs no entitlement");
  assert.equal(isOpen(ep(3), free, { weeklyUntil: "x", episodes: "y" }, T0), false);
});
test("episodeAccess labels", () => {
  const none = defaultEntitlements();
  assert.equal(episodeAccess(ep(1), free, none, T0), "free");
  assert.equal(episodeAccess(ep(3), free, none, T0), "locked");
  assert.equal(episodeAccess(ep(4), free, none, T0), "soon");
  assert.equal(episodeAccess(ep(3), free, grantEpisode(none, 3), T0), "unlocked");
  assert.equal(episodeAccess(ep(3), free, grantWeekly(none, T0), T0), "unlocked");
});
