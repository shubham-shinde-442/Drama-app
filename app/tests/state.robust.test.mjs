// RT-14 (red-team 2026-11-29): junk or huge localStorage must not stall load or every commit.
// RT-11: a separate, explicit "clear likes and My List" transition (Reset progress keeps them, like native).
import test from "node:test";
import assert from "node:assert/strict";
import { STATE_KEY, defaultState, sanitizeState, sanitizeProgress, loadState, clearLikesAndList, MAX_STATE_CHARS } from "../core/state.js";
import { createStore } from "../core/store.js";
import { DEVICE_KEY, LEGACY_SERIES_ID as SID } from "../core/device.js";
import { MemStorage } from "./helpers.mjs";

const T0 = 1_700_000_000_000;
const ms = (f) => { const a = performance.now(); const r = f(); return [r, performance.now() - a]; };
// The PoC input: 999 valid progress keys + 300k junk keys.
// Not timing-flaky: the real guard is a WORK COUNT (property reads, JSON.parse calls); wall-clock budgets are a generous backstop only.
const BUDGET_MS = 1000;
/** Proxy that counts property reads (p[k]) so a test can prove the scan stops early, independent of machine speed. */
const counted = (obj) => { const c = { reads: 0 }; return [new Proxy(obj, { get(t, k, r) { if (typeof k === "string") c.reads++; return Reflect.get(t, k, r); } }), c]; };
/** Counts JSON.parse calls on texts longer than `min` while f runs. */
const parsesOver = (min, f) => { const orig = JSON.parse; let n = 0; JSON.parse = (t, ...a) => { if (typeof t === "string" && t.length > min) n++; return orig(t, ...a); }; try { return [f(), n]; } finally { JSON.parse = orig; } };
const pocProgress = () => { const p = {}; for (let i = 1; i < 1000; i++) p[i] = 1; for (let i = 0; i < 300000; i++) p["x" + i] = 1; return p; };

