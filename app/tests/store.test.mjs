import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../core/store.js";
import { MemStorage, ThrowingStorage, WriteFailStorage, DAY } from "./helpers.mjs";

const T0 = 1_700_000_000_000;
const mk = (st, extra = {}) => { let t = T0; const clock = { now: () => t, set: (v) => (t = v) }; return { clock, store: createStore({ getStorage: () => st, now: clock.now, ...extra }) }; };

test("update persists and notifies", () => {
  const st = new MemStorage(); const { store } = mk(st); const seen = [];
  store.subscribe((s) => seen.push(s.last));
  store.update((s) => ({ ...s, last: 2 }));
  assert.equal(store.get().last, 2); assert.deepEqual(seen, [2]);
  assert.equal(JSON.parse(st.getItem("r12:v1")).last, 2);
  assert.equal(store.isPersistent(), true);
});
test("blocked storage: works in memory, flags non-persistent, notice only once", () => {
  const { store } = mk(new ThrowingStorage());
  assert.equal(store.isPersistent(), false);
  store.update((s) => ({ ...s, last: 4 }));
  assert.equal(store.get().last, 4);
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
  store.update((s) => ({ ...s, last: 1 }));
  assert.equal(store.isPersistent(), false); assert.equal(store.get().last, 1);
  assert.equal(store.takeStorageNotice(), true);
});
test("weekly pass expiry via injected clock", () => {
  const { store, clock } = mk(new MemStorage());
  store.grantWeekly();
  assert.equal(store.entitlements().weeklyUntil, T0 + 7 * DAY);
  clock.set(T0 + 7 * DAY - 1); assert.equal(store.isWeeklyActive(), true);
  clock.set(T0 + 7 * DAY); assert.equal(store.isWeeklyActive(), false);
});
test("grantEpisode via store", () => {
  const { store } = mk(new MemStorage()); store.grantEpisode(3);
  assert.deepEqual(store.entitlements().episodes, [3]);
});
test("reload sees the same data; reset clears", () => {
  const st = new MemStorage(); const a = mk(st).store; a.grantWeekly(); a.update((s) => ({ ...s, last: 2 }));
  const b = mk(st).store; assert.equal(b.get().last, 2); assert.ok(b.entitlements().weeklyUntil > 0);
  b.resetDemo(); assert.equal(b.get().last, null);
  assert.equal(mk(st).store.get().last, null);
});
test("subscriber that throws does not break update; unsubscribe works", () => {
  const { store } = mk(new MemStorage()); let n = 0;
  store.subscribe(() => { throw new Error("x"); });
  const off = store.subscribe(() => n++);
  store.update((s) => ({ ...s, last: 1 })); off(); store.update((s) => ({ ...s, last: 2 }));
  assert.equal(n, 1); assert.equal(store.get().last, 2);
});
test("update returning garbage is sanitised", () => {
  const { store } = mk(new MemStorage());
  store.update(() => ({ v: 1, last: "zz", progress: 5 }));
  assert.equal(store.get().last, null); assert.deepEqual(store.get().progress, {});
  store.update(() => { throw new Error("bad fn"); });
  assert.equal(store.get().last, null, "throwing updater leaves state intact");
});
