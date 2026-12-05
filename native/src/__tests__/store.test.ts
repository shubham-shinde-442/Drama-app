import assert from "../testing/assert";
import { createStore } from "../core/store";
import { DEVICE_KEY, STATE_KEY_V1, LEGACY_SERIES_ID as SID, seriesView } from "../core/device";
import { recordPlayed, resetDevice } from "../core/deviceActions";
import { MemStorage, ThrowingStorage, WriteFailStorage, DAY } from "../testing/helpers";

const T0 = 1_700_000_000_000;
const mk = (st, extra = {}) => { let t = T0; const clock = { now: () => t, set: (v) => (t = v) }; return { clock, store: createStore({ getStorage: () => st, now: clock.now, ...extra }) }; };
const last = (store) => seriesView(store.get(), SID).last;
const play = (n) => (s) => recordPlayed(s, SID, n, 10, 60, T0);

test("update persists v2 and notifies", () => {
  const st = new MemStorage(); const { store } = mk(st); const seen = [];
  store.subscribe((s) => seen.push(seriesView(s, SID).last));
  store.update(play(2));
  assert.equal(last(store), 2); assert.deepEqual(seen, [2]);
  assert.equal(JSON.parse(st.getItem(DEVICE_KEY)).series[SID].last, 2);
  assert.equal(st.getItem(STATE_KEY_V1), null);
  assert.equal(store.isPersistent(), true);
});
test("v1 data migrates once on load: v2 written, v1 removed, then read from v2", () => {
  const st = new MemStorage({ [STATE_KEY_V1]: JSON.stringify({ v: 1, last: 3, progress: { 3: 12 }, likes: [1], myList: true }) });
  const { store } = mk(st);
  assert.deepEqual([last(store), seriesView(store.get(), SID).likes, seriesView(store.get(), SID).myList], [3, [1], true]);
  assert.equal(st.getItem(STATE_KEY_V1), null);
  assert.equal(JSON.parse(st.getItem(DEVICE_KEY)).v, 2);
  assert.equal(last(mk(st).store), 3, "second load reads v2");
});
test("stored v > 2 (newer app): defaults in memory, nothing written, notice raised", () => {
  const newer = JSON.stringify({ v: 3, future: true });
  const st = new MemStorage({ [DEVICE_KEY]: newer }); const { store } = mk(st);
  assert.equal(store.isPersistent(), false); assert.equal(store.isNewer(), true);
  store.update(play(1));
  assert.equal(last(store), 1);
  assert.equal(st.getItem(DEVICE_KEY), newer, "newer data never overwritten");
  assert.equal(store.takeStorageNotice(), true);
});
test("blocked storage: works in memory, flags non-persistent, notice only once", () => {
  const { store } = mk(new ThrowingStorage());
  assert.equal(store.isPersistent(), false);
  store.update(play(4));
  assert.equal(last(store), 4);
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
  store.update(play(1));
  assert.equal(store.isPersistent(), false); assert.equal(last(store), 1);
  assert.equal(store.takeStorageNotice(), true);
});
test("weekly pass expiry via injected clock", () => {
  const { store, clock } = mk(new MemStorage());
  store.grantWeekly();
  assert.equal(store.entitlements(SID).weeklyUntil, T0 + 7 * DAY);
  clock.set(T0 + 7 * DAY - 1); assert.equal(store.isWeeklyActive(), true);
  clock.set(T0 + 7 * DAY); assert.equal(store.isWeeklyActive(), false);
});
test("grantEpisode via store is per series", () => {
  const { store } = mk(new MemStorage()); store.grantEpisode(SID, 3);
  assert.deepEqual(store.entitlements(SID).episodes, [3]);
  assert.deepEqual(store.entitlements("other").episodes, []);
});
test("reload sees the same data; reset clears progress and keeps unlocks", () => {
  const st = new MemStorage(); const a = mk(st).store; a.grantWeekly(); a.grantEpisode(SID, 4); a.update(play(2));
  const b = mk(st).store; assert.equal(last(b), 2); assert.ok(b.entitlements(SID).weeklyUntil > 0);
  b.update((s) => resetDevice(s)); assert.equal(last(b), null);
  const c = mk(st).store; assert.equal(last(c), null); assert.deepEqual(c.entitlements(SID).episodes, [4]);
});
test("subscriber that throws does not break update; unsubscribe works", () => {
  const { store } = mk(new MemStorage()); let n = 0;
  store.subscribe(() => { throw new Error("x"); });
  const off = store.subscribe(() => n++);
  store.update(play(1)); off(); store.update(play(2));
  assert.equal(n, 1); assert.equal(last(store), 2);
});
test("update returning garbage is sanitised", () => {
  const { store } = mk(new MemStorage());
  store.update(() => ({ v: 2, series: { [SID]: { last: "zz", progress: 5 } }, likes: "x" }) as any);
  assert.equal(last(store), null); assert.deepEqual(seriesView(store.get(), SID).progress, {}); assert.deepEqual(store.get().likes, []);
  store.update(() => { throw new Error("bad fn"); });
  assert.equal(last(store), null, "throwing updater leaves state intact");
});
