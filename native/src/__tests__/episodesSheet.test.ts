// The W2-38 sheets import AppContext -> services/persist -> AsyncStorage (no native module in jest; nothing here touches storage).
jest.mock("@react-native-async-storage/async-storage", () => ({ __esModule: true, default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} } }));
jest.mock("expo-notifications", () => ({}));
import assert from "../testing/assert";
import { episodeRows, myListItem, nextActionFor, rowIcon, rowTag } from "../core/episodes";
import { defaultState } from "../core/state";
import { sampleCatalog } from "../testing/helpers";
import { readFileSync } from "fs";
import { join } from "path";
import { validateCatalog } from "../core/catalog";
import { defaultDevice, sanitizeDevice } from "../core/device";
import { episodeSheet } from "../core/detail";
import { tileName } from "../components/dc";
import { t } from "../data/copy";
import { rangeIndex, rangeTabs, sheetTexts, tileAction, toTileData, visibleTiles } from "../screens/EpisodesSheet";
import {
  CAPTIONS_OFF, applyCaptionChoice, applySpeedChoice, captionOptions, captionValue, languageName, speedNumber, speedOptions,
} from "../screens/PlaybackSheet";

const cat = sampleCatalog() as any;
const NOW = 1_700_000_000_000;
const off = (): any => ({ ...cat, series: { ...cat.series, monetization: "off" } });
const demo = (): any => ({ ...cat, series: { ...cat.series, monetization: "demo" } });
const paid = { weeklyUntil: NOW + 1000, episodes: [3] };

test("rows: every episode, tag by access, current marked, action by access", () => {
  const rows = episodeRows(cat, defaultState(), NOW, 2);
  assert.equal(rows.length, 5);
  assert.deepEqual(rows.map((r) => r.tag), ["free", "free", "locked", "soon", "locked"]);
  assert.deepEqual(rows.map((r) => r.action), ["switch", "none", "paywall", "soon", "paywall"]);
  assert.equal(rows[1].current, true); assert.equal(rows[0].current, false);
});
test("unlocked episode gets the Unlocked tag and switches", () => {
  const s = { ...defaultState(), entitlements: { weeklyUntil: 0, episodes: [3] } };
  const r = episodeRows(cat, s, NOW, 1);
  assert.equal(r[2].tag, "unlocked"); assert.equal(r[2].action, "switch");
});
test("weekly pass opens everything playable", () => {
  const s = { ...defaultState(), entitlements: { weeklyUntil: NOW + 1000, episodes: [] } };
  assert.deepEqual(episodeRows(cat, s, NOW, 1).map((r) => r.action), ["none", "switch", "switch", "soon", "switch"]);
});
test("no catalog -> no rows", () => { assert.deepEqual(episodeRows(null, defaultState(), NOW, 1), []); });
test("myListItem: the continue episode, else the first open one, else null", () => {
  const s = { ...defaultState(), myList: true };
  assert.equal(myListItem(cat, s, NOW)!.n, 1);
  assert.equal(myListItem(cat, { ...s, last: 2, progress: { 2: 10 } }, NOW)!.n, 2);
  assert.equal(myListItem(cat, { ...s, myList: false }, NOW), null);
  assert.equal(myListItem(null, s, NOW), null);
});

