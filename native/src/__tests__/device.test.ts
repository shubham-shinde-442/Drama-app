import { readFileSync } from "fs";
import { join } from "path";
import assert from "../testing/assert";
import {
  DEVICE_KEY, STATE_KEY_V1, LEGACY_SERIES_ID, MAX_SERIES, MAX_HISTORY, MAX_REMINDERS, MAX_RECENT, MAX_QUERY, MAX_TIPS,
  defaultDevice, sanitizeDevice, migrateV1, loadDevice, saveDevice, seriesView, withSeriesView,
} from "../core/device";
import type { DeviceState } from "../core/device";
import { MemStorage, ThrowingStorage, WriteFailStorage } from "../testing/helpers";

const f = JSON.parse(readFileSync(join(__dirname, "../../../shared/contract/device.cases.json"), "utf8"));
const T0 = 1_700_000_000_000;
const stored = (v: any): string => (typeof v === "string" ? v : v && typeof v === "object" && "$pad" in v ? JSON.stringify(v.json) + " ".repeat(v.$pad) : JSON.stringify(v));
const byFn = (fn: string): any[] => f.cases.filter((k: any) => k.fn === fn);

test("constants and limits", () => {
  assert.equal(DEVICE_KEY, "r12:v2");
  assert.equal(STATE_KEY_V1, "r12:v1");
  assert.equal(LEGACY_SERIES_ID, "room-12");
  assert.deepEqual([MAX_SERIES, MAX_HISTORY, MAX_REMINDERS, MAX_RECENT, MAX_QUERY, MAX_TIPS], [200, 200, 200, 10, 100, 20]);
});
test("LEGACY_SERIES_ID is the first series of both shipped catalogs", () => {
  for (const p of ["../data/catalog.json", "../../../app/data/catalog.json"]) {
    const c = JSON.parse(readFileSync(join(__dirname, p), "utf8"));
    assert.equal(c.series[0].id, LEGACY_SERIES_ID, p);
  }
});
test("defaultDevice returns fresh objects", () => {
  const a = defaultDevice(), b = defaultDevice();
  assert.deepEqual(a, b); assert.notEqual(a.settings, b.settings); assert.notEqual(a.likes, b.likes);
});

test("shared contract: device.cases.json has >= 40 cases and every fn is known", () => {
  assert.ok(f.cases.length >= 40);
  for (const k of f.cases) assert.ok(["sanitizeDevice", "migrateV1", "loadDevice", "seriesView", "withSeriesView"].includes(k.fn), k.name);
});
test("shared contract: sanitizeDevice", () => {
  for (const k of byFn("sanitizeDevice")) assert.deepEqual(sanitizeDevice(k.input, k.now), k.expect, k.name);
});
test("shared contract: sanitizeDevice is idempotent on every expected state", () => {
  for (const k of [...byFn("sanitizeDevice"), ...byFn("migrateV1")]) assert.deepEqual(sanitizeDevice(k.expect, k.now), k.expect, k.name);
});
test("shared contract: migrateV1", () => {
  for (const k of byFn("migrateV1")) assert.deepEqual(migrateV1(k.input, k.now), k.expect, k.name);
});
test("shared contract: loadDevice", () => {
  for (const k of byFn("loadDevice")) {
    const init: Record<string, string> = {}; for (const [key, v] of Object.entries(k.storage)) init[key] = stored(v);
    const s = new MemStorage(init);
    assert.deepEqual(loadDevice(s, k.now), k.expect, k.name);
    for (const [key, v] of Object.entries(k.storageAfter)) {
      const txt = s.getItem(key);
      if (v === null) assert.equal(txt, null, `${k.name}: ${key} absent`);
      else assert.deepEqual(JSON.parse(txt), v, `${k.name}: ${key}`);
    }
  }
});
test("shared contract: seriesView", () => {
  for (const k of byFn("seriesView")) assert.deepEqual(seriesView(k.state, k.id), k.expect, k.name);
});
test("shared contract: withSeriesView (immutable; invalid input returns the same object)", () => {
  for (const k of byFn("withSeriesView")) {
    const before = JSON.stringify(k.state);
    assert.deepEqual(withSeriesView(k.state, k.id, k.view), k.expect, k.name);
    assert.equal(JSON.stringify(k.state), before, `${k.name}: input not mutated`);
  }
  const s: DeviceState = byFn("withSeriesView")[0].state;
  assert.equal(withSeriesView(s, "Bad Id", {}), s);
  assert.equal(withSeriesView(s, "room-12", null), s);
});
test("seriesView -> withSeriesView round trip on every contract state", () => {
  for (const k of [...byFn("sanitizeDevice"), ...byFn("migrateV1")]) {
    for (const id of [...Object.keys(k.expect.series), LEGACY_SERIES_ID, "absent"]) {
      assert.deepEqual(withSeriesView(k.expect, id, seriesView(k.expect, id)), k.expect, `${k.name}: ${id}`);
    }
  }
});

