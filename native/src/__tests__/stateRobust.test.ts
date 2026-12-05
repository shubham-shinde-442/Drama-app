// RT-14 parity (red-team 2026-11-29): junk or huge stored state must not stall load or every commit (mirrors app/tests/state.robust.test.mjs).
// RT-11 parity: Reset offers an explicit, unchecked-by-default "Also clear my likes and My List".
import { readFileSync } from "fs";
import { join } from "path";
import assert from "../testing/assert";
import { STATE_KEY, MAX_STATE_CHARS, defaultState, sanitizeState, sanitizeProgress, loadState, clearLikesAndList, applyReset, resetDemo } from "../core/state";
import { resetProgressOnly } from "../core/homeView";
import { createStore } from "../core/store";
import { DEVICE_KEY, LEGACY_SERIES_ID, seriesView, withSeriesView } from "../core/device";
import { resetDevice, toggleLike } from "../core/deviceActions";
import { MemStorage } from "../testing/helpers";
import copyJson from "../data/copy.json";

const T0 = 1_700_000_000_000;
const ms = <T,>(f: () => T): [T, number] => { const a = performance.now(); const r = f(); return [r, performance.now() - a]; };
// Not timing-flaky: the real guard is a WORK COUNT (property reads, JSON.parse calls); wall-clock budgets are a generous backstop only.
const BUDGET_MS = 1000;
/** Proxy that counts property reads (p[k]) so a test can prove the scan stops early, independent of machine speed. */
const counted = <T extends object>(obj: T): [T, { reads: number }] => { const c = { reads: 0 }; return [new Proxy(obj, { get(t, k, r) { if (typeof k === "string") c.reads++; return Reflect.get(t, k, r); } }), c]; };
/** Counts JSON.parse calls on texts longer than `min` while f runs. */
const parsesOver = <T,>(min: number, f: () => T): [T, number] => { const orig = JSON.parse; let n = 0; (JSON as any).parse = (t: unknown, ...a: any[]) => { if (typeof t === "string" && t.length > min) n++; return (orig as any)(t, ...a); }; try { return [f(), n]; } finally { (JSON as any).parse = orig; } };
const pocProgress = () => { const p: Record<string, number> = {}; for (let i = 1; i < 1000; i++) p[i] = 1; for (let i = 0; i < 300000; i++) p["x" + i] = 1; return p; };