// ---- free launch (monetization "off") ----
test("off: rows are only open/soon, action is never paywall, no row icon or tag", () => {
  for (const ent of [{ weeklyUntil: 0, episodes: [] }, paid]) {
    const rows = episodeRows(off(), { ...defaultState(), entitlements: ent }, NOW, 2);
    assert.deepEqual(rows.map((r) => r.tag), ["open", "open", "open", "soon", "open"]);
    assert.deepEqual(rows.map((r) => r.action), ["switch", "none", "switch", "soon", "switch"]);
    assert.ok(rows.every((r) => r.action !== "paywall"));
    assert.deepEqual(rows.map(rowTag), [undefined, undefined, undefined, "soon", undefined]);
    assert.deepEqual(rows.map(rowIcon), [undefined, "play", undefined, "clock", undefined]);
  }
});
test("demo and live behave as before (same rows as a catalog without the flag)", () => {
  for (const mode of ["demo", "live"]) {
    const c: any = { ...cat, series: { ...cat.series, monetization: mode } };
    assert.deepEqual(episodeRows(c, defaultState(), NOW, 2), episodeRows(cat, defaultState(), NOW, 2));
  }
  assert.deepEqual(episodeRows(demo(), defaultState(), NOW, 2).map(rowIcon), [undefined, "play", "lock", "clock", "lock"]);
});
test("off: persisted entitlements are not read as changes (state untouched)", () => {
  const s = { ...defaultState(), entitlements: { weeklyUntil: NOW + 5, episodes: [3] } };
  const before = JSON.stringify(s);
  episodeRows(off(), s, NOW, 1); myListItem(off(), { ...s, myList: true }, NOW);
  assert.equal(JSON.stringify(s), before);
});
test("nextActionFor: off never returns paywall; demo equals nextAction; soon/end unchanged", () => {
  const e = defaultState().entitlements;
  assert.deepEqual(nextActionFor({ catalog: cat, currentN: 2, entitlements: e, now: NOW }), { type: "paywall", n: 3 });
  assert.deepEqual(nextActionFor({ catalog: demo(), currentN: 2, entitlements: e, now: NOW }), { type: "paywall", n: 3 });
  assert.deepEqual(nextActionFor({ catalog: off(), currentN: 2, entitlements: e, now: NOW }), { type: "play", n: 3 });
  assert.deepEqual(nextActionFor({ catalog: off(), currentN: 3, entitlements: e, now: NOW }), { type: "soon", n: 4 });
  assert.deepEqual(nextActionFor({ catalog: off(), currentN: 5, entitlements: e, now: NOW }), { type: "end", n: null });
});
test("myListItem off: first open episode is 1, continue/after use every playable episode", () => {
  const s = { ...defaultState(), myList: true };
  assert.deepEqual(myListItem(off(), { ...s, last: 3, progress: {} }, NOW), { n: 5, kind: "continue" });
  assert.deepEqual(myListItem(cat, { ...s, last: 3, progress: {} }, NOW), { n: 1, kind: "watch" }, "demo: 3 is locked so it starts over");
  assert.deepEqual(myListItem(off(), { ...s, last: 5, progress: {} }, NOW), { n: 1, kind: "again" });
});

// ---- W2-38 Episodes sheet tiles + ranges, Playback sheet choices (spec 2.13, 2.16) ----
const dc = JSON.parse(readFileSync(join(__dirname, "../../../shared/contract/detail.cases.json"), "utf8"));
const v3 = (k: string): any => { const r = validateCatalog(dc.catalogs[k]); assert.equal(r.ok, true); return r.catalog; };
const T0 = 1_800_000_000_000;
const sheetOf = (k: string, id: string, currentN: number | null, state: any = defaultDevice()) => episodeSheet(v3(k), sanitizeDevice(state, T0), T0, id, currentN)!;
const BRACKET = /\[[A-Z0-9 ]+\]/;