// --- platform storage behaviour (outside the contract; native has no v0 keys)
test("no storage / throwing storage -> defaults, not persistent", () => {
  for (const g of [null, undefined, () => { throw new Error("denied"); }, new ThrowingStorage(), {}]) {
    assert.deepEqual(loadDevice(g, T0), { state: defaultDevice(), persistent: false, migrated: false, newer: false });
  }
});
test("v1 present but saving v2 fails -> migrated in memory, v1 kept for the next try", () => {
  const v1 = { v: 1, last: 2, progress: { "2": 9 }, likes: [], myList: false };
  const s = new WriteFailStorage({ [STATE_KEY_V1]: JSON.stringify(v1) });
  const r = loadDevice(s, T0);
  assert.equal(r.migrated, true); assert.equal(r.persistent, true);
  assert.deepEqual(r.state.series[LEGACY_SERIES_ID].progress, { "2": 9 });
  assert.notEqual(s.getItem(STATE_KEY_V1), null);
  assert.equal(s.getItem(DEVICE_KEY), null);
});
test("v1 read fails after v2 is absent -> defaults, not persistent (never writes over unknown v1 data)", () => {
  const s = new MemStorage({ [STATE_KEY_V1]: "{}" });
  const get = s.getItem.bind(s);
  s.getItem = (k: string) => { if (k === STATE_KEY_V1) throw new Error("blocked"); return get(k); };
  assert.deepEqual(loadDevice(s, T0), { state: defaultDevice(), persistent: false, migrated: false, newer: false });
});
test("native: v0 keys are ignored (the native app never had them)", () => {
  const s = new MemStorage({ r12_unlocked: "true", r12_progress: JSON.stringify({ "3": 12 }), r12_last: "3" });
  assert.deepEqual(loadDevice(s, T0), { state: defaultDevice(), persistent: true, migrated: false, newer: false });
  assert.equal(s.getItem("r12_progress"), JSON.stringify({ "3": 12 }));
});
test("saveDevice: writes r12:v2 JSON; false (never throws) on failure", () => {
  const s = new MemStorage(); const st = defaultDevice();
  assert.equal(saveDevice(s, st), true);
  assert.deepEqual(JSON.parse(s.getItem(DEVICE_KEY)), st);
  assert.equal(saveDevice(new WriteFailStorage(), st), false);
  assert.equal(saveDevice(new ThrowingStorage(), st), false);
  assert.equal(saveDevice(null, st), false);
});
test("newer guard: state from a newer app is never written over by load", () => {
  const txt = JSON.stringify({ v: 3, hello: "future" });
  const s = new MemStorage({ [DEVICE_KEY]: txt });
  assert.equal(loadDevice(s, T0).newer, true);
  assert.equal(s.getItem(DEVICE_KEY), txt);
});
test("RT-14 scan caps: huge maps and lists are bounded and fast", () => {
  const progress: Record<string, number> = {}; for (let i = 0; i < 50_000; i++) progress[`x${i}`] = 1; progress["1"] = 5;
  const series: Record<string, unknown> = {}; for (let i = 0; i < 50_000; i++) series[`Bad${i}`] = {}; series.ok = { last: 1, progress };
  const big = { v: 2, series, likes: new Array(100_000).fill({ seriesId: "a", n: 1 }), myList: new Array(100_000).fill("BAD"),
    history: new Array(100_000).fill(null), recentSearches: new Array(100_000).fill(" ") };
  const t = Date.now();
  const out = sanitizeDevice(big, T0);
  assert.ok(Date.now() - t < 1000, "bounded work");
  assert.deepEqual(out.series, {});
  assert.deepEqual(out.likes, [{ seriesId: "a", n: 1 }]);
  assert.deepEqual(out.myList, []); assert.deepEqual(out.history, []); assert.deepEqual(out.recentSearches, []);
  assert.deepEqual(sanitizeDevice({ v: 2, series: { ok: { progress } } }, T0).series.ok.progress, { "1": 5 });
});
test("likes and myList cap at 1000", () => {
  const likes = []; for (let i = 1; i <= 1200; i++) likes.push({ seriesId: "a", n: i });
  const myList = []; for (let i = 0; i < 1200; i++) myList.push(`s${i}`);
  const out = sanitizeDevice({ v: 2, likes, myList }, T0);
  assert.equal(out.likes.length, 1000); assert.deepEqual(out.likes[0], { seriesId: "a", n: 1 });
  assert.equal(out.myList.length, 1000); assert.equal(out.myList[999], "s999");
});
test("prototype keys in stored JSON never reach the state", () => {
  const raw = JSON.parse('{"v":2,"series":{"__proto__":{"last":1},"constructor":{"last":2}},"settings":{"__proto__":{"muted":true}}}');
  const out = sanitizeDevice(raw, T0);
  assert.equal(Object.getPrototypeOf(out.series), Object.prototype);
  assert.deepEqual(Object.keys(out.series), ["constructor"]);
  assert.equal(out.settings.muted, false);
});
