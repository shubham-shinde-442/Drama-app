import assert from "../testing/assert";
import { readFileSync } from "fs";
import { join } from "path";
import { validateCatalog } from "../core/catalog";
import * as home from "../core/home";
import { homeSections, search, seriesStateOf, heroSlides, heroItems, cardOf } from "../core/home";
import { defaultDevice, sanitizeDevice } from "../core/device";
import { monetizationOf, moneyOn } from "../core/entitlements";
import { seriesDetailView } from "../core/seriesDetail";
import { navReduce, initialNav } from "../core/nav";
import { seriesList } from "../core/browse";

const f = JSON.parse(readFileSync(join(__dirname, "../../../shared/contract/home.cases.json"), "utf8"));
const valid = (c: unknown) => { const r = validateCatalog(typeof c === "string" ? f.catalogs[c] : c); assert.equal(r.ok, true, JSON.stringify(r.errors)); return r.catalog!; };
const fns = home as unknown as Record<string, (...a: unknown[]) => unknown>;

test("shared contract: home.cases.json homeSections", () => {
  assert.ok(f.cases.length >= 5);
  for (const k of f.cases) assert.deepEqual(homeSections(valid(k.catalog), k.state, k.now, k.opts), k.expect, k.name);
});
test("shared contract: home.cases.json selectors", () => {
  assert.ok(f.selectors.length >= 15);
  for (const k of f.selectors) assert.deepEqual(fns[k.fn](valid(k.catalog), ...k.args), k.expect, k.name);
});
test("shared contract: home.cases.json search", () => {
  const c = valid(f.search.catalog);
  for (const k of f.search.cases) assert.deepEqual(search(c, k.query).map((x) => x.seriesId), k.expect, k.name);
});
test("contract states are valid v2 device states (sanitizeDevice keeps them as they are)", () => {
  const states: [unknown, number][] = [...f.cases.map((k: any) => [k.state, k.now]), ...f.selectors.flatMap((k: any) => k.args.filter((a: any) => a && a.v === 2).map((a: unknown) => [a, 0]))];
  assert.ok(states.length >= 8);
  for (const [s, now] of states) assert.deepEqual(sanitizeDevice(s, now), s);
});
test("never an empty shelf, in any case", () => {
  for (const k of f.cases) for (const sh of homeSections(valid(k.catalog), k.state, k.now, k.opts).shelves) assert.ok(sh.items.length >= 1, `${k.name}: ${sh.id}`);
});
test("app brand is kept apart from series titles", () => {
  for (const k of f.cases) { const h = homeSections(valid(k.catalog), k.state, k.now, k.opts); assert.equal(h.app.name, "APP NAME"); assert.ok(h.hero.every((x) => x.title !== h.app.name)); }
});
test("monetizationOf takes a series; only literal \"off\" is off", () => {
  const c = valid("multi");
  assert.equal(monetizationOf(c.series[0]), "off"); assert.equal(monetizationOf(c.series[1]), "demo");
  assert.equal(monetizationOf(c), "off");
  for (const m of ["OFF", "Off", " off", null, 0, "free"]) assert.equal(moneyOn(monetizationOf({ monetization: m } as any)), true);
});
test("seriesStateOf reads the v2 seriesView; unknown series and prototype keys get nothing", () => {
  const empty = { last: null, progress: {}, entitlements: { weeklyUntil: 5, episodes: [] }, likes: [], myList: false, finished: [] };
  const st = { ...defaultDevice(), weeklyUntil: 5, series: { a: { last: 2, progress: { 2: 5 }, finished: [1], unlocked: [3] } }, likes: [{ seriesId: "a", n: 2 }], myList: ["a"] };
  assert.deepEqual(seriesStateOf(st, "a"), { last: 2, progress: { 2: 5 }, entitlements: { weeklyUntil: 5, episodes: [3] }, likes: [2], myList: true, finished: [1] });
  assert.deepEqual(seriesStateOf(st, "x"), empty);
  assert.deepEqual(seriesStateOf({ ...st, series: JSON.parse('{"__proto__": {"last": 3}}') }, "__proto__"), empty);
  assert.equal(seriesStateOf(st, "toString").last, null);
  assert.deepEqual(seriesStateOf(null, "a"), { ...empty, entitlements: { weeklyUntil: 0, episodes: [] } });
});
test("heroSlides: zero series -> []; heroItems is the same function", () => {
  assert.deepEqual(heroSlides({ series: [] } as any, defaultDevice(), 0), []);
  assert.deepEqual(heroSlides(null, defaultDevice(), 0), []);
  assert.equal(heroItems, heroSlides);
});
test("cardOf keeps its shape (W1-05 imports it)", () => {
  assert.deepEqual(cardOf(valid("multi").series[2]), { seriesId: "c", title: "Cold Open", poster: "media/c.jpg", badges: ["hot", "exclusive"] });
});
test("existing selectors accept a v3 catalog and default to its first series", () => {
  const c = valid("multi");
  const st = { v: 1 as const, last: null, progress: {}, entitlements: { weeklyUntil: 0, episodes: [] }, settings: { muted: false, captions: true }, noticeShown: { storage: false }, likes: [], myList: false };
  assert.equal(seriesDetailView(c, st, 0).title, "Night Call");
  assert.equal(seriesDetailView(c, st, 0, "b").title, "Boss Bride");
  assert.deepEqual(seriesList(c).map((s) => s.id), ["a", "b", "c"]);
  const r = navReduce(initialNav(), { type: "open", n: 1 }, { catalog: c, entitlements: st.entitlements, now: 0 });
  assert.deepEqual(r.state.screen, { name: "watch", n: 1 });
});