test("tiles: one per catalog episode, no ranges up to 25", () => {
  for (const [k, id, n] of [["room12", "room-12", 6], ["long25", "short", 25]] as const) {
    const s = sheetOf(k, id, 1);
    assert.equal(visibleTiles(s, rangeIndex(s, null)).length, n);
    assert.deepEqual(rangeTabs(s), []);
  }
});
test("tiles: names say number, title (released) and state; soon tiles have no title", () => {
  const st = { ...defaultDevice(), series: { "room-12": { last: 2, progress: {}, finished: [1], unlocked: [] } } };
  const tiles = visibleTiles(sheetOf("room12", "room-12", 2, st), 0);
  assert.deepEqual(tiles.map((x) => x.status), ["watched", "playing", null, "soon", "soon", "soon"]);
  assert.equal(tiles[2].title, "The Key");
  assert.equal(tiles[3].title, undefined);
  const names = tiles.map(tileName);
  assert.ok(names[1].includes("Episode 2") && names[1].includes("Say Your Side") && names[1].includes("playing"), names[1]);
  assert.ok(names[3].includes("Episode 4") && names[3].includes("coming soon"), names[3]);
  assert.ok(names.every((x) => !BRACKET.test(x)));
});
test("toTileData: available is a plain tile", () => {
  assert.deepEqual(toTileData({ n: 3, title: "The Key", status: "available" }), { n: 3, title: "The Key", status: null });
  assert.deepEqual(toTileData({ n: 4, title: null, status: "soon" }), { n: 4, title: undefined, status: "soon" });
});
test("tile tap: playing closes, soon toasts, others pick", () => {
  assert.equal(tileAction({ status: "playing" }), "close");
  assert.equal(tileAction({ status: "soon" }), "toast");
  for (const status of ["watched", "inprogress", null] as const) assert.equal(tileAction({ status }), "pick");
});
test("ranges only above 25: 26 -> 2 tabs, 60 -> 1–25 / 26–50 / 51–60 and the current range selected", () => {
  assert.equal(rangeTabs(sheetOf("long26", "mid", 1)).length, 2);
  const s = sheetOf("long60", "long", 33);
  const tabs = rangeTabs(s);
  assert.equal(tabs.length, 3);
  assert.ok(tabs[1].label.includes("26") && tabs[1].label.includes("50"), tabs[1].label);
  assert.equal(rangeIndex(s, null), 1, "range holding episode 33");
  const shown = visibleTiles(s, 1);
  assert.equal(shown.length, 25); assert.equal(shown[0].n, 26); assert.equal(shown[24].n, 50);
  assert.equal(visibleTiles(s, 2).length, 10);
  assert.equal(rangeIndex(s, 2), 2); assert.equal(rangeIndex(s, 9), 1, "invalid choice -> selected range");
  assert.equal(rangeIndex(sheetOf("long60", "long", null), null), 0, "nothing playing -> first range");
});
test("header texts: genre meta + 'Episodes 1–6'; long series uses the long meta and the shown range as heading", () => {
  const short = sheetTexts(sheetOf("room12", "room-12", 2), "Thriller");
  assert.equal(short.meta, t("sheet_episodes_meta", { genre: "Thriller", released: sheetOf("room12", "room-12", 2).released, total: 6 }));
  assert.equal(short.heading, t("sheet_episodes_range", { from: 1, to: 6 }));
  const long = sheetOf("long60", "long", 1);
  const lt = sheetTexts(long, "Thriller", 1);
  assert.equal(lt.meta, t("sheet_meta_long", { total: 60, released: long.released }));
  assert.equal(lt.heading, t("sheet_episodes_range", { from: 26, to: 50 }));
  assert.ok(!BRACKET.test(short.meta + short.heading + lt.meta));
});

test("playback: four speeds 0.75 / 1.0 / 1.25 / 1.5, saved as the default", () => {
  assert.deepEqual(speedOptions().map((o) => o.value), ["0.75", "1", "1.25", "1.5"]);
  assert.deepEqual([0.75, 1, 1.25, 1.5].map(speedNumber), ["0.75", "1.0", "1.25", "1.5"]);
  const s = applySpeedChoice(defaultDevice(), "1.25");
  assert.equal(s.settings.speed, 1.25);
  assert.equal(sanitizeDevice(JSON.parse(JSON.stringify(s)), T0).settings.speed, 1.25, "survives a save/load");
  const d = defaultDevice();
  assert.equal(applySpeedChoice(d, "2"), d, "unknown speed changes nothing");
});
test("playback: captions Off + languages whose name is in copy (no [LANGUAGE 2]); choice saves captions/captionLang", () => {
  const opts = captionOptions();
  const named = languageName("en") !== null;
  assert.deepEqual(opts.map((o) => o.value), named ? [CAPTIONS_OFF, "en"] : [CAPTIONS_OFF], "English drawn only once lang_en is in copy");
  assert.equal(opts[0].label, t("captions_off"));
  assert.ok(opts.every((o) => o.label && !BRACKET.test(o.label)));
  assert.deepEqual(captionOptions(["en"]).map((o) => o.value), [CAPTIONS_OFF, "en"]);
  const off = applyCaptionChoice(defaultDevice(), CAPTIONS_OFF);
  assert.equal(off.settings.captions, false); assert.equal(off.settings.captionLang, "en");
  assert.equal(captionValue(off.settings, ["en"]), CAPTIONS_OFF);
  const on = applyCaptionChoice(off, "en");
  assert.equal(on.settings.captions, true); assert.equal(captionValue(on.settings, ["en"]), "en");
  assert.equal(captionValue({ captions: true, captionLang: "es" }, ["en"]), "en", "a language without captions shows the first one");
  assert.equal(captionValue({ captions: true, captionLang: "en" }, []), CAPTIONS_OFF, "no drawable language -> Off");
});
