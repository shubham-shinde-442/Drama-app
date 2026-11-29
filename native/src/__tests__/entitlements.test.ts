import { readFileSync } from "fs";
import { join } from "path";
import assert from "../testing/assert";
import { defaultEntitlements, isWeeklyActive, grantWeekly, grantEpisode, isFree, isPlayable, isOpen, episodeAccess, moneyOn, accessFor, WEEK_MS } from "../core/entitlements";
import { sampleCatalog, DAY } from "../testing/helpers";

const cat = sampleCatalog();
const ep = (n) => cat.episodes.find((e) => e.n === n);
const free = cat.series.freeEpisodes;
const FIXTURE = join(__dirname, "../../../shared/contract/entitlements.cases.json");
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

test("moneyOn: only off switches money off; live is inert (behaves as demo)", () => {
  assert.equal(moneyOn("off"), false);
  for (const m of ["demo", "live", undefined] as any[]) assert.equal(moneyOn(m), true);
  const none = defaultEntitlements();
  for (const n of [1, 3, 4]) {
    assert.equal(episodeAccess(ep(n), free, none, T0, "live"), episodeAccess(ep(n), free, none, T0, "demo"));
    assert.equal(isOpen(ep(n), free, none, T0, "live"), isOpen(ep(n), free, none, T0, "demo"));
  }
});
test("mode off: playable is open, coming soon is soon, never free/locked/unlocked", () => {
  const none = defaultEntitlements();
  const tags = cat.episodes.map((e) => episodeAccess(e, free, none, T0, "off"));
  assert.deepEqual([...new Set(tags)].sort(), ["open", "soon"]);
  assert.equal(isOpen(ep(3), free, none, T0, "off"), true);
  assert.equal(isOpen(ep(4), free, none, T0, "off"), false);
});
test("persisted entitlements are unaffected by mode (off -> demo restores them)", () => {
  const ent = grantEpisode(grantWeekly(defaultEntitlements(), T0), 5);
  const snap = JSON.stringify(ent);
  const before = cat.episodes.map((e) => episodeAccess(e, free, ent, T0, "demo"));
  cat.episodes.forEach((e) => episodeAccess(e, free, ent, T0, "off"));
  assert.equal(JSON.stringify(ent), snap, "off mode never mutates or clears entitlements");
  assert.deepEqual(cat.episodes.map((e) => episodeAccess(e, free, ent, T0, "demo")), before);
  assert.equal(episodeAccess(ep(5), free, ent, T0, "demo"), "unlocked");
});
test("accessFor reads the flag and freeEpisodes from the catalog", () => {
  const none = defaultEntitlements();
  const withMode = (m: any) => ({ ...cat, series: { ...cat.series, monetization: m } });
  assert.equal(accessFor(cat, ep(3), none, T0), "locked", "absent flag = demo");
  assert.equal(accessFor(withMode("demo"), ep(3), none, T0), "locked");
  assert.equal(accessFor(withMode("live"), ep(3), none, T0), "locked");
  assert.equal(accessFor(withMode("off"), ep(3), none, T0), "open");
  assert.equal(accessFor(withMode("off"), ep(4), none, T0), "soon");
  assert.equal(accessFor(cat, ep(1), none, T0), "free");
  assert.equal(accessFor(null, ep(1), none, T0), "locked", "no catalog: no free episodes");
});
test("shared contract: entitlements.cases.json", () => {
  const f = JSON.parse(readFileSync(FIXTURE, "utf8"));
  assert.ok(f.cases.length > 20);
  for (const k of f.cases) {
    const args: string[] = k.mode === undefined ? [] : [k.mode];
    assert.equal(isOpen(k.ep, k.freeEpisodes, k.ent, k.now, ...(args as [any])), k.isOpen, `isOpen: ${k.name}`);
    assert.equal(episodeAccess(k.ep, k.freeEpisodes, k.ent, k.now, ...(args as [any])), k.access, `access: ${k.name}`);
  }
});
test("moneyOn fail-safe: only the literal \"off\" is off; every other value is treated as demo", () => {
  for (const m of ["OFF", "Off", " off", "off ", "", "false", "free", null, 0, false, {}, []] as any[]) assert.equal(moneyOn(m), true, JSON.stringify(m));
});
