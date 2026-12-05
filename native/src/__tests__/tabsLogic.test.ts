import assert from "../testing/assert";
import { continueWatching, unlockedEpisodes, timeLeftSec, formatTimeLeft, progressFraction, headerOpacity, parseUiPrefs, serializeUiPrefs, defaultUiPrefs, displayName, nativeKey, tn } from "../screens/tabs/logic";
import { defaultDevice, withSeriesView, seriesView, LEGACY_SERIES_ID } from "../core/device";
import copyJson from "../data/copy.json";
import type { AppState, Catalog } from "../core/types";

const cat: Catalog = {
  schema: 1,
  series: { freeEpisodes: 2 },
  episodes: [
    { n: 1, title: "A", video: "a.mp4", durationSec: 60 },
    { n: 2, title: "B", video: "b.mp4", durationSec: 90 },
    { n: 3, title: "C", video: "c.mp4", durationSec: 100 },
    { n: 4, title: "D", video: "d.mp4", durationSec: 100 },
    { n: 5, title: "E" },
  ],
};
const base = (over: Partial<AppState> = {}): AppState => ({
  v: 1, last: null, progress: {}, entitlements: { weeklyUntil: 0, episodes: [] },
  settings: { muted: false, captions: true }, noticeShown: { storage: false }, likes: [], myList: false, ...over,
});
const NOW = 1_000_000;

test("continueWatching: none without progress", () => {
  assert.equal(continueWatching(cat, base(), NOW), null);
});
test("continueWatching: prefers state.last when it has progress", () => {
  const r = continueWatching(cat, base({ last: 2, progress: { "1": 10, "2": 30 } }), NOW);
  assert.equal(r && r.episode.n, 2);
  assert.equal(r && r.positionSec, 30);
  assert.equal(r && r.leftSec, 60);
});
test("continueWatching: falls back to highest episode with progress", () => {
  const r = continueWatching(cat, base({ last: 3, progress: { "1": 10, "2": 20 } }), NOW);
  assert.equal(r && r.episode.n, 2);
});
test("continueWatching: ignores locked and unplayable episodes", () => {
  assert.equal(continueWatching(cat, base({ progress: { "3": 20, "5": 5 } }), NOW), null);
});
test("continueWatching: ignores zero or bad progress", () => {
  assert.equal(continueWatching(cat, base({ last: 1, progress: { "1": 0 } }), NOW), null);
  assert.equal(continueWatching(cat, base({ progress: { "1": NaN as unknown as number } }), NOW), null);
});
test("continueWatching: progress >= duration is not resumable", () => {
  assert.equal(continueWatching(cat, base({ last: 1, progress: { "1": 60 } }), NOW), null);
});
test("unlockedEpisodes: only paid unlocks", () => {
  assert.deepEqual(unlockedEpisodes(cat, base(), NOW).map((e) => e.n), []);
  assert.deepEqual(unlockedEpisodes(cat, base({ entitlements: { weeklyUntil: 0, episodes: [4] } }), NOW).map((e) => e.n), [4]);
  assert.deepEqual(unlockedEpisodes(cat, base({ entitlements: { weeklyUntil: NOW + 1000, episodes: [] } }), NOW).map((e) => e.n), [3, 4]);
});
test("timeLeftSec and progressFraction", () => {
  assert.equal(timeLeftSec(30, 90), 60);
  assert.equal(timeLeftSec(200, 90), 0);
  assert.equal(timeLeftSec(30, undefined), null);
  assert.equal(progressFraction(45, 90), 0.5);
  assert.equal(progressFraction(500, 90), 1);
  assert.equal(progressFraction(5, 0), 0);
  assert.equal(progressFraction(-5, 90), 0);
});
test("formatTimeLeft", () => {
  assert.equal(formatTimeLeft(null), "");
  assert.equal(formatTimeLeft(0), "Almost done");
  assert.equal(formatTimeLeft(45), "45 s left");
  assert.equal(formatTimeLeft(60), "1 min left");
  assert.equal(formatTimeLeft(61), "2 min left");
  assert.equal(formatTimeLeft(150), "3 min left");
});
test("headerOpacity ramps 0..1 between 24 and 96", () => {
  assert.equal(headerOpacity(0), 0);
  assert.equal(headerOpacity(24), 0);
  assert.equal(headerOpacity(60), 0.5);
  assert.equal(headerOpacity(96), 1);
  assert.equal(headerOpacity(1000), 1);
  assert.equal(headerOpacity(-50), 0);
  assert.equal(headerOpacity(NaN), 0);
});
test("ui prefs parse/serialize", () => {
  assert.deepEqual(parseUiPrefs(null), defaultUiPrefs);
  assert.deepEqual(parseUiPrefs("not json"), defaultUiPrefs);
  assert.deepEqual(parseUiPrefs('{"haptics":false}'), { ...defaultUiPrefs, haptics: false });
  assert.deepEqual(parseUiPrefs('{"haptics":"no"}'), defaultUiPrefs);
  assert.deepEqual(parseUiPrefs(serializeUiPrefs({ ...defaultUiPrefs, haptics: false })), { ...defaultUiPrefs, haptics: false });
});
test("displayName falls back to Guest", () => {
  assert.equal(displayName(null, "Guest"), "Guest");
  assert.equal(displayName({ displayName: "  ", email: "a@b.c" }, "Guest"), "a@b.c");
  assert.equal(displayName({ displayName: "Ana", email: "a@b.c" }, "Guest"), "Ana");
});

