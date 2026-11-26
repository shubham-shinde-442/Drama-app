import assert from "../testing/assert";
import { shouldSave, resumeTime, recordProgress, clearProgress, recordPlayed, MIN_SAVE_SEC, markEnded, nextAction, homeTarget, SAVE_INTERVAL_MS } from "../core/progress";
import { defaultState } from "../core/state";
import { grantWeekly, grantEpisode, defaultEntitlements } from "../core/entitlements";
import { sampleCatalog } from "../testing/helpers";

const T0 = 1_700_000_000_000;
const cat = sampleCatalog();

test("save interval is 5 s", () => assert.equal(SAVE_INTERVAL_MS, 5000));
test("shouldSave throttles to one per 5 s", () => {
  assert.equal(shouldSave({ lastSavedAt: 0, now: 100 }), true, "never saved -> save");
  assert.equal(shouldSave({ lastSavedAt: null, now: 100 }), true);
  assert.equal(shouldSave({ lastSavedAt: 1000, now: 1500 }), false);
  assert.equal(shouldSave({ lastSavedAt: 1000, now: 5999 }), false);
  assert.equal(shouldSave({ lastSavedAt: 1000, now: 6000 }), true);
  assert.equal(shouldSave({ lastSavedAt: 6000, now: 7000 }), false);
});
test("shouldSave: force on pause/hidden/pagehide, clock going backwards saves", () => {
  assert.equal(shouldSave({ lastSavedAt: 1000, now: 1100, force: true }), true);
  assert.equal(shouldSave({ lastSavedAt: 9000, now: 1000 }), true);
  assert.equal(shouldSave({ lastSavedAt: 1000, now: NaN }), false);
});
test("resumeTime: only if 3 <= t <= duration-3 (AC-16 end guard, S-10)", () => {
  assert.equal(resumeTime(30, 72), 30);
  assert.equal(resumeTime(69, 72), 69, "exactly duration-3 -> resume");
  assert.equal(resumeTime(69.5, 72), 0, "2.5 s from the end -> restart");
  assert.equal(resumeTime(69.9, 72), 0);
  assert.equal(resumeTime(70, 72), 0);
  assert.equal(resumeTime(71, 72), 0);
  assert.equal(resumeTime(72, 72), 0);
  assert.equal(resumeTime(100, 72), 0);
  assert.equal(resumeTime(3, 72), 3);
  assert.equal(resumeTime(2.9, 72), 0, "too early to bother");
  assert.equal(resumeTime(0, 72), 0);
});
test("resumeTime: garbage -> 0", () => {
  for (const [t, d] of [[undefined, 72], [null, 72], ["30", 72], [NaN, 72], [-5, 72], [30, NaN], [30, 0], [30, undefined], [30, Infinity], [Infinity, 72]]) assert.equal(resumeTime(t, d), 0, `${t},${d}`);
});
test("recordProgress: immutable, per-episode key, ignores bad values", () => {
  const p = { 1: 5 };
  const q = recordProgress(p, 2, 12.5, 60);
  assert.deepEqual(q, { 1: 5, 2: 12.5 }); assert.deepEqual(p, { 1: 5 });
  assert.deepEqual(recordProgress(q, 1, 9, 60), { 1: 9, 2: 12.5 }, "episode 1 write never touches episode 2 (AC-18)");
  assert.deepEqual(recordProgress(q, 2, NaN, 60), q);
  assert.deepEqual(recordProgress(q, 2, -1, 60), q);
  assert.deepEqual(recordProgress(q, 0, 4, 60), q);
  assert.deepEqual(recordProgress(q, "x", 4, 60), q);
  assert.equal(recordProgress(q, 2, 99, 60)[2], 60, "clamped to duration");
  assert.equal(recordProgress(q, 2, 99, NaN)[2], 99, "unknown duration: keep");
  assert.deepEqual(recordProgress(null, 1, 4, 60), { 1: 4 });
});
test("clearProgress", () => {
  assert.deepEqual(clearProgress({ 1: 5, 2: 6 }, 1), { 2: 6 });
  assert.deepEqual(clearProgress({ 2: 6 }, 9), { 2: 6 });
  assert.deepEqual(clearProgress(null, 9), {});
});
test("recordPlayed: sets progress and last together, only after a real watch (>= 3 s)", () => {
  const s = defaultState();
  assert.equal(MIN_SAVE_SEC, 3);
  assert.deepEqual(recordPlayed(s, 2, 2.9, 60), s, "under 3 s: nothing changes (S-1, AC-16 guard)");
  const r = recordPlayed(s, 2, 3, 60);
  assert.equal(r.last, 2); assert.deepEqual(r.progress, { 2: 3 });
  assert.equal(s.last, null, "input untouched");
  for (const bad of [NaN, -1, "9", null]) assert.deepEqual(recordPlayed(s, 2, bad, 60), s);
  assert.deepEqual(recordPlayed(s, 0, 9, 60), s);
  assert.equal(recordPlayed(s, 2, 99, 60).progress[2], 60);
});
test("markEnded clears progress and sets last", () => {
  let s = defaultState(); s.progress = { 1: 30, 2: 10 };
  const e = markEnded(s, 1);
  assert.deepEqual(e.progress, { 2: 10 }); assert.equal(e.last, 1);
  assert.deepEqual(s.progress, { 1: 30, 2: 10 }, "input untouched");
  assert.equal(markEnded(s, "x"), s);
});
test("S-1: opened but never played leaves the home button on 'Watch episode 1'", () => {
  // opening alone no longer changes state; only recordPlayed / markEnded set `last`
  assert.deepEqual(homeTarget({ catalog: cat, state: defaultState(), now: T0 }), { n: 1, kind: "watch" });
  const afterFinishing1 = markEnded(defaultState(), 1);
  assert.deepEqual(homeTarget({ catalog: cat, state: afterFinishing1, now: T0 }), { n: 2, kind: "continue" }, "ep1 ended -> next");
  assert.deepEqual(homeTarget({ catalog: cat, state: recordPlayed(defaultState(), 1, 20, 60), now: T0 }), { n: 1, kind: "continue" });
  const brief = recordPlayed(afterFinishing1, 2, 1.5, 60);
  assert.deepEqual(homeTarget({ catalog: cat, state: brief, now: T0 }), { n: 2, kind: "continue" }, "peeking at ep 2 does not skip it");
});

