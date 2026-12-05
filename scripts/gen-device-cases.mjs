// Writes shared/contract/device.cases.json. Expectations are written by hand here (not computed by device.js).
import { writeFileSync } from "node:fs";
const OUT = process.argv[2];
const T0 = 1_700_000_000_000, WEEK = 604_800_000;
const clone = (x) => JSON.parse(JSON.stringify(x));
const SET = { captions: true, captionSize: "medium", captionLang: "en", speed: 1, autoplayNext: true, muted: false };
const D = (o = {}) => ({ v: 2, series: {}, weeklyUntil: 0, likes: [], myList: [], history: [], reminders: [], recentSearches: [],
  settings: { ...SET }, firstRunDone: false, tipsDismissed: [], noticeShown: { storage: false }, ...clone(o) });
const SD = (o = {}) => ({ last: null, progress: {}, finished: [], unlocked: [], ...o });

const FULL = D({
  series: { "room-12": SD({ last: 2, progress: { "2": 31.5 }, finished: [1], unlocked: [3] }), "night-shift": SD({ last: 1, progress: { "1": 4 } }) },
  weeklyUntil: T0 + 1000,
  likes: [{ seriesId: "night-shift", n: 1 }, { seriesId: "room-12", n: 2 }],
  myList: ["night-shift", "room-12"],
  history: [
    { seriesId: "night-shift", n: 1, at: T0 - 1000, position: 4, duration: 90, finished: false },
    { seriesId: "room-12", n: 2, at: T0 - 5000, position: 31.5, duration: null, finished: false },
    { seriesId: "room-12", n: 1, at: T0 - 9000, position: 0, duration: 80, finished: true },
  ],
  reminders: [{ seriesId: "room-12", n: 4, at: T0 + DAYS(3), createdAt: T0 - 100 }, { seriesId: "room-12", n: 5, at: null, createdAt: T0 - 200 }],
  recentSearches: ["Night", "room"],
  settings: { captions: false, captionSize: "large", captionLang: "pt-BR", speed: 1.25, autoplayNext: false, muted: true },
  firstRunDone: true,
  tipsDismissed: ["swipe-up"],
  noticeShown: { storage: true },
});
function DAYS(n) { return n * 86_400_000; }

const cases = [];
const san = (name, input, expect, now = T0) => cases.push({ fn: "sanitizeDevice", name, input, now, expect });
const mig = (name, input, expect, now = T0) => cases.push({ fn: "migrateV1", name, input, now, expect });
const load = (name, storage, expect, storageAfter, now = T0) => cases.push({ fn: "loadDevice", name, storage, now, expect, storageAfter });
const view = (name, state, id, expect) => cases.push({ fn: "seriesView", name, state, id, expect });
const wsv = (name, state, id, v, expect) => cases.push({ fn: "withSeriesView", name, state, id, view: v, expect });

// --- defaults and version
san("null -> defaults", null, D());
san("string -> defaults", "junk", D());
san("array -> defaults", [{ v: 2 }], D());
san("v missing -> defaults", { firstRunDone: true }, D());
san("v1 object -> defaults (v1 goes through migrateV1, not sanitize)", { v: 1, last: 2, progress: { "2": 5 } }, D());
san("v as string -> defaults", { v: "2", firstRunDone: true }, D());
san("v 2.5 -> defaults", { v: 2.5, firstRunDone: true }, D());
san("full valid state is kept as is", FULL, FULL);
san("unknown top-level and item fields are dropped",
  { ...clone(FULL), extra: 1, likes: [{ seriesId: "room-12", n: 2, at: 5 }], series: { "room-12": { ...SD({ last: 1 }), junk: true } } },
  { ...clone(FULL), likes: [{ seriesId: "room-12", n: 2 }], series: { "room-12": SD({ last: 1 }) } });

// --- each top-level key corrupt in isolation (the rest survives)
const DEF = { series: {}, weeklyUntil: 0, likes: [], myList: [], history: [], reminders: [], recentSearches: [], settings: { ...SET }, firstRunDone: false, tipsDismissed: [], noticeShown: { storage: false } };
const BAD = { series: [1, 2], weeklyUntil: "soon", likes: { 0: 1 }, myList: "room-12", history: null, reminders: 7, recentSearches: "night", settings: "loud", firstRunDone: "yes", tipsDismissed: { "swipe-up": true }, noticeShown: [true] };
for (const k of Object.keys(DEF)) san(`corrupt ${k} alone -> its default, rest kept`, { ...clone(FULL), [k]: BAD[k] }, { ...clone(FULL), [k]: clone(DEF[k]) });

