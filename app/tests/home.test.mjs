import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateCatalog } from "../core/catalog.js";
import * as home from "../core/home.js";
import { homeSections, search, seriesStateOf, heroSlides, heroItems, cardOf } from "../core/home.js";
import { defaultDevice, sanitizeDevice } from "../core/device.js";
import { monetizationOf, moneyOn } from "../core/entitlements.js";

const f = JSON.parse(readFileSync(new URL("../../shared/contract/home.cases.json", import.meta.url), "utf8"));
const valid = (c) => { const r = validateCatalog(typeof c === "string" ? f.catalogs[c] : c); assert.equal(r.ok, true, JSON.stringify(r.errors)); return r.catalog; };

test("shared contract: home.cases.json homeSections", () => {
  assert.ok(f.cases.length >= 5);
  for (const k of f.cases) assert.deepEqual(homeSections(valid(k.catalog), k.state, k.now, k.opts), k.expect, k.name);
});
test("shared contract: home.cases.json selectors", () => {
  assert.ok(f.selectors.length >= 15);
  for (const k of f.selectors) assert.deepEqual(home[k.fn](valid(k.catalog), ...k.args), k.expect, k.name);
});
test("shared contract: home.cases.json search", () => {
  const c = valid(f.search.catalog);
  for (const k of f.search.cases) assert.deepEqual(search(c, k.query).map((x) => x.seriesId), k.expect, k.name);
});
test("contract states are valid v2 device states (sanitizeDevice keeps them as they are)", () => {
  const states = [...f.cases.map((k) => [k.state, k.now]), ...f.selectors.flatMap((k) => k.args.filter((a) => a && a.v === 2).map((a) => [a, 0]))];
  assert.ok(states.length >= 8);
  for (const [s, now] of states) assert.deepEqual(sanitizeDevice(s, now), s);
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
  const c = valid("multi");
  assert.equal(monetizationOf(c.series[0]), "off"); assert.equal(monetizationOf(c.series[1]), "demo");
  assert.equal(monetizationOf(c), "off", "a v3 catalog means its first series");
  for (const m of ["OFF", "Off", " off", null, 0, "free"]) assert.equal(moneyOn(monetizationOf({ monetization: m })), true, String(m));
});
test("seriesStateOf reads the v2 seriesView; prototype keys and unknown series get nothing", () => {
  const empty = { last: null, progress: {}, entitlements: { weeklyUntil: 0, episodes: [] }, likes: [], myList: false, finished: [] };
  const st = { ...defaultDevice(), weeklyUntil: 5, series: { a: { last: 2, progress: { 2: 5 }, finished: [1], unlocked: [3] } }, likes: [{ seriesId: "a", n: 2 }], myList: ["a"] };
  assert.deepEqual(seriesStateOf(st, "a"), { last: 2, progress: { 2: 5 }, entitlements: { weeklyUntil: 5, episodes: [3] }, likes: [2], myList: true, finished: [1] });
  assert.deepEqual(seriesStateOf(st, "x"), { ...empty, entitlements: { weeklyUntil: 5, episodes: [] } });
  assert.deepEqual(seriesStateOf({ ...st, series: JSON.parse('{"__proto__": {"last": 3}}') }, "__proto__"), { ...empty, entitlements: { weeklyUntil: 5, episodes: [] } });
  assert.deepEqual(seriesStateOf(st, "toString").last, null);
  assert.deepEqual(seriesStateOf(null, "a"), empty);
});
test("heroSlides: zero series -> []; heroItems is the same function", () => {
  assert.deepEqual(heroSlides({ series: [] }, defaultDevice(), 0), []);
  assert.deepEqual(heroSlides(null, defaultDevice(), 0), []);
  assert.equal(heroItems, heroSlides);
});
test("cardOf keeps its shape (W1-05 imports it)", () => {
  const c = valid("multi");
  assert.deepEqual(cardOf(c.series[2]), { seriesId: "c", title: "Cold Open", poster: "media/c.jpg", badges: ["hot", "exclusive"] });
  const s = { id: "z", title: "Z", episodes: [{ n: 1, poster: "media/soon.jpg" }, { n: 2, video: "v.mp4", poster: "media/p2.jpg" }] };
  assert.deepEqual(cardOf(s), { seriesId: "z", title: "Z", poster: "media/p2.jpg", badges: [] }, "never a coming-soon poster");
});
test("continueWatching ignores malformed history rows", () => {
  const c = valid("multi");
  const st = { ...defaultDevice(), series: { a: { last: 1, progress: { 1: 5 }, finished: [], unlocked: [] }, b: { last: 1, progress: { 1: 7 }, finished: [], unlocked: [] } },
    history: [null, { seriesId: "b", at: "x" }, { seriesId: "b", n: 1, at: 10, position: 7, duration: null, finished: false }, { seriesId: "a", n: 1, at: 20, position: 5, duration: null, finished: false }] };
  assert.deepEqual(home.continueWatching(c, st, 0).map((x) => x.seriesId), ["a", "b"]);
});
