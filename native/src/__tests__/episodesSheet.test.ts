import assert from "../testing/assert";
import { episodeRows, myListItem } from "../core/episodes";
import { defaultState } from "../core/state";
import { sampleCatalog } from "../testing/helpers";

const cat = sampleCatalog() as any;
const NOW = 1_700_000_000_000;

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