// --- series map
san("series: bad ids dropped (case, prefix, length, proto-like)",
  D({ series: { Room: SD({ last: 1 }), "-x": SD({ last: 1 }), ["a".repeat(41)]: SD({ last: 1 }), ["__proto__"]: SD({ last: 1 }), "a b": SD({ last: 1 }), ["a".repeat(40)]: SD({ last: 2 }), "ok_1": SD({ last: 3 }) } }),
  D({ series: { ["a".repeat(40)]: SD({ last: 2 }), "ok_1": SD({ last: 3 }) } }));
san("series: non-object entry dropped", D({ series: { a: 1, b: null, c: [1], d: {} } }), D({ series: { d: SD() } }));
san("series entry: last bounds, progress keys/values, finished/unlocked dedupe+sort",
  D({ series: { s: { last: 10000, progress: { "0": 1, "01": 2, "10000": 3, "3": -1, "2": "5", "1": 12.5, "9999": 0, x: 1 }, finished: [3, 1, 3, "2", 0, 1.5, 10000], unlocked: "3" } } }),
  D({ series: { s: SD({ last: null, progress: { "1": 12.5, "9999": 0 }, finished: [1, 3], unlocked: [] }) } }));
san("series entry: last 0 and negative -> null", D({ series: { a: { last: 0 }, b: { last: -2 }, c: { last: 9999 } } }),
  D({ series: { a: SD(), b: SD(), c: SD({ last: 9999 }) } }));
{
  const many = {}; const keep = {};
  for (let i = 0; i < 201; i++) { const id = `s${String(i).padStart(3, "0")}`; many[id] = SD({ last: 1 }); if (i < 200) keep[id] = SD({ last: 1 }); }
  san("series cap 200 (first 200 kept)", D({ series: many }), D({ series: keep }));
}

// --- weeklyUntil
san("weeklyUntil negative -> 0", D({ weeklyUntil: -5 }), D());
san("weeklyUntil beyond now + 7 days -> clamped", D({ weeklyUntil: T0 + 2 * WEEK }), D({ weeklyUntil: T0 + WEEK }));
san("weeklyUntil in the past is kept (expired, harmless)", D({ weeklyUntil: T0 - 10 }), D({ weeklyUntil: T0 - 10 }));

// --- likes / myList
san("likes: bad items dropped, first duplicate wins, order kept",
  D({ likes: [{ seriesId: "b", n: 2 }, { seriesId: "a", n: 1 }, { seriesId: "b", n: 2 }, { seriesId: "B", n: 1 }, { seriesId: "a", n: 0 }, { seriesId: "a", n: "3" }, null, 5, { n: 3 }] }),
  D({ likes: [{ seriesId: "b", n: 2 }, { seriesId: "a", n: 1 }] }));
san("myList: bad ids dropped, duplicates removed, order kept",
  D({ myList: ["z", "a", "z", "", "A", 3, null, "night-shift"] }), D({ myList: ["z", "a", "night-shift"] }));

// --- history
san("history: required fields, duration null when unknown, finished strict boolean, dedupe (seriesId,n)",
  D({ history: [
    { seriesId: "a", n: 1, at: 10, position: 5, duration: 60, finished: true, extra: 1 },
    { seriesId: "a", n: 1, at: 9, position: 1, duration: 60, finished: false },
    { seriesId: "a", n: 2, at: 8, position: 0 },
    { seriesId: "a", n: 3, at: 7, position: 2, duration: "x", finished: "yes" },
    { seriesId: "a", n: 4, position: 2 },
    { seriesId: "a", n: 5, at: 1.5, position: 2 },
    { seriesId: "a", n: 6, at: 6, position: -1 },
    { seriesId: "a", n: 7, at: -1, position: 1 },
    { seriesId: "a", n: 8, at: 5, position: 1, duration: -3 },
    { seriesId: "Bad", n: 1, at: 5, position: 1 },
  ] }),
  D({ history: [
    { seriesId: "a", n: 1, at: 10, position: 5, duration: 60, finished: true },
    { seriesId: "a", n: 2, at: 8, position: 0, duration: null, finished: false },
    { seriesId: "a", n: 3, at: 7, position: 2, duration: null, finished: false },
    { seriesId: "a", n: 8, at: 5, position: 1, duration: null, finished: false },
  ] }));
{
  const h = []; for (let i = 0; i < 201; i++) h.push({ seriesId: "a", n: i + 1, at: 1000 - i, position: 0, duration: null, finished: false });
  san("history cap 200 (newest first = first 200 kept)", D({ history: h }), D({ history: h.slice(0, 200) }));
}

