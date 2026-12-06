import assert from "../testing/assert";
import { AUTO_HIDE_MS, UP_NEXT_MS, controlsVisible, countdownSecs, isSwipeUp, ringProgress, shouldPauseOnAppState, tapAction, LOAD_TIMEOUT_MS, shouldFailOnLoadTimeout, autoHideEnabled, readyPlan, chromeHeld, playerState, endOfEpisode, playbackRate, captionText, railItems, NATIVE_SHARE_URL, videoBox, speedNumber } from "../core/playerUi";
import { UP_NEXT_MS as DETAIL_UP_NEXT_MS } from "../core/detail";

test("only a real background pauses playback (iOS 'inactive' fires for dev menu, Control Center, system sheets)", () => {
  assert.equal(shouldPauseOnAppState("background"), true);
  assert.equal(shouldPauseOnAppState("inactive"), false);
  assert.equal(shouldPauseOnAppState("active"), false);
  assert.equal(shouldPauseOnAppState("unknown"), false);
});

test("controls: never hidden while paused, hide after 3 s of playback (spec 2.12), held by focus", () => {
  assert.equal(AUTO_HIDE_MS, 3000);
  assert.equal(controlsVisible({ isPlaying: false, idleMs: 99999 }), true);
  assert.equal(controlsVisible({ isPlaying: true, idleMs: 0 }), true);
  assert.equal(controlsVisible({ isPlaying: true, idleMs: 2999 }), true);
  assert.equal(controlsVisible({ isPlaying: true, idleMs: 3000 }), false);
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

test("up-next timing is the spec 5 s, one value shared with core/detail.ts", () => {
  assert.equal(UP_NEXT_MS, 5000);
  assert.equal(UP_NEXT_MS, DETAIL_UP_NEXT_MS);
});

test("countdown seconds and ring progress over 5 s", () => {
  assert.equal(countdownSecs(0), 5);
  assert.equal(countdownSecs(1), 5);
  assert.equal(countdownSecs(1000), 4);
  assert.equal(countdownSecs(4999), 1);
  assert.equal(countdownSecs(5000), 0);
  assert.equal(countdownSecs(9000), 0);
  assert.equal(countdownSecs(-5), 5);
  assert.equal(countdownSecs(Number.NaN), 5);
  assert.equal(ringProgress(0), 0);
  assert.equal(ringProgress(2500), 0.5);
  assert.equal(ringProgress(9000), 1);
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
test("readyPlan: resume rule and autoplay", () => {
  assert.deepEqual(readyPlan({ saved: 12, duration: 30, suspended: false }), { resumeAt: 12, autoplay: true });
  assert.deepEqual(readyPlan({ saved: 1, duration: 30, suspended: false }), { resumeAt: 0, autoplay: true }, "under 3 s");
  assert.deepEqual(readyPlan({ saved: 29, duration: 30, suspended: false }), { resumeAt: 0, autoplay: true }, "last 3 s");
  assert.deepEqual(readyPlan({ saved: 12, duration: 30, suspended: true }), { resumeAt: 12, autoplay: false }, "paywall over the player");
  assert.deepEqual(readyPlan({ saved: undefined, duration: 0, suspended: false }), { resumeAt: 0, autoplay: true });
});

test("chrome held by assistive tech / setting, a focused control, or an open sheet", () => {
  assert.equal(chromeHeld({ autoHide: true, focused: false, sheetOpen: false }), false);
  assert.equal(chromeHeld({ autoHide: false, focused: false, sheetOpen: false }), true);
  assert.equal(chromeHeld({ autoHide: true, focused: true, sheetOpen: false }), true);
  assert.equal(chromeHeld({ autoHide: true, focused: false, sheetOpen: true }), true);
});

test("playerState: the 7 board states by priority", () => {
  const base = { failed: false, end: null, ready: true, loading: false, isPlaying: true, chromeVisible: true } as const;
  assert.equal(playerState(base), "playing");
  assert.equal(playerState({ ...base, chromeVisible: false }), "chrome-hidden");
  assert.equal(playerState({ ...base, isPlaying: false }), "paused");
  assert.equal(playerState({ ...base, isPlaying: false, chromeVisible: false }), "paused", "paused never hides chrome");
  assert.equal(playerState({ ...base, ready: false }), "buffering");
  assert.equal(playerState({ ...base, loading: true }), "buffering", "re-buffer after ready");
  assert.equal(playerState({ ...base, end: "upnext" }), "upnext");
  assert.equal(playerState({ ...base, end: "endcard", isPlaying: false }), "endcard");
  assert.equal(playerState({ ...base, failed: true, end: "upnext", ready: false }), "error", "error wins");
});

test("endOfEpisode: play -> up-next, caught up -> end card, else hand over to navigation", () => {
  const card = { seriesId: "room-12", n: 3 };
  assert.equal(endOfEpisode({ type: "play", n: 3 }, null), "upnext");
  assert.equal(endOfEpisode({ type: "play", n: 3 }, card), "upnext", "a playable next episode always wins");
  assert.equal(endOfEpisode({ type: "soon", n: 4 }, card), "endcard");
  assert.equal(endOfEpisode({ type: "end" }, card), "endcard");
  assert.equal(endOfEpisode({ type: "paywall", n: 3 }, null), "leave", "money-on: navigation opens the paywall");
  assert.equal(endOfEpisode(null, null), "leave");
});

test("speed: settings.speed -> expo-video playbackRate, unknown -> 1; spoken number", () => {
  assert.equal(playbackRate(0.75), 0.75);
  assert.equal(playbackRate(1.5), 1.5);
  assert.equal(playbackRate(2), 1);
  assert.equal(playbackRate("1.25"), 1);
  assert.equal(playbackRate(undefined), 1);
  assert.equal(speedNumber(1), "1.0");
  assert.equal(speedNumber(1.25), "1.25");
});

test("caption size: small < medium < large, unknown -> medium", () => {
  assert.ok(captionText("small").fontSize < captionText("medium").fontSize);
  assert.ok(captionText("medium").fontSize < captionText("large").fontSize);
  assert.deepEqual(captionText("huge"), captionText("medium"));
  assert.deepEqual(captionText(undefined), captionText("medium"));
  assert.equal(captionText("medium").fontSize, 18);
});

test("rail: Share hidden on native until an app URL exists (Q8); order top to bottom", () => {
  assert.equal(NATIVE_SHARE_URL, null);
  assert.deepEqual(railItems({ shareUrl: NATIVE_SHARE_URL }), ["like", "mylist", "episodes", "captions", "more"]);
  assert.deepEqual(railItems({ shareUrl: "https://example.invalid/x" }), ["like", "mylist", "episodes", "share", "captions", "more"]);
});

test("tablet video box: 9:16, fits both ways, never negative", () => {
  const b = videoBox({ width: 834, height: 1194, top: 92, bottom: 142, side: 100 });
  assert.equal(b.w, 540); assert.equal(b.h, 960);
  const narrow = videoBox({ width: 400, height: 2000, top: 0, bottom: 0, side: 50 });
  assert.equal(narrow.w, 300); assert.equal(narrow.h, 533);
  assert.deepEqual(videoBox({ width: 10, height: 10, top: 50, bottom: 50, side: 20 }), { w: 0, h: 0 });
  assert.deepEqual(videoBox({ width: Number.NaN, height: 100, top: 0, bottom: 0, side: 0 }), { w: 0, h: 0 });
});
