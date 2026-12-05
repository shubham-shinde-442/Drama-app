import test from "node:test";
import assert from "node:assert/strict";
import { STATE_KEY, defaultState, sanitizeState, loadState, saveState, resetDemo, setSetting, markNoticeShown } from "../core/state.js";
import { MemStorage, ThrowingStorage, WriteFailStorage, DAY } from "./helpers.mjs";

const T0 = 1_700_000_000_000;

test("key and defaults", () => {
  assert.equal(STATE_KEY, "r12:v1");
  const s = defaultState();
  assert.deepEqual(s, { v: 1, last: null, progress: {}, entitlements: { weeklyUntil: 0, episodes: [] },
    settings: { muted: false, captions: true }, noticeShown: { storage: false }, likes: [], myList: false });
  assert.notEqual(defaultState().progress, s.progress, "fresh objects");
});
test("sanitize keeps valid data", () => {
  const raw = { v: 1, last: 2, progress: { 1: 31.4, 2: 12 }, entitlements: { weeklyUntil: T0 + DAY, episodes: [4, 3] },
    settings: { muted: true, captions: false }, noticeShown: { storage: true } };
  const s = sanitizeState(raw, T0);
  assert.equal(s.last, 2); assert.deepEqual(s.progress, { 1: 31.4, 2: 12 });
  assert.equal(s.entitlements.weeklyUntil, T0 + DAY); assert.deepEqual(s.entitlements.episodes, [3, 4]);
  assert.deepEqual(s.settings, { muted: true, captions: false }); assert.equal(s.noticeShown.storage, true);
});
test("sanitize repairs wrong types per field", () => {
  const s = sanitizeState({ v: 1, last: "2", progress: { 1: "x", 2: -4, 3: NaN, 4: 10, abc: 5, 0: 3 }, entitlements: { weeklyUntil: "no", episodes: [1, "2", -1, 2.5, 7] },
    settings: { muted: "yes", captions: 0 }, noticeShown: null }, T0);
  assert.equal(s.last, null);
  assert.deepEqual(s.progress, { 4: 10 });
  assert.equal(s.entitlements.weeklyUntil, 0);
  assert.deepEqual(s.entitlements.episodes, [1, 7]);
  assert.deepEqual(s.settings, { muted: false, captions: true }, "bad booleans -> defaults (captions ON)");
  assert.equal(s.noticeShown.storage, false);
});
test("sanitize rejects non-objects and unknown versions", () => {
  for (const bad of [null, undefined, 5, "x", [], true]) assert.deepEqual(sanitizeState(bad, T0), defaultState());
  assert.deepEqual(sanitizeState({ v: 2, last: 3, progress: { 1: 4 } }, T0), defaultState(), "future version -> reset");
  assert.deepEqual(sanitizeState({ last: 3 }, T0), defaultState(), "missing version -> reset");
});
test("sanitize clamps a pass further in the future than 7 days (clock tamper / clock moved back)", () => {
  const s = sanitizeState({ v: 1, entitlements: { weeklyUntil: T0 + 400 * DAY, episodes: [] } }, T0);
  assert.equal(s.entitlements.weeklyUntil, T0 + 7 * DAY);
});
test("load: nothing stored -> defaults, persistent", () => {
  const st = new MemStorage();
  const r = loadState(() => st, T0);
  assert.deepEqual(r.state, defaultState()); assert.equal(r.persistent, true); assert.equal(r.migrated, false);
});
test("load: save then load round-trips", () => {
  const st = new MemStorage();
  let s = defaultState(); s.last = 2; s.progress = { 2: 9 };
  assert.equal(saveState(() => st, s), true);
  assert.deepEqual(JSON.parse(st.getItem("r12:v1")).progress, { 2: 9 });
  assert.deepEqual(loadState(() => st, T0).state.progress, { 2: 9 });
});
test("load: corrupt JSON / wrong shapes -> defaults, no throw", () => {
  for (const junk of ["{not json", "null", "42", '"str"', "[]", '{"v":99}', "", "undefined"]) {
    const r = loadState(() => new MemStorage({ "r12:v1": junk }), T0);
    assert.deepEqual(r.state, defaultState(), junk);
    assert.equal(r.persistent, true);
  }
});
test("load: storage that throws on every call -> defaults, not persistent", () => {
  const r = loadState(() => new ThrowingStorage(), T0);
  assert.deepEqual(r.state, defaultState()); assert.equal(r.persistent, false);
});
test("load: storage getter that throws (blocked cookies) / null / undefined", () => {
  for (const f of [() => { throw new Error("SecurityError"); }, () => null, () => undefined, null, undefined]) {
    const r = loadState(f, T0);
    assert.deepEqual(r.state, defaultState()); assert.equal(r.persistent, false);
  }
});
test("save: failing storage returns false, never throws", () => {
  assert.equal(saveState(() => new WriteFailStorage(), defaultState()), false);
  assert.equal(saveState(() => new ThrowingStorage(), defaultState()), false);
  assert.equal(saveState(() => { throw new Error("x"); }, defaultState()), false);
  assert.equal(saveState(null, defaultState()), false);
});
test("migrate v0 keys -> r12:v1, then remove old keys", () => {
  const st = new MemStorage({ r12_unlocked: "true", r12_progress: '{"1":20.5,"2":"bad"}', r12_last: "2" });
  const r = loadState(() => st, T0);
  assert.equal(r.migrated, true);
  assert.equal(r.state.last, 2);
  assert.deepEqual(r.state.progress, { 1: 20.5 });
  assert.equal(r.state.entitlements.weeklyUntil, T0 + 7 * DAY, "v0 unlock -> a fresh 7 day pass");
  assert.equal(st.getItem("r12_unlocked"), null); assert.equal(st.getItem("r12_progress"), null); assert.equal(st.getItem("r12_last"), null);
  assert.ok(st.getItem("r12:v1"), "v1 written");
  const again = loadState(() => st, T0 + 1000);
  assert.equal(again.migrated, false); assert.equal(again.state.last, 2);
});
test("migrate: partial/garbage v0 keys", () => {
  const st = new MemStorage({ r12_unlocked: "false", r12_progress: "null", r12_last: "{oops" });
  const r = loadState(() => st, T0);
  assert.equal(r.state.entitlements.weeklyUntil, 0);
  assert.deepEqual(r.state.progress, {}); assert.equal(r.state.last, null);
});
test("migrate: v0 keys are kept if the v1 write fails", () => {
  const st = new WriteFailStorage({ r12_last: "3" });
  const r = loadState(() => st, T0);
  assert.equal(r.state.last, 3);
  assert.equal(st.getItem("r12_last"), "3");
});
test("v1 key wins over v0 keys", () => {
  const v1 = defaultState(); v1.last = 1;
  const st = new MemStorage({ "r12:v1": JSON.stringify(v1), r12_last: "3" });
  assert.equal(loadState(() => st, T0).state.last, 1);
});
test("resetDemo clears pass, coin unlocks, progress, last; keeps settings", () => {
  let s = defaultState(); s.last = 3; s.progress = { 3: 5 }; s.entitlements = { weeklyUntil: T0 + DAY, episodes: [3] }; s.settings.captions = false;
  const r = resetDemo(s);
  assert.equal(r.last, null); assert.deepEqual(r.progress, {}); assert.deepEqual(r.entitlements, { weeklyUntil: 0, episodes: [] });
  assert.equal(r.settings.captions, false);
  assert.equal(s.last, 3, "input untouched");
});
test("setSetting is immutable and validates", () => {
  const s = defaultState();
  assert.equal(setSetting(s, "captions", false).settings.captions, false);
  assert.equal(s.settings.captions, true);
  assert.equal(setSetting(s, "muted", true).settings.muted, true);
  assert.equal(setSetting(s, "captions", "no").settings.captions, true, "non-boolean ignored");
  assert.deepEqual(setSetting(s, "bogus", true).settings, s.settings, "unknown key ignored");
});
test("markNoticeShown", () => {
  assert.equal(markNoticeShown(defaultState(), "storage").noticeShown.storage, true);
});