// --- reminders
san("reminders: at may be null, missing at/createdAt drops, dedupe (seriesId,n)",
  D({ reminders: [
    { seriesId: "a", n: 4, at: null, createdAt: 1 },
    { seriesId: "a", n: 4, at: 50, createdAt: 2 },
    { seriesId: "a", n: 5, at: 60, createdAt: 3, extra: true },
    { seriesId: "a", n: 6, createdAt: 3 },
    { seriesId: "a", n: 7, at: 70 },
    { seriesId: "a", n: 8, at: "soon", createdAt: 3 },
    { seriesId: "a", n: 10000, at: 1, createdAt: 3 },
  ] }),
  D({ reminders: [{ seriesId: "a", n: 4, at: null, createdAt: 1 }, { seriesId: "a", n: 5, at: 60, createdAt: 3 }] }));
{
  const r = []; for (let i = 0; i < 201; i++) r.push({ seriesId: "a", n: i + 1, at: null, createdAt: i });
  san("reminders cap 200", D({ reminders: r }), D({ reminders: r.slice(0, 200) }));
}

// --- recentSearches
san("recentSearches: trimmed, case-insensitive unique (first wins), empty and oversize dropped",
  D({ recentSearches: ["  Night  ", "night", "NIGHT", "", "   ", 5, null, "x".repeat(101), "y".repeat(100), "room"] }),
  D({ recentSearches: ["Night", "y".repeat(100), "room"] }));
san("recentSearches: very long string (oversize) dropped without trimming it",
  D({ recentSearches: [" ".repeat(500) + "a", "z".repeat(1000), "ok"] }), D({ recentSearches: ["ok"] }));
san("recentSearches cap 10", D({ recentSearches: ["q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8", "q9", "q10", "q11", "q12"] }),
  D({ recentSearches: ["q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8", "q9", "q10"] }));

// --- settings
san("settings: each bad field falls back alone",
  D({ settings: { captions: "no", captionSize: "huge", captionLang: "english", speed: 2, autoplayNext: false, muted: 1, extra: true } }),
  D({ settings: { ...SET, autoplayNext: false } }));
san("settings: every valid value kept (small, 0.75, eng, captions off)",
  D({ settings: { captions: false, captionSize: "small", captionLang: "eng", speed: 0.75, autoplayNext: true, muted: true } }),
  D({ settings: { captions: false, captionSize: "small", captionLang: "eng", speed: 0.75, autoplayNext: true, muted: true } }));
san("settings: speed as string and captionLang lower-case region rejected",
  D({ settings: { speed: "1.5", captionLang: "pt-br", captionSize: "Medium" } }), D());

// --- tips
san("tipsDismissed: bad ids dropped, unique", D({ tipsDismissed: ["swipe-up", "Swipe", "swipe-up", "", "a".repeat(41), "a-1", 3] }),
  D({ tipsDismissed: ["swipe-up", "a-1"] }));
{
  const t = []; for (let i = 0; i < 21; i++) t.push(`tip-${i}`);
  san("tipsDismissed cap 20", D({ tipsDismissed: t }), D({ tipsDismissed: t.slice(0, 20) }));
}
san("noticeShown: non-boolean storage -> false, extra keys dropped", D({ noticeShown: { storage: "yes", other: true } }), D());

// --- migrateV1
const V1 = { v: 1, last: 3, progress: { "3": 42, "1": 7 }, entitlements: { weeklyUntil: T0 + 1000, episodes: [5, 4] },
  settings: { muted: true, captions: false }, noticeShown: { storage: true }, likes: [1, 3, 2], myList: true };
