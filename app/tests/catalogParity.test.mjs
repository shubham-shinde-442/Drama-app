import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateCatalog } from "../core/catalog.js";
import { homeSections, search } from "../core/home.js";
import { defaultDevice } from "../core/device.js";

const load = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), "utf8"));
const web = load("../data/catalog.json"), native = load("../../native/src/data/catalog.json");
const noDur = (e) => { const { durationSec, ...rest } = e; return rest; };
const meta = (s) => { const { episodes, ...rest } = s; return rest; };

test("web and native shipped catalogs agree (only episodes[].durationSec may differ)", () => {
  for (const c of [web, native]) assert.equal(validateCatalog(c).ok, true);
  assert.equal(web.schema, 3); assert.equal(native.schema, 3);
  assert.deepEqual(web.app, native.app, "app brand");
  for (const k of ["shelves", "featured", "ranking"]) assert.deepEqual(web[k], native[k], k);
  assert.deepEqual(web.series.map((s) => s.id), native.series.map((s) => s.id), "series ids");
  web.series.forEach((w, i) => {
    const n = native.series[i];
    assert.equal(w.monetization, n.monetization, "series.monetization");
    assert.equal(w.freeEpisodes, n.freeEpisodes, "freeEpisodes");
    assert.deepEqual(meta(w), meta(n), "whole series object except episodes");
    assert.deepEqual(w.episodes.map((e) => !!e.placeholder), n.episodes.map((e) => !!e.placeholder), "placeholder flags");
    assert.deepEqual(w.episodes.map(noDur), n.episodes.map(noDur), "episodes except durationSec");
  });
});

test("shipped catalogs give the same Home sections and search results on web and native data", () => {
  const state = defaultDevice();
  const now = Date.UTC(2026, 10, 29);
  const strip = (h) => JSON.parse(JSON.stringify(h, (k, v) => (k === "durationSec" ? undefined : v)));
  const [w, n] = [web, native].map((c) => validateCatalog(c).catalog);
  assert.deepEqual(strip(homeSections(w, state, now)), strip(homeSections(n, state, now)));
  assert.deepEqual(search(w, "room"), search(n, "room"));
  const h = homeSections(w, state, now);
  assert.deepEqual(h.hero.map((x) => [x.seriesId, x.n]), [["room-12", 1], ["room-12", 2], ["room-12", 3]], "one real series: one hero slide per released episode");
  assert.deepEqual(h.tabs, ["popular", "new", "categories"], "no owner ranking: no ranking tab");
  assert.deepEqual(h.comingSoon.map((x) => [x.n, x.releaseDate]), [[4, null], [5, null], [6, null]], "undated coming-soon rows are listed");
});
