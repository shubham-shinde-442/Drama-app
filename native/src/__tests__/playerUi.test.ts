import assert from "../testing/assert";
import { AUTO_HIDE_MS, UP_NEXT_MS, controlsVisible, countdownSecs, isSwipeUp, ringProgress, shouldPauseOnAppState, tapAction, upNextPlan, LOAD_TIMEOUT_MS, shouldFailOnLoadTimeout, autoHideEnabled, readyPlan } from "../core/playerUi";
import { sampleCatalog } from "../testing/helpers";

const cat = sampleCatalog();

test("only a real background pauses playback (iOS 'inactive' fires for dev menu, Control Center, system sheets)", () => {
  assert.equal(shouldPauseOnAppState("background"), true);
  assert.equal(shouldPauseOnAppState("inactive"), false);
  assert.equal(shouldPauseOnAppState("active"), false);
  assert.equal(shouldPauseOnAppState("unknown"), false);
});

test("controls: never hidden while paused, hide after 3.5 s of playback, held by focus", () => {
  assert.equal(AUTO_HIDE_MS, 3500);
  assert.equal(controlsVisible({ isPlaying: false, idleMs: 99999 }), true);
  assert.equal(controlsVisible({ isPlaying: true, idleMs: 0 }), true);
  assert.equal(controlsVisible({ isPlaying: true, idleMs: 3499 }), true);
  assert.equal(controlsVisible({ isPlaying: true, idleMs: 3500 }), false);
  assert.equal(controlsVisible({ isPlaying: true, idleMs: 9000, held: true }), true);
  assert.equal(controlsVisible({ isPlaying: true, idleMs: Number.NaN }), true);
});

test("tap: reveals hidden controls first, toggles play/pause when visible", () => {
  assert.equal(tapAction(false), "reveal");
  assert.equal(tapAction(true), "toggle");
});

test("swipe up: needs a mostly vertical upward drag", () => {
  assert.equal(isSwipeUp({ dx: 0, dy: -120, vy: -0.2 }), true);
  assert.equal(isSwipeUp({ dx: 10, dy: -50, vy: -0.9 }), true, "short but fast");
  assert.equal(isSwipeUp({ dx: 0, dy: -50, vy: -0.1 }), false, "short and slow");
  assert.equal(isSwipeUp({ dx: 0, dy: 120, vy: 1 }), false, "down");
  assert.equal(isSwipeUp({ dx: 120, dy: -130, vy: -0.5 }), false, "diagonal");
  assert.equal(isSwipeUp({ dx: Number.NaN, dy: -200, vy: -1 }), false);
});

test("upNextPlan: card for play and paywall, nothing for soon/end", () => {
  assert.equal(UP_NEXT_MS, 3000);
  const p = upNextPlan({ type: "play", n: 2 }, cat, false)!;
  assert.equal(p.n, 2); assert.equal(p.locked, false); assert.equal(p.ms, 3000); assert.equal(p.animate, true);
  assert.equal(typeof p.title, "string");
  const l = upNextPlan({ type: "paywall", n: 3 }, cat, false)!;
  assert.equal(l.locked, true); assert.equal(l.n, 3);
  assert.equal(upNextPlan({ type: "soon", n: 3 }, cat, false), null);
  assert.equal(upNextPlan({ type: "end", n: null }, cat, false), null);
  assert.equal(upNextPlan({ type: "play", n: 99 }, cat, false), null, "unknown episode");
});

test("upNextPlan: Reduce Motion keeps the 3 s auto-advance but turns the animation off", () => {
  const p = upNextPlan({ type: "play", n: 2 }, cat, true)!;
  assert.equal(p.ms, 3000); assert.equal(p.animate, false);
});

test("countdown seconds and ring progress", () => {
  assert.equal(countdownSecs(0), 3);
  assert.equal(countdownSecs(1), 3);
  assert.equal(countdownSecs(1000), 2);
  assert.equal(countdownSecs(2999), 1);
  assert.equal(countdownSecs(3000), 0);
  assert.equal(countdownSecs(9000), 0);
  assert.equal(countdownSecs(-5), 3);
  assert.equal(ringProgress(0), 0);
  assert.equal(ringProgress(1500), 0.5);
  assert.equal(ringProgress(5000), 1);
});

test("load timeout: 10 s, fails only while still loading", () => {
  assert.equal(LOAD_TIMEOUT_MS, 10000);
  assert.equal(shouldFailOnLoadTimeout("loading"), true);
  assert.equal(shouldFailOnLoadTimeout("idle"), true);
  assert.equal(shouldFailOnLoadTimeout("readyToPlay"), false);
  assert.equal(shouldFailOnLoadTimeout("error"), false, "already handled");
});
test("auto-hide: needs the setting on and no screen reader / switch control", () => {
  assert.equal(autoHideEnabled({ pref: true, screenReader: false, switchControl: false }), true);
  assert.equal(autoHideEnabled({ pref: false, screenReader: false, switchControl: false }), false);
  assert.equal(autoHideEnabled({ pref: true, screenReader: true, switchControl: false }), false);
  assert.equal(autoHideEnabled({ pref: true, screenReader: false, switchControl: true }), false);
});
test("upNextPlan: autoplay off keeps the card but no timer (auto=false); locked never auto-spends", () => {
  const p = upNextPlan({ type: "play", n: 2 }, cat, false, false)!;
  assert.equal(p.auto, false); assert.equal(p.animate, false);
  assert.equal(upNextPlan({ type: "play", n: 2 }, cat, false, true)!.auto, true);
  assert.equal(upNextPlan({ type: "paywall", n: 3 }, cat, false, false)!.auto, false);
  assert.equal(upNextPlan({ type: "play", n: 2 }, cat, false)!.auto, true, "default on");
});
test("readyPlan: resume rule and autoplay", () => {
  assert.deepEqual(readyPlan({ saved: 12, duration: 30, suspended: false }), { resumeAt: 12, autoplay: true });
  assert.deepEqual(readyPlan({ saved: 1, duration: 30, suspended: false }), { resumeAt: 0, autoplay: true }, "under 3 s");
  assert.deepEqual(readyPlan({ saved: 29, duration: 30, suspended: false }), { resumeAt: 0, autoplay: true }, "last 3 s");
  assert.deepEqual(readyPlan({ saved: 12, duration: 30, suspended: true }), { resumeAt: 12, autoplay: false }, "paywall over the player");
  assert.deepEqual(readyPlan({ saved: undefined, duration: 0, suspended: false }), { resumeAt: 0, autoplay: true });
});

// ---- free launch (monetization "off") ----
test("off: the player's end-of-episode plan is never locked (nextActionFor never yields paywall)", () => {
  const { nextActionFor } = require("../core/episodes");
  const ent = { weeklyUntil: 0, episodes: [] };
  const offC: any = { ...cat, series: { ...(cat as any).series, monetization: "off" } };
  const demoC: any = { ...cat, series: { ...(cat as any).series, monetization: "demo" } };
  const offPlan = upNextPlan(nextActionFor({ catalog: offC, currentN: 2, entitlements: ent, now: 1 }), offC, false)!;
  assert.equal(offPlan.locked, false); assert.equal(offPlan.n, 3);
  const demoPlan = upNextPlan(nextActionFor({ catalog: demoC, currentN: 2, entitlements: ent, now: 1 }), demoC, false)!;
  assert.equal(demoPlan.locked, true);
});
