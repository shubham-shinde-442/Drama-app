import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateCatalog } from "../core/catalog.js";

const load = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), "utf8"));
const web = load("../data/catalog.json"), native = load("../../native/src/data/catalog.json");
const noDur = (e) => { const { durationSec, ...rest } = e; return rest; };

test("web and native shipped catalogs agree (only episodes[].durationSec may differ)", () => {
  for (const c of [web, native]) assert.equal(validateCatalog(c).ok, true);
  assert.equal(web.series.monetization, native.series.monetization, "series.monetization");
  assert.equal(web.series.freeEpisodes, native.series.freeEpisodes, "freeEpisodes");
  assert.deepEqual(web.series.genres, native.series.genres, "genres");
  assert.deepEqual(web.episodes.map((e) => e.n), native.episodes.map((e) => e.n), "episode numbers");
  assert.deepEqual(web.episodes.map((e) => !!e.placeholder), native.episodes.map((e) => !!e.placeholder), "placeholder flags");
  assert.deepEqual(web.series, native.series, "whole series object");
  assert.deepEqual(web.episodes.map(noDur), native.episodes.map(noDur), "episodes except durationSec");
});