mig("full v1 -> room-12 (likes newest = highest n first, unlocked sorted, settings carried, firstRunDone true)", V1, D({
  series: { "room-12": SD({ last: 3, progress: { "1": 7, "3": 42 }, finished: [], unlocked: [4, 5] }) },
  weeklyUntil: T0 + 1000,
  likes: [{ seriesId: "room-12", n: 3 }, { seriesId: "room-12", n: 2 }, { seriesId: "room-12", n: 1 }],
  myList: ["room-12"],
  settings: { ...SET, muted: true, captions: false },
  firstRunDone: true, noticeShown: { storage: true },
}));
mig("v1 weeklyUntil beyond now + 7 days is clamped", { ...V1, entitlements: { weeklyUntil: T0 + 3 * WEEK, episodes: [] }, likes: [], myList: false, progress: {}, last: null },
  D({ weeklyUntil: T0 + WEEK, settings: { ...SET, muted: true, captions: false }, firstRunDone: true, noticeShown: { storage: true } }));
mig("v1 myList false -> [], no likes, no progress -> no series entry", { v: 1, last: null, progress: {}, likes: [], myList: false },
  D({ firstRunDone: true }));
mig("corrupt v1 (v 0) -> defaults but firstRunDone true", { v: 0, last: 2 }, D({ firstRunDone: true }));
mig("null v1 -> defaults but firstRunDone true", null, D({ firstRunDone: true }));
mig("v1 values v2 forbids (episode > 9999) are dropped", { v: 1, last: 10000, progress: { "10000": 5, "2": 1 }, likes: [10000, 2], entitlements: { weeklyUntil: 0, episodes: [10000] } },
  D({ series: { "room-12": SD({ progress: { "2": 1 } }) }, likes: [{ seriesId: "room-12", n: 2 }], firstRunDone: true }));
mig("v1 bad fields fall back per key (progress junk, likes junk)", { v: 1, last: 2, progress: "x", likes: "x", myList: "yes", settings: { muted: "x" } },
  D({ series: { "room-12": SD({ last: 2 }) }, firstRunDone: true }));

// --- loadDevice (shared: no v0 keys; storage values: string = raw text, object = JSON.stringify, {"$pad": n, "json": x} = JSON + n spaces)
const ok = (state, o = {}) => ({ state, persistent: true, migrated: false, newer: false, ...o });
load("empty storage -> defaults, persistent, nothing written", {}, ok(D()), { "r12:v2": null, "r12:v1": null });
load("v2 present -> sanitized", { "r12:v2": FULL }, ok(FULL), { "r12:v2": FULL });
load("v2 corrupt JSON -> defaults, persistent", { "r12:v2": "{not json" }, ok(D()), {});
load("v2 key holds v 0 -> defaults (corrupt, not newer)", { "r12:v2": { v: 0, firstRunDone: true } }, ok(D()), {});
load("v2 key holds v 2.5 -> defaults (corrupt, not newer)", { "r12:v2": { v: 2.5 } }, ok(D()), {});
load("stored v 3 -> newer guard: defaults, not persistent, nothing written, v1 untouched",
  { "r12:v2": { v: 3, series: { x: {} } }, "r12:v1": V1 },
  ok(D(), { persistent: false, newer: true }), { "r12:v2": { v: 3, series: { x: {} } }, "r12:v1": V1 });
load("stored v 99 -> newer guard", { "r12:v2": { v: 99 } }, ok(D(), { persistent: false, newer: true }), { "r12:v2": { v: 99 } });
const MIGRATED = D({
  series: { "room-12": SD({ last: 3, progress: { "1": 7, "3": 42 }, unlocked: [4, 5] }) }, weeklyUntil: T0 + 1000,
  likes: [{ seriesId: "room-12", n: 3 }, { seriesId: "room-12", n: 2 }, { seriesId: "room-12", n: 1 }], myList: ["room-12"],
  settings: { ...SET, muted: true, captions: false }, firstRunDone: true, noticeShown: { storage: true },
});
load("v1 only -> migrated, v2 saved, v1 removed", { "r12:v1": V1 }, ok(MIGRATED, { migrated: true }), { "r12:v2": MIGRATED, "r12:v1": null });
load("v1 corrupt JSON -> migrated defaults with firstRunDone, v1 removed", { "r12:v1": "{{" }, ok(D({ firstRunDone: true }), { migrated: true }),
  { "r12:v2": D({ firstRunDone: true }), "r12:v1": null });
load("v2 and v1 both present -> v2 wins, v1 left alone", { "r12:v2": D({ firstRunDone: true }), "r12:v1": V1 }, ok(D({ firstRunDone: true })),
  { "r12:v2": D({ firstRunDone: true }), "r12:v1": V1 });
