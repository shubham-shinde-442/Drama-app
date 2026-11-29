import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateCatalog, migrateCatalog } from "../core/catalog.js";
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
  assert.equal(r.ok, true); assert.deepEqual(r.errors, []); assert.equal(r.catalog.episodes.length, 5);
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
test("schema must be 1 or 2", () => {
  bad((c) => { delete c.schema; }, "schema");
  bad((c) => { c.schema = 3; }, "schema");
  bad((c) => { c.schema = "1"; }, "schema");
  const c = sampleCatalog(); c.schema = 2; assert.equal(validateCatalog(c).ok, true);
});
test("v1 is migrated to v2 without mutating the input", () => {
  const c = sampleCatalog(); const before = JSON.stringify(c);
  const r = validateCatalog(c);
  assert.equal(r.catalog.schema, 2); assert.deepEqual(r.catalog.series.genres, ["Thriller"]); assert.deepEqual(r.catalog.series.shelves, []);
  assert.equal(JSON.stringify(c), before);
  assert.equal(migrateCatalog(c).schema, 2);
  assert.equal(migrateCatalog(null), null);
  assert.equal(migrateCatalog({ schema: 3 }).schema, 3);
});
test("shared contract: catalog.cases.json", () => {
  const f = JSON.parse(readFileSync(new URL("../../shared/contract/catalog.cases.json", import.meta.url), "utf8"));
  assert.ok(f.valid.length > 0 && f.invalid.length > 0);
  for (const k of f.valid) {
    const r = validateCatalog(k.input);
    assert.equal(r.ok, true, `${k.name}: ${JSON.stringify(r.errors)}`);
    assert.equal(r.catalog.schema, k.expect.schema, k.name);
    assert.deepEqual(r.catalog.series.genres, k.expect.genres, k.name);
    assert.deepEqual(r.catalog.series.shelves, k.expect.shelves, k.name);
    assert.equal(r.catalog.series.monetization ?? null, k.expect.monetization, k.name);
  }
  for (const k of f.invalid) {
    const r = validateCatalog(k.input);
    assert.equal(r.ok, false, k.name);
    assert.ok(r.errors.some((e) => e.includes(k.errorIncludes)), `${k.name}: ${JSON.stringify(r.errors)}`);
  }
});
test("the shipped catalog is schema 2 with monetization off", async () => {
  const raw = JSON.parse(readFileSync(new URL("../data/catalog.json", import.meta.url), "utf8"));
  assert.equal(raw.schema, 2); assert.equal(raw.series.monetization, "off");
});
test("zero episodes: valid but flagged empty (AC-53 shows 'No episodes yet.')", () => {
  const c = sampleCatalog(); c.episodes = [];
  const r = validateCatalog(c);
  assert.equal(r.ok, true); assert.equal(r.empty, true); assert.deepEqual(r.catalog.episodes, []);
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
  assert.equal("note" in r.catalog.series, false); assert.equal("secret" in r.catalog.episodes[0], false);
  r.catalog.episodes[0].title = "changed"; assert.equal(c.episodes[0].title, "One");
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