describe("RT-14 state robustness", () => {
  test("PoC: 999 valid + 300k junk progress keys stays fast and keeps the valid ones", () => {
    const raw = { v: 1, progress: pocProgress() };
    const [s, took] = ms(() => sanitizeState(raw, T0));
    assert.equal(Object.keys(s.progress).length, 999);
    const [prox, c] = counted(pocProgress());
    assert.equal(Object.keys(sanitizeState({ v: 1, progress: prox }, T0).progress).length, 999);
    assert.ok(c.reads <= 5000, `read ${c.reads} progress values (scan cap 5000, input has 300999)`);
    assert.ok(took < BUDGET_MS, `took ${took.toFixed(0)} ms`);
  });
  test("sanitizeProgress caps at 1000 entries and stops scanning junk after 5000 keys", () => {
    const p: Record<string, number> = {}; for (let i = 1; i <= 5000; i++) p[i] = 2;
    assert.equal(Object.keys(sanitizeProgress(p)).length, 1000);
    const junk: Record<string, number> = {}; for (let i = 0; i < 200000; i++) junk["j" + i] = 1; junk["7"] = 3; // integer keys enumerate first
    const [out, took] = ms(() => sanitizeProgress(junk));
    assert.deepEqual(out, { 7: 3 });
    const [pj, cj] = counted(junk);
    assert.deepEqual(sanitizeProgress(pj), { 7: 3 }); assert.ok(cj.reads <= 5000, `read ${cj.reads} of 200001 values`);
    assert.ok(took < BUDGET_MS, `took ${took.toFixed(0)} ms`);
    const late: Record<string, number> = {}; for (let i = 0; i < 6000; i++) late["j" + i] = 1; late["k"] = 1;
    assert.deepEqual(sanitizeProgress(late), {}, "scan cap");
  });
  test("an oversized stored value (> 256 KB) is not parsed: defaults, still persistent, fast", () => {
    const txt = JSON.stringify({ v: 1, progress: pocProgress(), likes: [1, 2] });
    assert.ok(txt.length > MAX_STATE_CHARS);
    assert.equal(MAX_STATE_CHARS, 256 * 1024);
    const [[r, took], parses] = parsesOver(MAX_STATE_CHARS, () => ms(() => loadState(new MemStorage({ [STATE_KEY]: txt }), T0)));
    assert.equal(parses, 0, "oversized text is never parsed");
    assert.deepEqual(r.state, defaultState());
    assert.equal(r.persistent, true);
    assert.ok(took < BUDGET_MS, `took ${took.toFixed(0)} ms`);
  });
  test("the cap leaves room for a full legitimate state (1000 progress, likes, unlocks)", () => {
    const st = defaultState();
    for (let i = 1; i <= 1000; i++) { st.progress[100000 + i] = 12345.678901234567; st.likes.push(100000 + i); st.entitlements.episodes.push(100000 + i); }
    st.last = 100001; st.myList = true;
    const txt = JSON.stringify(st);
    assert.ok(txt.length * 2 < MAX_STATE_CHARS, `legit max ${txt.length} chars`);
    const r = loadState(new MemStorage({ [STATE_KEY]: txt }), T0);
    assert.equal(Object.keys(r.state.progress).length, 1000); assert.equal(r.state.likes.length, 1000);
  });
  test("huge non-JSON and huge arrays fall back fast; likes capped at 1000; unknown keys dropped", () => {
    const [r1, t1] = ms(() => loadState(new MemStorage({ [STATE_KEY]: "{".repeat(5_000_000) }), T0));
    assert.deepEqual(r1.state, defaultState()); assert.ok(t1 < BUDGET_MS, `took ${t1.toFixed(0)} ms`);
    const big = Array.from({ length: 2_000_000 }, (_, i) => i + 1);
    const [s2, t2] = ms(() => sanitizeState({ v: 1, likes: big, entitlements: { episodes: big } }, T0));
    assert.equal(s2.likes.length, 1000); assert.equal(s2.entitlements.episodes.length, 1000);
    const [pl, cl] = counted(big.slice(0, 200000));
    assert.equal(sanitizeState({ v: 1, likes: pl }, T0).likes.length, 1000); assert.ok(cl.reads <= 4100, `read ${cl.reads} of 200000 likes`); assert.ok(t2 < BUDGET_MS, `took ${t2.toFixed(0)} ms`);
    const s3 = sanitizeState({ v: 1, junk: "x".repeat(1000), extra: { a: 1 }, settings: { muted: true, other: 1 } }, T0) as any;
    assert.deepEqual(Object.keys(s3).sort(), Object.keys(defaultState()).sort());
    assert.deepEqual(Object.keys(s3.settings).sort(), ["captions", "muted"]);
  });
  test("store commits stay fast after a junk load (every commit re-sanitizes)", () => {
    const s = new MemStorage({ [DEVICE_KEY]: JSON.stringify({ v: 2, series: { [LEGACY_SERIES_ID]: { progress: pocProgress() } } }) });
    const store = createStore({ getStorage: s, now: () => T0 });
    const [, took] = ms(() => { for (let i = 1; i <= 50; i++) store.update((st) => toggleLike(st, LEGACY_SERIES_ID, i, T0)); });
    assert.equal(store.get().likes.length, 50);
    assert.ok(Object.keys(seriesView(store.get(), LEGACY_SERIES_ID).progress).length <= 1000, "junk (oversized) dropped at load, so each commit handles at most the 1000-entry cap");
    assert.ok(took < BUDGET_MS, `50 commits took ${took.toFixed(0)} ms`);
  });
});