// ---- nextAction ----
const act = (currentN, ent = defaultEntitlements(), c = cat, now = T0) => nextAction({ catalog: c, currentN, entitlements: ent, now });
test("nextAction: next open playable -> play", () => {
  assert.deepEqual(act(1), { type: "play", n: 2 });
});
test("nextAction: next locked -> paywall for that episode", () => {
  assert.deepEqual(act(2), { type: "paywall", n: 3 });
});
test("nextAction: next unlocked by weekly pass/coin -> play", () => {
  assert.deepEqual(act(2, grantWeekly(defaultEntitlements(), T0)), { type: "play", n: 3 });
  assert.deepEqual(act(2, grantEpisode(defaultEntitlements(), 3)), { type: "play", n: 3 });
});
test("nextAction: expired pass -> paywall", () => {
  const e = grantWeekly(defaultEntitlements(), T0);
  assert.deepEqual(act(2, e, cat, T0 + 8 * 24 * 3600 * 1000), { type: "paywall", n: 3 });
});
test("nextAction: next coming-soon -> soon (end screen)", () => {
  assert.deepEqual(act(3, grantWeekly(defaultEntitlements(), T0)), { type: "soon", n: 4 });
});
test("nextAction: last episode -> end", () => {
  assert.deepEqual(act(5, grantWeekly(defaultEntitlements(), T0)), { type: "end", n: null });
});
test("nextAction: unknown current, empty or missing catalog -> end", () => {
  assert.deepEqual(act(99), { type: "end", n: null });
  assert.deepEqual(act(1, defaultEntitlements(), { ...cat, episodes: [] }), { type: "end", n: null });
  assert.deepEqual(act(1, defaultEntitlements(), null), { type: "end", n: null });
});
test("nextAction: does not skip a coming-soon gap even if later ones are playable", () => {
  assert.deepEqual(act(3, grantWeekly(defaultEntitlements(), T0)).type, "soon");
});

// ---- homeTarget (AC-2, AC-3) ----
const ht = (state, ent = state.entitlements) => homeTarget({ catalog: cat, state: { ...state, entitlements: ent }, now: T0 });
test("homeTarget: fresh -> Watch episode 1", () => {
  assert.deepEqual(ht(defaultState()), { n: 1, kind: "watch" });
});
test("homeTarget: last=2 in progress -> Continue 2", () => {
  const s = { ...defaultState(), last: 2, progress: { 2: 20 } };
  assert.deepEqual(ht(s), { n: 2, kind: "continue" });
});
test("homeTarget: last=1 finished (set by markEnded, no progress) -> next entitled playable (2)", () => {
  assert.deepEqual(ht({ ...defaultState(), last: 1 }), { n: 2, kind: "continue" });
});
test("homeTarget: last finished and nothing entitled after -> watch 1 again", () => {
  assert.deepEqual(ht({ ...defaultState(), last: 2 }), { n: 1, kind: "again" });
});
test("homeTarget: last is locked/unknown/soon -> fall back to first entitled playable", () => {
  assert.deepEqual(ht({ ...defaultState(), last: 3, progress: { 3: 10 } }), { n: 1, kind: "watch" }, "pass expired");
  assert.deepEqual(ht({ ...defaultState(), last: 99 }), { n: 1, kind: "watch" });
  assert.deepEqual(ht({ ...defaultState(), last: 4 }), { n: 1, kind: "watch" });
});
test("homeTarget: last = 1 with progress -> Continue 1 (N=1 still 'continue')", () => {
  assert.deepEqual(ht({ ...defaultState(), last: 1, progress: { 1: 12 } }), { n: 1, kind: "continue" });
});
test("homeTarget: empty catalog -> null", () => {
  assert.equal(homeTarget({ catalog: { ...cat, episodes: [] }, state: defaultState(), now: T0 }), null);
  assert.equal(homeTarget({ catalog: null, state: defaultState(), now: T0 }), null);
});
test("homeTarget: nothing entitled playable at all (freeEpisodes 0) -> null", () => {
  const c = { ...cat, series: { ...cat.series, freeEpisodes: 0 } };
  assert.equal(homeTarget({ catalog: c, state: defaultState(), now: T0 }), null);
});
