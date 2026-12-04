import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateCatalog } from "../core/catalog.js";
import { homeSections, search, shelves, seriesStateOf } from "../core/home.js";
import { monetizationOf, moneyOn } from "../core/entitlements.js";

const f = JSON.parse(readFileSync(new URL("../../shared/contract/home.cases.json", import.meta.url), "utf8"));
const valid = (c) => { const r = validateCatalog(c); assert.equal(r.ok, true, JSON.stringify(r.errors)); return r.catalog; };

test("shared contract: home.cases.json homeSections", () => {
  assert.ok(f.cases.length >= 5);
  for (const k of f.cases) assert.deepEqual(homeSections(valid(k.catalog), k.state, k.now, k.opts), k.expect, k.name);
});
test("shared contract: home.cases.json search", () => {
  const c = valid(f.search.catalog);
  for (const k of f.search.cases) assert.deepEqual(search(c, k.query).map((x) => x.seriesId), k.expect, k.name);
});
test("never an empty shelf, in any case", () => {
  for (const k of f.cases) for (const sh of homeSections(valid(k.catalog), k.state, k.now, k.opts).shelves) assert.ok(sh.items.length >= 1, `${k.name}: ${sh.id}`);
});
test("app brand is kept apart from series titles", () => {
  for (const k of f.cases) { const h = homeSections(valid(k.catalog), k.state, k.now, k.opts); assert.equal(h.app.name, "APP NAME"); assert.ok(h.hero.every((x) => x.title !== h.app.name)); }
});
test("pure: inputs are not mutated, same input gives the same output", () => {
  const k = f.cases[1]; const c = valid(k.catalog); const before = JSON.stringify([c, k.state]);
  assert.deepEqual(homeSections(c, k.state, k.now), homeSections(c, k.state, k.now));
  assert.equal(JSON.stringify([c, k.state]), before);
});
test("monetizationOf takes a series; only literal \"off\" is off", () => {
  const c = valid(f.cases[0].catalog);
  assert.equal(monetizationOf(c.series[0]), "off"); assert.equal(monetizationOf(c.series[1]), "demo");
  assert.equal(monetizationOf(c), "off", "a v3 catalog means its first series");
  for (const m of ["OFF", "Off", " off", null, 0, "free"]) assert.equal(moneyOn(monetizationOf({ monetization: m })), true, String(m));
});
test("seriesStateOf ignores prototype keys and gives other series nothing", () => {
  const st = { last: 2, progress: { 2: 5 }, entitlements: { weeklyUntil: 9e15, episodes: [1] } };
  assert.deepEqual(seriesStateOf(st, "x", 1), { last: null, progress: {}, entitlements: { weeklyUntil: 0, episodes: [] } });
  assert.equal(seriesStateOf(st, "a", 0).last, 2);
  assert.equal(seriesStateOf({ ...st, series: JSON.parse('{"__proto__": {"last": 3}}') }, "__proto__", 1).last, 3, "own key only, no prototype walk");
  assert.equal(seriesStateOf({ ...st, series: {} }, "toString", 1).last, null);
});
test("shelves: a dated episode already released is not coming soon; undated never is", () => {
  const c = valid(f.cases[0].catalog);
  const later = shelves(c, Date.UTC(2026, 11, 4)).find((s) => s.kind === "comingSoon");
  assert.deepEqual(later.items.map((x) => [x.seriesId, x.n]), [["a", 3]]);
});
