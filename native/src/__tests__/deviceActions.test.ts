import { readFileSync } from "fs";
import { join } from "path";
import assert from "../testing/assert";
import * as A from "../core/deviceActions";
import { MIN_SAVE_SEC } from "../core/progress";
import { MAX_SERIES, MAX_HISTORY, MAX_REMINDERS, MAX_ITEMS, defaultDevice, sanitizeDevice } from "../core/device";
import type { DeviceState, LikeRef, Reminder, SeriesDevice, HistoryEntry } from "../core/device";

const f = JSON.parse(readFileSync(join(__dirname, "../../../shared/contract/device.actions.cases.json"), "utf8"));
const T0 = 1_700_000_000_000;
const ACTIONS = [
  "recordPlayed", "markEnded", "toggleLike", "toggleMyList", "removeFromMyList", "restoreMyList", "removeLike", "restoreLike",
  "clearHistory", "restoreHistory", "setReminder", "removeReminder", "takeDueReminders", "addRecentSearch", "removeRecentSearch",
  "clearRecentSearches", "setSetting", "completeFirstRun", "dismissTip", "grantWeekly", "grantEpisode", "resetDevice",
];
const call = (fn: string, ...args: any[]): any => (A as Record<string, (...a: any[]) => any>)[fn](...args);
const clone = <T>(x: T): T => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
const stateOf = (k: any): any => ("rawState" in k ? k.rawState : { ...defaultDevice(), ...clone(k.state) });

test("exports exactly the ADR-010 1.4 action list (dueReminders is a selector in library)", () => {
  assert.deepEqual(Object.keys(A).sort(), [...ACTIONS].sort());
});
test("shared contract: >= 100 cases, known fns, every action covered with a change and an identity case", () => {
  assert.ok(f.cases.length >= 100);
  for (const k of f.cases) assert.ok(ACTIONS.includes(k.fn), k.name);
  for (const fn of ACTIONS) {
    assert.ok(f.cases.some((k: any) => k.fn === fn && !k.same), `${fn}: change case`);
    assert.ok(f.cases.some((k: any) => k.fn === fn && k.same), `${fn}: identity case`);
  }
});
test("shared contract: every case (immutable; identity on invalid input; sanitizeDevice fixed point)", () => {
  for (const k of f.cases) {
    const s = stateOf(k);
    const before = JSON.stringify(s);
    const out = call(k.fn, s, ...clone(k.args));
    assert.equal(JSON.stringify(s), before, `${k.name}: input not mutated`);
    if (k.same) { assert.equal(out, s, `${k.name}: same object`); continue; }
    assert.notEqual(out, s, `${k.name}: new object`);
    assert.deepEqual(out, { ...defaultDevice(), ...k.expect }, k.name);
    assert.deepEqual(sanitizeDevice(out, NaN), out, `${k.name}: sanitize fixed point`);
  }
});