test("X-8 size caps on episodes and progress", () => {
  const eps = Array.from({ length: 5000 }, (_, i) => i + 1);
  const prog = Object.fromEntries(eps.map((n) => [n, 5]));
  const s = sanitizeState({ v: 1, entitlements: { weeklyUntil: 0, episodes: eps }, progress: prog }, T0);
  assert.ok(s.entitlements.episodes.length <= 1000); assert.ok(Object.keys(s.progress).length <= 1000);
});

import { toggleLike, toggleMyList, setLike, sanitizeLikes } from "../core/state.js";
test("old saved state without likes/myList loads with defaults, key unchanged", () => {
  const st = new MemStorage(); st.setItem(STATE_KEY, JSON.stringify({ v: 1, last: 2, progress: { 1: 5 }, entitlements: { weeklyUntil: 0, episodes: [] }, settings: { muted: false, captions: true }, noticeShown: { storage: false } }));
  const { state } = loadState(() => st, T0);
  assert.deepEqual(state.likes, []); assert.equal(state.myList, false); assert.equal(state.last, 2);
});
test("sanitize repairs likes/myList", () => {
  const s = sanitizeState({ v: 1, likes: [3, 1, 3, "2", -1, 2.5, 0], myList: "yes" }, T0);
  assert.deepEqual(s.likes, [1, 3]); assert.equal(s.myList, false);
  assert.deepEqual(sanitizeLikes("x"), []);
  assert.equal(sanitizeState({ v: 1, myList: true }, T0).myList, true);
});
test("toggleLike / setLike are pure, immutable and ignore bad input", () => {
  const s0 = defaultState(); const snap = JSON.stringify(s0);
  const s1 = toggleLike(s0, 2); assert.deepEqual(s1.likes, [2]); assert.equal(JSON.stringify(s0), snap);
  const s2 = toggleLike(toggleLike(s1, 1), 2); assert.deepEqual(s2.likes, [1]);
  for (const bad of [0, -1, 1.5, "1", null, undefined]) assert.equal(toggleLike(s0, bad), s0);
  assert.equal(setLike(s1, 2, true), s1); assert.equal(setLike(s1, 2, "x"), s1);
});
test("toggleMyList flips and does not mutate", () => {
  const s0 = defaultState(); const s1 = toggleMyList(s0);
  assert.equal(s1.myList, true); assert.equal(s0.myList, false); assert.equal(toggleMyList(s1).myList, false);
});
test("resetDemo keeps likes and myList", () => {
  const s = toggleMyList(toggleLike(defaultState(), 3));
  const r = resetDemo(s); assert.deepEqual(r.likes, [3]); assert.equal(r.myList, true);
});
test("store persists likes and myList (device state v2)", async () => {
  const { createStore } = await import("../core/store.js");
  const { seriesView, LEGACY_SERIES_ID: SID } = await import("../core/device.js");
  const st = new MemStorage(); const a = createStore({ getStorage: () => st, now: () => T0 });
  a.toggleLike(SID, 2); a.toggleMyList(SID);
  const b = createStore({ getStorage: () => st, now: () => T0 });
  assert.deepEqual(b.get().likes, [{ seriesId: SID, n: 2 }]); assert.deepEqual(b.get().myList, [SID]);
  const v = seriesView(b.get(), SID); assert.deepEqual([v.likes, v.myList], [[2], true]);
});