test("RT-14 PoC: sanitizeState with 999 valid + 300k junk progress keys stays fast and keeps the valid ones", () => {
  const raw = { v: 1, progress: pocProgress() };
  const [s, took] = ms(() => sanitizeState(raw, T0));
  assert.equal(Object.keys(s.progress).length, 999);
  const [prox, c] = counted(pocProgress());
  assert.equal(Object.keys(sanitizeState({ v: 1, progress: prox }, T0).progress).length, 999);
  assert.ok(c.reads <= 5000, `read ${c.reads} progress values (scan cap 5000, input has 300999)`);
  assert.ok(took < BUDGET_MS, `took ${took.toFixed(0)} ms (was ~1600 ms)`);
});
test("RT-14: sanitizeProgress caps at 1000 entries and stops scanning junk early", () => {
  const p = {}; for (let i = 1; i <= 5000; i++) p[i] = 2;
  assert.equal(Object.keys(sanitizeProgress(p)).length, 1000);
  const junk = {}; for (let i = 0; i < 200000; i++) junk["j" + i] = 1; junk["7"] = 3; // integer keys enumerate first
  const [out, took] = ms(() => sanitizeProgress(junk));
  assert.deepEqual(out, { 7: 3 });
  const [pj, cj] = counted(junk);
  assert.deepEqual(sanitizeProgress(pj), { 7: 3 }); assert.ok(cj.reads <= 5000, `read ${cj.reads} of 200001 values`);
  assert.ok(took < BUDGET_MS, `took ${took.toFixed(0)} ms`);
});
test("RT-14 PoC via loadState: an oversized stored value is not parsed, defaults load fast and stay persistent", () => {
  const txt = JSON.stringify({ v: 1, progress: pocProgress(), likes: [1, 2] });
  assert.ok(txt.length > MAX_STATE_CHARS);
  const s = new MemStorage({ [STATE_KEY]: txt });
  const [[r, took], parses] = parsesOver(MAX_STATE_CHARS, () => ms(() => loadState(s, T0)));
  assert.equal(parses, 0, "oversized text is never parsed");
  assert.deepEqual(r.state, defaultState());
  assert.equal(r.persistent, true);
  assert.ok(took < BUDGET_MS, `took ${took.toFixed(0)} ms`);
});
test("RT-14: the size cap leaves room for a full legitimate state (1000 progress, 1000 likes, 1000 unlocks)", () => {
  const st = defaultState();
  for (let i = 1; i <= 1000; i++) { st.progress[100000 + i] = 12345.678901234567; st.likes.push(100000 + i); st.entitlements.episodes.push(100000 + i); }
  st.last = 100001; st.myList = true;
  const txt = JSON.stringify(st);
  assert.ok(txt.length * 2 < MAX_STATE_CHARS, `legit max ${txt.length} chars vs cap ${MAX_STATE_CHARS}`);
  const r = loadState(new MemStorage({ [STATE_KEY]: txt }), T0);
  assert.equal(Object.keys(r.state.progress).length, 1000); assert.equal(r.state.likes.length, 1000);
});
test("RT-14: huge non-JSON or huge arrays fall back fast; unknown keys are dropped", () => {
  const [r1, t1] = ms(() => loadState(new MemStorage({ [STATE_KEY]: "{".repeat(5_000_000) }), T0));
  assert.deepEqual(r1.state, defaultState()); assert.ok(t1 < BUDGET_MS, `took ${t1.toFixed(0)} ms`);
  const big = Array.from({ length: 2_000_000 }, (_, i) => i + 1);
  const [s2, t2] = ms(() => sanitizeState({ v: 1, likes: big, entitlements: { episodes: big } }, T0));
  assert.equal(s2.likes.length, 1000); assert.equal(s2.entitlements.episodes.length, 1000);
  const [pl, cl] = counted(big.slice(0, 200000));
  assert.equal(sanitizeState({ v: 1, likes: pl }, T0).likes.length, 1000); assert.ok(cl.reads <= 4100, `read ${cl.reads} of 200000 likes`); assert.ok(t2 < BUDGET_MS, `took ${t2.toFixed(0)} ms`);
  const s3 = sanitizeState({ v: 1, junk: "x".repeat(1000), extra: { a: 1 }, settings: { muted: true, other: 1 } }, T0);
  assert.deepEqual(Object.keys(s3).sort(), Object.keys(defaultState()).sort());
  assert.deepEqual(Object.keys(s3.settings).sort(), ["captions", "muted"]);
});
test("RT-14: store commits stay fast after a junk v1 load migrated to v2 (every like re-sanitizes)", () => {
  const s = new MemStorage({ [STATE_KEY]: JSON.stringify({ v: 1, progress: pocProgress() }) });
  const store = createStore({ getStorage: s, now: () => T0 });
  const [, took] = ms(() => { for (let i = 1; i <= 50; i++) store.toggleLike(SID, i); });
  assert.equal(store.get().likes.length, 50);
  assert.ok(Object.keys(store.get().series[SID]?.progress || {}).length <= 1000, "junk (oversized) dropped at load, so each commit handles at most the 1000-entry cap");
  assert.ok(took < BUDGET_MS, `50 commits took ${took.toFixed(0)} ms`);
});

test("RT-11: clearLikesAndList clears likes and My List only (progress, settings and unlocks kept); pure", () => {
  const st = { ...defaultState(), last: 2, progress: { 2: 5 }, likes: [1, 3], myList: true, settings: { muted: true, captions: false } };
  const out = clearLikesAndList(st);
  assert.deepEqual(out.likes, []); assert.equal(out.myList, false);
  assert.equal(out.last, 2); assert.deepEqual(out.progress, { 2: 5 }); assert.deepEqual(out.settings, st.settings);
  assert.deepEqual(st.likes, [1, 3], "input not mutated");
});
test("RT-11: store.clearLikesAndList persists the cleared likes and list", () => {
  const s = new MemStorage();
  const store = createStore({ getStorage: s, now: () => T0 });
  store.toggleLike(SID, 2); store.toggleMyList(SID);
  store.clearLikesAndList();
  const saved = JSON.parse(s.getItem(DEVICE_KEY));
  assert.deepEqual([saved.likes, saved.myList], [[], []]);
});