test("ui prefs: new playback toggles default on, older saved prefs keep working, bad types fall back", () => {
  assert.deepEqual(defaultUiPrefs, { haptics: true, autoHideControls: true, autoAdvance: true });
  assert.deepEqual(parseUiPrefs('{"haptics":false}'), { haptics: false, autoHideControls: true, autoAdvance: true });
  assert.deepEqual(parseUiPrefs('{"autoHideControls":false,"autoAdvance":"no"}'), { haptics: true, autoHideControls: false, autoAdvance: true });
  assert.deepEqual(parseUiPrefs(serializeUiPrefs({ haptics: false, autoHideControls: false, autoAdvance: false })), { haptics: false, autoHideControls: false, autoAdvance: false });
});

// ---- free launch (monetization "off") ----
const offCat = () => ({ ...cat, series: { ...cat.series, monetization: "off" } }) as any;
test("off: unlockedEpisodes is empty whatever the stored entitlements are", () => {
  assert.deepEqual(unlockedEpisodes(offCat(), base({ entitlements: { weeklyUntil: NOW + 1000, episodes: [3, 4] } }), NOW), []);
});
test("off: continueWatching resumes any playable episode (3 is not locked); demo still ignores them", () => {
  assert.equal(continueWatching(offCat(), base({ progress: { "3": 20 } }), NOW)!.episode.n, 3);
  assert.equal(continueWatching(cat, base({ progress: { "3": 20 } }), NOW), null);
  assert.equal(continueWatching(offCat(), base({ progress: { "5": 20 } }), NOW), null, "coming soon is never resumable");
});

test("continueWatching reads a v2 seriesView the same as a v1 state", () => {
  const dev = withSeriesView(defaultDevice(), LEGACY_SERIES_ID, { last: 2, progress: { "2": 30 } });
  assert.equal(continueWatching(cat, seriesView(dev, LEGACY_SERIES_ID), NOW)!.episode.n, 2);
});
test("native copy: every *_native key is reachable through nativeKey; noacct keys stay", () => {
  assert.equal(nativeKey("settings_title"), "settings_title_native");
  assert.equal(nativeKey("privacy_body", "demo", true), "privacy_body_native");
  assert.equal(nativeKey("privacy_body", "off", true), "privacy_body_free_native");
  assert.equal(nativeKey("privacy_body", "off", false), "privacy_body_free_noacct");
  assert.equal(nativeKey("home_reset_confirm", "off", false), "home_reset_confirm_free_noacct");
  assert.equal(nativeKey("end_title"), "end_title", "no native variant -> the key itself");
  assert.equal(tn("legal_back"), (copyJson as Record<string, string>).legal_back_native);
  const natives = Object.keys(copyJson).filter((k) => k.endsWith("_native"));
  assert.equal(natives.length, 10);
  for (const k of natives) {
    const base = k.replace(/_native$/, "");
    const plain = base.replace(/_free$/, "");
    assert.equal(nativeKey(plain, base.endsWith("_free") ? "off" : "demo", true), k, k);
  }
});
