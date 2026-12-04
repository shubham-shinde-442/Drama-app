import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateCatalog, migrateCatalog, seriesCatalog } from "../core/catalog.js";
import { sampleCatalog } from "./helpers.mjs";

const bad = (mut, expectFragment) => {
  const c = sampleCatalog(); mut(c);
  const r = validateCatalog(c);
  assert.equal(r.ok, false, expectFragment);
  assert.equal(r.catalog, null);
  assert.ok(r.errors.length > 0);
  if (expectFragment) assert.ok(r.errors.some((e) => e.includes(expectFragment)), `${expectFragment} in ${JSON.stringify(r.errors)}`);
};
test("valid catalog", () => {
  const r = validateCatalog(sampleCatalog());
  assert.equal(r.ok, true); assert.deepEqual(r.errors, []); assert.equal(r.catalog.series[0].episodes.length, 5);
});
test("accepts string JSON? no: only objects (callers parse)", () => {
  assert.equal(validateCatalog("{}").ok, false);
});
test("returns error result, never throws, for junk", () => {
  for (const j of [null, undefined, 0, "", [], true, {}, { schema: 1 }, { schema: 1, series: null, episodes: null }, { schema: 1, series: {}, episodes: "x" }]) {
    const r = validateCatalog(j);
    assert.equal(r.ok, false, JSON.stringify(j)); assert.equal(r.catalog, null); assert.ok(Array.isArray(r.errors) && r.errors.length);
  }
});
test("schema must be 1, 2 or 3", () => {
  bad((c) => { delete c.schema; }, "schema");
  bad((c) => { c.schema = 4; }, "schema");
  bad((c) => { c.schema = "1"; }, "schema");
  const c = sampleCatalog(); c.schema = 2; assert.equal(validateCatalog(c).ok, true);
});
test("v1 is migrated (via v2) to v3 without mutating the input", () => {
  const c = sampleCatalog(); const before = JSON.stringify(c);
  const r = validateCatalog(c);
  assert.equal(r.catalog.schema, 3); assert.deepEqual(r.catalog.series[0].genres, ["Thriller"]); assert.deepEqual(r.catalog.shelves, []); assert.equal(r.catalog.app.name, "APP NAME");
  assert.equal(JSON.stringify(c), before);
  assert.equal(migrateCatalog(c).schema, 3);
  assert.equal(migrateCatalog(null), null);
  assert.equal(migrateCatalog({ schema: 4 }).schema, 4);
});
test("shared contract: catalog.cases.json", () => {
  const f = JSON.parse(readFileSync(new URL("../../shared/contract/catalog.cases.json", import.meta.url), "utf8"));
  assert.ok(f.valid.length > 0 && f.invalid.length > 0);
  for (const k of f.valid) {
    const r = validateCatalog(k.input);
    assert.equal(r.ok, true, `${k.name}: ${JSON.stringify(r.errors)}`);
    assert.equal(r.catalog.schema, k.expect.schema, k.name);
    const v = seriesCatalog(r.catalog, k.expect.seriesId);
    assert.deepEqual(v.series.genres, k.expect.genres, k.name);
    assert.deepEqual(v.series.shelves, k.expect.shelves, k.name);
    assert.equal(v.series.monetization ?? null, k.expect.monetization, k.name);
    if (k.expect.seriesIds) assert.deepEqual(r.catalog.series.map((s) => s.id), k.expect.seriesIds, k.name);
  }
  for (const k of f.invalid) {
    const r = validateCatalog(k.input);
    assert.equal(r.ok, false, k.name);
    assert.ok(r.errors.some((e) => e.includes(k.errorIncludes)), `${k.name}: ${JSON.stringify(r.errors)}`);
  }
});
test("the shipped catalog is schema 3: one real series, monetization off, app brand separate", async () => {
  const raw = JSON.parse(readFileSync(new URL("../data/catalog.json", import.meta.url), "utf8"));
  assert.equal(raw.schema, 3); assert.equal(raw.series.length, 1); assert.equal(raw.series[0].id, "room-12"); assert.equal(raw.series[0].monetization, "off");
  assert.equal(raw.app.name, "DramaClips"); assert.notEqual(raw.app.name, raw.series[0].title);
});
test("zero episodes: valid but flagged empty (AC-53 shows 'No episodes yet.')", () => {
  const c = sampleCatalog(); c.episodes = [];
  const r = validateCatalog(c);
  assert.equal(r.ok, true); assert.equal(r.empty, true); assert.deepEqual(r.catalog.series[0].episodes, []);
  assert.equal(validateCatalog(sampleCatalog()).empty, false);
});
test("series fields", () => {
  bad((c) => { delete c.series.title; }, "series.title");
  bad((c) => { c.series.title = "  "; }, "series.title");
  bad((c) => { delete c.series.aiLabel; }, "series.aiLabel");
  bad((c) => { c.series.aiLabel = ""; }, "series.aiLabel");
  bad((c) => { delete c.series.freeEpisodes; }, "freeEpisodes");
  bad((c) => { c.series.freeEpisodes = -1; }, "freeEpisodes");
  bad((c) => { c.series.freeEpisodes = 1.5; }, "freeEpisodes");
  bad((c) => { c.series.freeEpisodes = "2"; }, "freeEpisodes");
  bad((c) => { c.series = null; }, "series");
});
test("freeEpisodes 0 is allowed", () => {
  const c = sampleCatalog(); c.series.freeEpisodes = 0; assert.equal(validateCatalog(c).ok, true);
});
test("episode numbering", () => {
  bad((c) => { c.episodes[1].n = 1; }, "episodes[1].n");
  bad((c) => { c.episodes[0].n = 0; c.episodes[1].n = 1; }, "n");
  bad((c) => { c.episodes[2].n = "3"; }, "episodes[2].n");
  bad((c) => { [c.episodes[0], c.episodes[1]] = [c.episodes[1], c.episodes[0]]; }, "n");
  bad((c) => { c.episodes[3].n = 9; }, "n");
  bad((c) => { c.episodes[0] = null; }, "episodes[0]");
});
test("playable episodes need title, safe video path, captions", () => {
  bad((c) => { delete c.episodes[0].video; c.episodes[0].title = "x"; c.episodes[1].video = ""; }, "episodes[1].video");
  bad((c) => { c.episodes[0].title = ""; }, "episodes[0].title");
  for (const p of ["../x.mp4", "media/../../x.mp4", "/abs.mp4", "http://evil/x.mp4", "https://x/y.mp4", "//evil/x.mp4", "javascript:alert(1)", "data:video/mp4;base64,AA", "media\\x.mp4", "file:///x"]) {
    bad((c) => { c.episodes[0].video = p; }, "episodes[0].video");
  }
  bad((c) => { delete c.episodes[0].captions; }, "episodes[0].captions");
  bad((c) => { c.episodes[0].captions = "srt"; }, "episodes[0].captions");
  bad((c) => { c.episodes[0].captions = "../x.vtt"; }, "episodes[0].captions");
  bad((c) => { c.episodes[0].captions = "http://x/y.vtt"; }, "episodes[0].captions");
  bad((c) => { c.episodes[0].captions = "media/a.txt"; }, "episodes[0].captions");
});
test("poster optional but must be safe", () => {
  const c = sampleCatalog(); delete c.episodes[0].poster; assert.equal(validateCatalog(c).ok, true);
  bad((x) => { x.episodes[0].poster = "https://x/y.jpg"; }, "episodes[0].poster");
  bad((x) => { x.series.poster = "../p.jpg"; }, "series.poster");
});
test("durationSec optional, positive number", () => {
  const c = sampleCatalog(); c.episodes[0].durationSec = 65; assert.equal(validateCatalog(c).ok, true);
  bad((x) => { x.episodes[0].durationSec = -1; }, "durationSec");
  bad((x) => { x.episodes[0].durationSec = "65"; }, "durationSec");
});
test("coming-soon episodes need only n and title", () => {
  const c = sampleCatalog(); c.episodes[3] = { n: 4 }; // title optional for soon
  assert.equal(validateCatalog(c).ok, true);
});
test("collects every error, not just the first", () => {
  const c = sampleCatalog(); delete c.series.title; c.series.freeEpisodes = -1; c.episodes[0].video = "../x";
  assert.ok(validateCatalog(c).errors.length >= 3);
});
test("normalised output drops unknown/internal fields and does not alias input", () => {
  const c = sampleCatalog(); c.series.note = "dev only"; c.episodes[0].secret = 1;
  const r = validateCatalog(c);
  assert.equal("note" in r.catalog.series[0], false); assert.equal("secret" in r.catalog.series[0].episodes[0], false);
  r.catalog.series[0].episodes[0].title = "changed"; assert.equal(c.episodes[0].title, "One");
});
test("the shipped app/data/catalog.json validates", async () => {
  const { readFile } = await import("node:fs/promises");
  const raw = JSON.parse(await readFile(new URL("../data/catalog.json", import.meta.url), "utf8"));
  const r = validateCatalog(raw);
  assert.equal(r.ok, true, JSON.stringify(r.errors));
});