// --- outside the contract: round trips, caps, reuse, robustness
const H = (n: number, at: number, seriesId = "room-12"): HistoryEntry => ({ seriesId, n, at, position: 10, duration: 69, finished: false });
test("Undo round trips restore the exact previous state", () => {
  const s: DeviceState = { ...defaultDevice(), myList: ["a", "room-12", "b"], likes: [{ seriesId: "a", n: 1 }, { seriesId: "room-12", n: 2 }, { seriesId: "b", n: 3 }],
    history: [H(3, T0), H(2, T0 - 1), H(1, T0 - 2)] };
  for (const id of s.myList) assert.deepEqual(A.restoreMyList(A.removeFromMyList(s, id), id, s.myList.indexOf(id)), s, id);
  s.likes.forEach((l, i) => assert.deepEqual(A.restoreLike(A.removeLike(s, l.seriesId, l.n), l.seriesId, l.n, i), s, `${l.seriesId}/${l.n}`));
  assert.deepEqual(A.restoreHistory(A.clearHistory(s), s.history), s);
});
test("recordPlayed reuses MIN_SAVE_SEC from progress", () => {
  const s = defaultDevice();
  assert.equal(A.recordPlayed(s, "room-12", 1, MIN_SAVE_SEC - 0.001, 60, T0), s);
  assert.equal(A.recordPlayed(s, "room-12", 1, MIN_SAVE_SEC, 60, T0).series["room-12"].progress["1"], MIN_SAVE_SEC);
});
test("history: one entry per episode, newest first, max MAX_HISTORY", () => {
  let s = defaultDevice();
  for (let n = 1; n <= MAX_HISTORY + 5; n++) s = A.recordPlayed(s, "room-12", n, 10, 60, T0 + n);
  assert.equal(s.history.length, MAX_HISTORY);
  assert.equal(s.history[0].n, MAX_HISTORY + 5);
  s = A.recordPlayed(s, "room-12", 100, 20, 60, T0 + 999);
  assert.equal(s.history.length, MAX_HISTORY);
  assert.deepEqual([s.history[0].n, s.history.filter((h) => h.n === 100).length], [100, 1]);
});
test("a new series beyond MAX_SERIES is refused (same object); existing series still update", () => {
  const series: Record<string, SeriesDevice> = {}; for (let i = 0; i < MAX_SERIES; i++) series[`s${i}`] = { last: 1, progress: {}, finished: [], unlocked: [] };
  const s: DeviceState = { ...defaultDevice(), series };
  assert.equal(A.recordPlayed(s, "new-one", 1, 10, 60, T0), s);
  assert.equal(A.markEnded(s, "new-one", 1, 60, T0), s);
  assert.equal(A.grantEpisode(s, "new-one", 1, T0), s);
  assert.notEqual(A.recordPlayed(s, "s0", 1, 10, 60, T0), s);
});
test("reminders: full list refuses a new one; likes and myList drop the oldest at MAX_ITEMS", () => {
  const reminders: Reminder[] = []; for (let n = 1; n <= MAX_REMINDERS; n++) reminders.push({ seriesId: "room-12", n, at: null, createdAt: T0 });
  const r: DeviceState = { ...defaultDevice(), reminders };
  assert.equal(A.setReminder(r, "other", 1, null, T0), r);
  const likes: LikeRef[] = []; for (let n = 1; n <= MAX_ITEMS; n++) likes.push({ seriesId: "room-12", n });
  const l = A.toggleLike({ ...defaultDevice(), likes }, "other", 1, T0).likes;
  assert.deepEqual([l.length, l[0], l[MAX_ITEMS - 1]], [MAX_ITEMS, { seriesId: "other", n: 1 }, { seriesId: "room-12", n: MAX_ITEMS - 1 }]);
  const myList: string[] = []; for (let i = 0; i < MAX_ITEMS; i++) myList.push(`s${i}`);
  const m = A.toggleMyList({ ...defaultDevice(), myList }, "new-one").myList;
  assert.deepEqual([m.length, m[0], m[MAX_ITEMS - 1]], [MAX_ITEMS, "new-one", `s${MAX_ITEMS - 2}`]);
});
test("never throws on junk arguments; junk state comes back as is", () => {
  const junk: unknown[] = [undefined, null, NaN, Infinity, -1, 0, 1.5, "", "x", "__proto__", {}, [], () => 1, Symbol("s"), BigInt(10)];
  const s = defaultDevice();
  for (const fn of ACTIONS) {
    for (const a of junk) {
      for (const st of [s, a]) {
        const out = call(fn, st, a, a, a, a, a);
        if (st !== s) assert.equal(out, st, `${fn}: junk state`);
        else assert.deepEqual(sanitizeDevice(out, NaN), out, `${fn}: still valid`);
      }
    }
  }
});
test("resetDevice: RT-14 scan of a large series map stays bounded", () => {
  const series: Record<string, SeriesDevice> = {};
  for (let i = 0; i < MAX_SERIES; i++) series[`s${i}`] = { last: 1, progress: { "1": 5 }, finished: [1], unlocked: i % 2 ? [2] : [] };
  const out = A.resetDevice({ ...defaultDevice(), series }, { alsoLikesAndList: true });
  assert.equal(Object.keys(out.series).length, MAX_SERIES / 2);
  assert.deepEqual(out.series.s1, { last: null, progress: {}, finished: [], unlocked: [2] });
});