describe("RT-11 reset: optional clear of likes and My List", () => {
  const st = () => ({ ...defaultState(), last: 2, progress: { 2: 5 }, likes: [1, 3], myList: true, settings: { muted: true, captions: false }, entitlements: { weeklyUntil: T0 + 1000, episodes: [4] } });
  test("clearLikesAndList clears likes and My List only; pure", () => {
    const a = st(); const out = clearLikesAndList(a);
    assert.deepEqual([out.likes, out.myList], [[], false]);
    assert.equal(out.last, 2); assert.deepEqual(out.progress, { 2: 5 }); assert.deepEqual(out.settings, a.settings); assert.deepEqual(out.entitlements, a.entitlements);
    assert.deepEqual(a.likes, [1, 3], "input not mutated");
  });
  test("applyReset unchecked (default) keeps likes and My List, in both modes", () => {
    assert.deepEqual(applyReset(st(), { money: false, clearLikes: false }), resetProgressOnly(st()));
    assert.deepEqual(applyReset(st(), { money: true, clearLikes: false }), resetDemo(st()));
    assert.deepEqual(applyReset(st(), { money: false, clearLikes: "yes" as any }).likes, [1, 3], "only literal true clears");
  });
  test("applyReset checked also clears likes and My List, keeps settings (and unlocks in free mode)", () => {
    const off = applyReset(st(), { money: false, clearLikes: true });
    assert.deepEqual(off, { ...resetProgressOnly(st()), likes: [], myList: false });
    const on = applyReset(st(), { money: true, clearLikes: true });
    assert.deepEqual(on, { ...resetDemo(st()), likes: [], myList: false });
    assert.deepEqual(on.settings, { muted: true, captions: false });
  });
  test("one commit persists the cleared likes and list", () => {
    const s = new MemStorage();
    const store = createStore({ getStorage: s, now: () => T0 });
    store.update((x) => withSeriesView(x, LEGACY_SERIES_ID, { likes: [2], myList: true, progress: { 2: 9 } }));
    store.update((x) => resetDevice(x, { alsoLikesAndList: true }));
    const saved = JSON.parse(s.getItem(DEVICE_KEY) as string);
    assert.deepEqual([saved.likes, saved.myList, saved.series], [[], [], {}]);
  });
  test("copy matches web wording; privacy text says what Reset keeps", () => {
    const web = JSON.parse(readFileSync(join(__dirname, "../../../app/data/copy.json"), "utf8"));
    const nat = copyJson as Record<string, string>;
    for (const k of ["home_reset_also_clear", "home_reset_done_all"]) assert.equal(nat[k], web[k], k);
    for (const k of ["privacy_body", "privacy_body_free", "privacy_body_free_noacct"]) assert.ok(nat[k].includes("Also clear my likes and My List"), k);
  });
  test("Profile reset sheet: checkbox role + state, 44pt target, unchecked on every open, one resetDevice commit", () => {
    const p = readFileSync(join(__dirname, "../screens/tabs/Profile.tsx"), "utf8");
    assert.ok(/accessibilityRole="checkbox"/.test(p) && /accessibilityState=\{\{ checked \}\}/.test(p) && /accessibilityLabel=\{label\}/.test(p));
    assert.ok(/minHeight: MIN_TOUCH/.test(p));
    assert.ok(/useState\(false\)/.test(p) && /const reset = \(\) => \{ setClearLikes\(false\); setResetOpen\(true\); \}/.test(p));
    assert.ok(/label=\{t\("home_reset_also_clear"\)\}/.test(p));
    assert.ok(/store\.update\(\(s\) => resetDevice\(s, \{ alsoLikesAndList: all \}\)\)/.test(p));
    assert.ok(!/resetProgressOnly/.test(p), "no second reset path");
  });
});