test("X-5 isSafePath rejects escapes, control chars, query/fragment, dot segments", async () => {
  const { isSafePath } = await import("../core/catalog.js");
  for (const p of ["media/%2e%2e/x.mp4", "media/%2E%2E/x.mp4", "a%2fb.mp4", "a%5Cb.mp4", "ja\nvascript:alert(1)", "a\tb.mp4", "a\rb", "a\u0000b", "a b.mp4",
    "x.mp4?x=1", "x.mp4#f", "./x.mp4", "media/./x.mp4", "a\u202eb.mp4", "a%0Ab.mp4", "a%00b"]) assert.equal(isSafePath(p), false, JSON.stringify(p));
  for (const p of ["media/ep1.mp4", "media/ep%201.mp4", "a/b/c.vtt"]) assert.equal(isSafePath(p), true, p);
});

// ---- schema v3 ----
const v3 = () => ({
  schema: 3, app: { name: "APP NAME" },
  series: [
    { id: "a", title: "A", aiLabel: "AI", freeEpisodes: 1, poster: "media/a.jpg", genres: ["Drama"], monetization: "off", episodes: [{ n: 1, title: "One", video: "media/a1.mp4", captions: "burned" }] },
    { id: "b", title: "B", aiLabel: "AI", freeEpisodes: 0, poster: "media/b.jpg", episodes: [] },
  ],
  shelves: [{ id: "picks", title: "Picks", seriesIds: ["b"] }],
});
test("v3: output always has app, series[], shelves[], featured[], ranking[] and per-series arrays", () => {
  const r = validateCatalog(v3());
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  assert.deepEqual(Object.keys(r.catalog).sort(), ["app", "featured", "ranking", "schema", "series", "shelves"]);
  assert.deepEqual(r.catalog.series[1], { id: "b", title: "B", aiLabel: "AI", freeEpisodes: 0, poster: "media/b.jpg", genres: [], tags: [], badges: [], episodes: [] });
  assert.equal(r.empty, false);
});
test("v3: size caps on series, episodes, shelves, featured", () => {
  const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const c1 = v3(); c1.series = many(201, (i) => ({ ...c1.series[1], id: `s${i}` }));
  assert.ok(validateCatalog(c1).errors.some((e) => e.startsWith("series: at most")));
  const c2 = v3(); c2.series[0].episodes = many(501, (i) => ({ n: i + 1 }));
  assert.ok(validateCatalog(c2).errors.some((e) => e.includes("series[0].episodes: at most")));
  const c3 = v3(); c3.shelves = many(51, (i) => ({ id: `x${i}`, title: "X", seriesIds: ["a"] }));
  assert.ok(validateCatalog(c3).errors.some((e) => e.startsWith("shelves:")));
  const c4 = v3(); c4.series = many(21, (i) => ({ ...c4.series[1], id: `s${i}` })); c4.shelves = []; c4.featured = c4.series.map((s) => s.id);
  assert.ok(validateCatalog(c4).errors.some((e) => e.startsWith("featured")));
});
test("v3: only literal \"off\" is accepted as off; per-series monetization", () => {
  const r = validateCatalog(v3());
  assert.equal(seriesCatalog(r.catalog).series.monetization, "off");
  assert.equal(seriesCatalog(r.catalog, "b").series.monetization, undefined);
});
test("v2 per-series shelves become top-level owner shelves; poster falls back to a released episode only", () => {
  const c = { schema: 2, series: { id: "x", title: "X", aiLabel: "AI", freeEpisodes: 1, shelves: ["Top Picks", "top picks", "Hot"] },
    episodes: [{ n: 1, title: "Soon", poster: "media/spoiler.jpg" }, { n: 2, title: "Two", video: "media/2.mp4", poster: "media/2.jpg", captions: "burned" }] };
  const r = validateCatalog(c);
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  assert.deepEqual(r.catalog.shelves, [{ id: "top-picks", title: "Top Picks", seriesIds: ["x"] }, { id: "hot", title: "Hot", seriesIds: ["x"] }]);
  assert.equal(r.catalog.series[0].poster, "media/2.jpg");
  assert.deepEqual(seriesCatalog(r.catalog).series.shelves, ["Top Picks", "Hot"]);
});
test("v2 without a series id gets a stable id", () => {
  const r = validateCatalog({ ...sampleCatalog(), series: { ...sampleCatalog().series, id: undefined } });
  assert.equal(r.ok, true); assert.equal(r.catalog.series[0].id, "series-1");
});
test("seriesCatalog: v2-shaped view of one series, cached, identity for single-series input", () => {
  const r = validateCatalog(sampleCatalog());
  const v = seriesCatalog(r.catalog);
  assert.equal(v.series.title, "ROOM 12"); assert.equal(v.series.genre, "Thriller"); assert.equal(v.episodes.length, 5);
  assert.equal("episodes" in v.series, false);
  assert.equal(seriesCatalog(r.catalog), v, "cached per catalog");
  assert.equal(seriesCatalog(v), v);
  assert.equal(seriesCatalog(r.catalog, "nope"), null);
  assert.equal(seriesCatalog(null), null);
  assert.deepEqual(seriesCatalog(r.catalog.series[0]).episodes, r.catalog.series[0].episodes);
});
test("releaseTime: date-only is UTC midnight; date-time needs an offset", async () => {
  const { releaseTime } = await import("../core/catalog.js");
  assert.equal(releaseTime("2026-12-01"), Date.UTC(2026, 11, 1));
  assert.equal(releaseTime("2026-12-01T05:30:00+05:30"), Date.UTC(2026, 11, 1));
  for (const s of ["2026-12-01T05:30", "2026-13-01", "2026-02-30", "26-1-1", "", null, "2026-12-01T25:00Z"]) assert.ok(Number.isNaN(releaseTime(s)), String(s));
});