load("oversize v2 text (> 256 KiB) -> defaults, not parsed", { "r12:v2": { $pad: 262145, json: FULL } }, ok(D()), {});
load("oversize v1 text -> migrated defaults with firstRunDone", { "r12:v1": { $pad: 262145, json: V1 } }, ok(D({ firstRunDone: true }), { migrated: true }),
  { "r12:v1": null });

// --- seriesView / withSeriesView
view("existing series", FULL, "room-12", { last: 2, progress: { "2": 31.5 }, entitlements: { weeklyUntil: T0 + 1000, episodes: [3] }, likes: [2], myList: true, finished: [1] });
view("other series in the same state", FULL, "night-shift", { last: 1, progress: { "1": 4 }, entitlements: { weeklyUntil: T0 + 1000, episodes: [] }, likes: [1], myList: true, finished: [] });
view("missing series -> empty view (weeklyUntil is device-wide)", FULL, "nope", { last: null, progress: {}, entitlements: { weeklyUntil: T0 + 1000, episodes: [] }, likes: [], myList: false, finished: [] });
view("likes are ascending numbers of that series only", D({ likes: [{ seriesId: "a", n: 1 }, { seriesId: "b", n: 9 }, { seriesId: "a", n: 7 }, { seriesId: "a", n: 3 }] }), "a",
  { last: null, progress: {}, entitlements: { weeklyUntil: 0, episodes: [] }, likes: [1, 3, 7], myList: false, finished: [] });
wsv("round trip: withSeriesView(s, id, seriesView(s, id)) == s", FULL, "room-12",
  { last: 2, progress: { "2": 31.5 }, entitlements: { weeklyUntil: T0 + 1000, episodes: [3] }, likes: [2], myList: true, finished: [1] }, FULL);
wsv("round trip on a missing series creates no entry", FULL, "nope",
  { last: null, progress: {}, entitlements: { weeklyUntil: T0 + 1000, episodes: [] }, likes: [], myList: false, finished: [] }, FULL);
wsv("write: new likes to the front, myList to the front, per-series fields replaced", FULL, "room-12",
  { last: 3, progress: { "3": 10 }, entitlements: { weeklyUntil: T0 + 1000, episodes: [3, 4] }, likes: [2, 3, 5], myList: true, finished: [1, 2] },
  { ...clone(FULL), series: { ...clone(FULL.series), "room-12": SD({ last: 3, progress: { "3": 10 }, finished: [1, 2], unlocked: [3, 4] }) },
    likes: [{ seriesId: "room-12", n: 5 }, { seriesId: "room-12", n: 3 }, { seriesId: "night-shift", n: 1 }, { seriesId: "room-12", n: 2 }] });
wsv("write: unlike and remove from My List, other series untouched", FULL, "night-shift",
  { last: 1, progress: { "1": 4 }, entitlements: { weeklyUntil: T0 + 1000, episodes: [] }, likes: [], myList: false, finished: [] },
  { ...clone(FULL), likes: [{ seriesId: "room-12", n: 2 }], myList: ["room-12"] });
wsv("write: new series with data is added; myList to the front; weeklyUntil from the view", D({ myList: ["a"] }), "b",
  { last: 1, progress: {}, entitlements: { weeklyUntil: 5, episodes: [] }, likes: [1], myList: true, finished: [] },
  D({ series: { b: SD({ last: 1 }) }, weeklyUntil: 5, likes: [{ seriesId: "b", n: 1 }], myList: ["b", "a"] }));
wsv("invalid id -> same state", FULL, "Bad Id", { last: 1 }, FULL);
wsv("view not an object -> same state", FULL, "room-12", null, FULL);

const doc = "Device state v2 (ADR-010 decision 1). Shared by app/tests/device.test.mjs and native/src/__tests__/device.test.ts. One case per line. fn: sanitizeDevice(input, now) | migrateV1(input, now) | loadDevice(storage, now) | seriesView(state, id) | withSeriesView(state, id, view). loadDevice storage values: string = raw stored text, object = JSON.stringify(object), {\"$pad\": n, \"json\": x} = JSON.stringify(x) + n spaces. storageAfter: key -> expected parsed JSON, or null = key absent; keys not listed are not checked. v0 keys (web only) are tested outside this file.";
writeFileSync(OUT, `{\n "_doc": ${JSON.stringify(doc)},\n "cases": [\n${cases.map((c) => "  " + JSON.stringify(c)).join(",\n")}\n ]\n}\n`);
console.log(cases.length, "cases");
