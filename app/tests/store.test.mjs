import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../core/store.js";
import { seriesView, LEGACY_SERIES_ID as SID } from "../core/device.js";
import { MemStorage, ThrowingStorage, WriteFailStorage, DAY } from "./helpers.mjs";

const T0 = 1_700_000_000_000;
const mk = (st, extra = {}) => { let t = T0; const clock = { now: () => t, set: (v) => (t = v) }; return { clock, store: createStore({ getStorage: () => st, now: clock.now, ...extra }) }; };
const view = (store) => seriesView(store.get(), SID);
const setLast = (s, n) => ({ ...s, series: { ...s.series, [SID]: { last: n, progress: {}, finished: [], unlocked: [] } } });

test("update persists under r12:v2 and notifies", () => {
  const st = new MemStorage(); const { store } = mk(st); const seen = [];
  store.subscribe((s) => seen.push(seriesView(s, SID).last));
  store.update((s) => setLast(s, 2));
  assert.equal(view(store).last, 2); assert.deepEqual(seen, [2]);
  assert.equal(JSON.parse(st.getItem("r12:v2")).series[SID].last, 2);
  assert.equal(st.getItem("r12:v1"), null, "nothing written under the v1 key");
  assert.equal(store.isPersistent(), true);
});
test("v1 in storage migrates once to r12:v2 and r12:v1 is removed", () => {
  const v1 = { v: 1, last: 3, progress: { 3: 12 }, entitlements: { weeklyUntil: 0, episodes: [4] }, settings: { muted: true, captions: false }, noticeShown: { storage: false }, likes: [1, 2], myList: true };
  const st = new MemStorage({ "r12:v1": JSON.stringify(v1) });
  const { store } = mk(st);
  assert.equal(store.migrated, true);
  assert.equal(st.getItem("r12:v1"), null, "r12:v1 removed");
  const saved = JSON.parse(st.getItem("r12:v2"));
  assert.equal(saved.v, 2); assert.deepEqual(saved.series[SID], { last: 3, progress: { 3: 12 }, finished: [], unlocked: [4] });
  const v = view(store);
  assert.deepEqual([v.last, v.progress, v.entitlements.episodes, v.likes, v.myList], [3, { 3: 12 }, [4], [1, 2], true]);
  assert.deepEqual([store.get().settings.muted, store.get().settings.captions], [true, false]);
  const again = mk(st).store; // second load reads r12:v2, no second migration
  assert.equal(again.migrated, false); assert.deepEqual(again.get(), store.get());
});
test("stored v > 2 (a newer app): defaults in memory, nothing written, storage notice shows once", () => {
  const newer = JSON.stringify({ v: 3, series: { [SID]: { last: 5 } }, future: true });
  const st = new MemStorage({ "r12:v2": newer });
  const { store } = mk(st);
  assert.equal(store.isPersistent(), false);
  assert.equal(view(store).last, null);
  store.toggleLike(SID, 1); store.grantWeekly();
  assert.equal(st.getItem("r12:v2"), newer, "newer data is never overwritten");
  assert.deepEqual(view(store).likes, [1], "the session still works in memory");
  assert.equal(store.takeStorageNotice(), true); assert.equal(store.takeStorageNotice(), false);
});
test("blocked storage: works in memory, flags non-persistent, notice only once", () => {
  const { store } = mk(new ThrowingStorage());
  assert.equal(store.isPersistent(), false);
  store.update((s) => setLast(s, 4));
  assert.equal(view(store).last, 4);
  assert.equal(store.takeStorageNotice(), true);
  assert.equal(store.takeStorageNotice(), false);
});
test("healthy storage never asks for the notice", () => {
  const { store } = mk(new MemStorage()); store.update((s) => s);
  assert.equal(store.takeStorageNotice(), false);
});
test("write failure after load flips to non-persistent, state kept", () => {
  const { store } = mk(new WriteFailStorage());
  assert.equal(store.isPersistent(), true);
  store.update((s) => setLast(s, 1));
  assert.equal(store.isPersistent(), false); assert.equal(view(store).last, 1);
  assert.equal(store.takeStorageNotice(), true);
});
test("weekly pass expiry via injected clock", () => {
  const { store, clock } = mk(new MemStorage());
  store.grantWeekly();
  assert.equal(view(store).entitlements.weeklyUntil, T0 + 7 * DAY);
  clock.set(T0 + 7 * DAY - 1); assert.equal(store.isWeeklyActive(), true);
  clock.set(T0 + 7 * DAY); assert.equal(store.isWeeklyActive(), false);
});
test("grantEpisode via store", () => {
  const { store } = mk(new MemStorage()); store.grantEpisode(SID, 3);
  assert.deepEqual(view(store).entitlements.episodes, [3]);
});
test("recordPlayed / markEnded go through the actions (progress, last, history, finished)", () => {
  const st = new MemStorage(); const { store, clock } = mk(st);
  store.recordPlayed(SID, 2, 1, 60); assert.equal(view(store).last, null, "under MIN_SAVE_SEC: nothing saved");
  store.recordPlayed(SID, 2, 20, 60);
  assert.deepEqual([view(store).last, view(store).progress], [2, { 2: 20 }]);
  assert.deepEqual(store.get().history[0], { seriesId: SID, n: 2, at: T0, position: 20, duration: 60, finished: false });
  clock.set(T0 + 1000); store.markEnded(SID, 2, 60);
  assert.deepEqual([view(store).progress, view(store).finished], [{}, [2]]);
  assert.equal(store.get().history[0].finished, true);
  assert.deepEqual(seriesView(mk(st).store.get(), SID).finished, [2], "persisted");
});
test("setSetting delegates (validated per key)", () => {
  const { store } = mk(new MemStorage());
  store.setSetting("muted", true); store.setSetting("speed", 7);
  assert.deepEqual([store.get().settings.muted, store.get().settings.speed], [true, 1]);
});
test("reload sees the same data; resetDemo clears progress and entitlements, keeps likes and My List", () => {
  const st = new MemStorage(); const a = mk(st).store;
  a.grantWeekly(); a.grantEpisode(SID, 4); a.toggleLike(SID, 1); a.toggleMyList(SID); a.update((s) => ({ ...s, series: { [SID]: { ...s.series[SID], last: 2 } } }));
  const b = mk(st).store; assert.equal(view(b).last, 2); assert.ok(view(b).entitlements.weeklyUntil > 0);
  b.resetDemo();
  assert.deepEqual([view(b).last, view(b).entitlements], [null, { weeklyUntil: 0, episodes: [] }]);
  assert.deepEqual([view(b).likes, view(b).myList], [[1], true]);
  assert.equal(view(mk(st).store).last, null);
});
test("resetDevice (free mode) keeps entitlements; clearLikesAndList is the explicit extra", () => {
  const { store } = mk(new MemStorage());
  store.grantEpisode(SID, 4); store.recordPlayed(SID, 2, 20, 60); store.toggleLike(SID, 2); store.toggleMyList(SID);
  store.resetDevice();
  assert.deepEqual([view(store).last, view(store).progress, store.get().history], [null, {}, []]);
  assert.deepEqual([view(store).entitlements.episodes, view(store).likes, view(store).myList], [[4], [2], true]);
  store.clearLikesAndList();
  assert.deepEqual([store.get().likes, store.get().myList], [[], []]);
});
test("subscriber that throws does not break update; unsubscribe works", () => {
  const { store } = mk(new MemStorage()); let n = 0;
  store.subscribe(() => { throw new Error("x"); });
  const off = store.subscribe(() => n++);
  store.update((s) => setLast(s, 1)); off(); store.update((s) => setLast(s, 2));
  assert.equal(n, 1); assert.equal(view(store).last, 2);
});
test("update returning garbage is sanitised", () => {
  const { store } = mk(new MemStorage());
  store.update(() => ({ v: 2, series: { [SID]: { last: "zz", progress: 5 } }, likes: "x" }));
  assert.equal(view(store).last, null); assert.deepEqual(view(store).progress, {}); assert.deepEqual(store.get().likes, []);
  store.update(() => { throw new Error("bad fn"); });
  assert.equal(view(store).last, null, "throwing updater leaves state intact");
});
