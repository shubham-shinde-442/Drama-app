import assert from "../testing/assert";
import { episodeRows, myListItem, nextActionFor, rowIcon, rowTag } from "../core/episodes";
import { defaultState } from "../core/state";
import { sampleCatalog } from "../testing/helpers";

const cat = sampleCatalog() as any;
const NOW = 1_700_000_000_000;
const off = (): any => ({ ...cat, series: { ...cat.series, monetization: "off" } });
const demo = (): any => ({ ...cat, series: { ...cat.series, monetization: "demo" } });
const paid = { weeklyUntil: NOW + 1000, episodes: [3] };

test("rows: every episode, tag by access, current marked, action by access", () => {
  const rows = episodeRows(cat, defaultState(), NOW, 2);
  assert.equal(rows.length, 5);
  assert.deepEqual(rows.map((r) => r.tag), ["free", "free", "locked", "soon", "locked"]);
  assert.deepEqual(rows.map((r) => r.action), ["switch", "none", "paywall", "soon", "paywall"]);
  assert.equal(rows[1].current, true); assert.equal(rows[0].current, false);
});
test("unlocked episode gets the Unlocked tag and switches", () => {
  const s = { ...defaultState(), entitlements: { weeklyUntil: 0, episodes: [3] } };
  const r = episodeRows(cat, s, NOW, 1);
  assert.equal(r[2].tag, "unlocked"); assert.equal(r[2].action, "switch");
});
test("weekly pass opens everything playable", () => {
  const s = { ...defaultState(), entitlements: { weeklyUntil: NOW + 1000, episodes: [] } };
  assert.deepEqual(episodeRows(cat, s, NOW, 1).map((r) => r.action), ["none", "switch", "switch", "soon", "switch"]);
});
test("no catalog -> no rows", () => { assert.deepEqual(episodeRows(null, defaultState(), NOW, 1), []); });
test("myListItem: the continue episode, else the first open one, else null", () => {
  const s = { ...defaultState(), myList: true };
  assert.equal(myListItem(cat, s, NOW)!.n, 1);
  assert.equal(myListItem(cat, { ...s, last: 2, progress: { 2: 10 } }, NOW)!.n, 2);
  assert.equal(myListItem(cat, { ...s, myList: false }, NOW), null);
  assert.equal(myListItem(null, s, NOW), null);
});

// ---- free launch (monetization "off") ----
test("off: rows are only open/soon, action is never paywall, no row icon or tag", () => {
  for (const ent of [{ weeklyUntil: 0, episodes: [] }, paid]) {
    const rows = episodeRows(off(), { ...defaultState(), entitlements: ent }, NOW, 2);
    assert.deepEqual(rows.map((r) => r.tag), ["open", "open", "open", "soon", "open"]);
    assert.deepEqual(rows.map((r) => r.action), ["switch", "none", "switch", "soon", "switch"]);
    assert.ok(rows.every((r) => r.action !== "paywall"));
    assert.deepEqual(rows.map(rowTag), [undefined, undefined, undefined, "soon", undefined]);
    assert.deepEqual(rows.map(rowIcon), [undefined, "play", undefined, "clock", undefined]);
  }
});
test("demo and live behave as before (same rows as a catalog without the flag)", () => {
  for (const mode of ["demo", "live"]) {
    const c: any = { ...cat, series: { ...cat.series, monetization: mode } };
    assert.deepEqual(episodeRows(c, defaultState(), NOW, 2), episodeRows(cat, defaultState(), NOW, 2));
  }
  assert.deepEqual(episodeRows(demo(), defaultState(), NOW, 2).map(rowIcon), [undefined, "play", "lock", "clock", "lock"]);
});
test("off: persisted entitlements are not read as changes (state untouched)", () => {
  const s = { ...defaultState(), entitlements: { weeklyUntil: NOW + 5, episodes: [3] } };
  const before = JSON.stringify(s);
  episodeRows(off(), s, NOW, 1); myListItem(off(), { ...s, myList: true }, NOW);
  assert.equal(JSON.stringify(s), before);
});
test("nextActionFor: off never returns paywall; demo equals nextAction; soon/end unchanged", () => {
  const e = defaultState().entitlements;
  assert.deepEqual(nextActionFor({ catalog: cat, currentN: 2, entitlements: e, now: NOW }), { type: "paywall", n: 3 });
  assert.deepEqual(nextActionFor({ catalog: demo(), currentN: 2, entitlements: e, now: NOW }), { type: "paywall", n: 3 });
  assert.deepEqual(nextActionFor({ catalog: off(), currentN: 2, entitlements: e, now: NOW }), { type: "play", n: 3 });
  assert.deepEqual(nextActionFor({ catalog: off(), currentN: 3, entitlements: e, now: NOW }), { type: "soon", n: 4 });
  assert.deepEqual(nextActionFor({ catalog: off(), currentN: 5, entitlements: e, now: NOW }), { type: "end", n: null });
});
test("myListItem off: first open episode is 1, continue/after use every playable episode", () => {
  const s = { ...defaultState(), myList: true };
  assert.deepEqual(myListItem(off(), { ...s, last: 3, progress: {} }, NOW), { n: 5, kind: "continue" });
  assert.deepEqual(myListItem(cat, { ...s, last: 3, progress: {} }, NOW), { n: 1, kind: "watch" }, "demo: 3 is locked so it starts over");
  assert.deepEqual(myListItem(off(), { ...s, last: 5, progress: {} }, NOW), { n: 1, kind: "again" });
});
