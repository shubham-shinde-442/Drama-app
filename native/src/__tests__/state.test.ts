import assert from "../testing/assert";
import { STATE_KEY, defaultState, sanitizeState, loadState, saveState, resetDemo, setSetting, markNoticeShown, setLike, toggleMyList } from "../core/state";
import { MemStorage, ThrowingStorage, WriteFailStorage, DAY } from "../testing/helpers";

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
  assert.deepEqual(r.state, defaultState()); assert.equal(r.persistent, true);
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

test("likes / myList: older state without the fields loads with defaults", () => {
  const r = sanitizeState({ v: 1, last: 2, progress: {}, entitlements: {}, settings: {}, noticeShown: {} }, T0);
  assert.deepEqual(r.likes, []); assert.equal(r.myList, false); assert.equal(r.last, 2);
});
test("sanitize likes: ints >= 1 only, deduped, sorted, capped; wrong shapes rejected", () => {
  assert.deepEqual(sanitizeState({ v: 1, likes: [3, 1, 3, 0, -2, 1.5, "2", null, 2] }, T0).likes, [1, 2, 3]);
  assert.deepEqual(sanitizeState({ v: 1, likes: "1,2" }, T0).likes, []);
  assert.deepEqual(sanitizeState({ v: 1, likes: { 0: 1 } }, T0).likes, []);
  const big = Array.from({ length: 5000 }, (_, i) => i + 1);
  assert.equal(sanitizeState({ v: 1, likes: big }, T0).likes.length, 1000);
  assert.equal(sanitizeState({ v: 1, myList: "yes" }, T0).myList, false);
  assert.equal(sanitizeState({ v: 1, myList: true }, T0).myList, true);
});
test("setLike is immutable, idempotent, validates n", () => {
  const s = defaultState();
  const a = setLike(s, 2, true);
  assert.deepEqual(a.likes, [2]); assert.deepEqual(s.likes, []);
  assert.deepEqual(setLike(a, 2, true).likes, [2]);
  assert.deepEqual(setLike(setLike(a, 1, true), 2, false).likes, [1]);
  assert.equal(setLike(s, 0, true), s); assert.equal(setLike(s, 1.5, true), s);
  assert.equal(setLike(s, 2, "x" as any), s);
});
test("toggleMyList flips", () => {
  const s = defaultState();
  assert.equal(toggleMyList(s).myList, true); assert.equal(toggleMyList(toggleMyList(s)).myList, false); assert.equal(s.myList, false);
});
test("resetDemo keeps likes and myList (preferences, not demo data)", () => {
  const s = { ...defaultState(), likes: [1, 2], myList: true, last: 2 };
  const r = resetDemo(s);
  assert.deepEqual(r.likes, [1, 2]); assert.equal(r.myList, true); assert.equal(r.last, null);
});
test("likes and myList survive save + load", () => {
  const st = new MemStorage(); const s = { ...defaultState(), likes: [2], myList: true };
  saveState(st, s);
  const l = loadState(st, T0).state;
  assert.deepEqual(l.likes, [2]); assert.equal(l.myList, true);
});
