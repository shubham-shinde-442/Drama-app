import assert from "../testing/assert";
import { readFileSync } from "fs";
import { join } from "path";
import { validateCatalog } from "../core/catalog";
import { homeSections, search, shelves, seriesStateOf } from "../core/home";
import { monetizationOf, moneyOn } from "../core/entitlements";
import { seriesDetailView } from "../core/seriesDetail";
import { navReduce, initialNav } from "../core/nav";
import { seriesList } from "../core/browse";

const f = JSON.parse(readFileSync(join(__dirname, "../../../shared/contract/home.cases.json"), "utf8"));
const valid = (c: unknown) => { const r = validateCatalog(c); assert.equal(r.ok, true, JSON.stringify(r.errors)); return r.catalog!; };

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
test("monetizationOf takes a series; only literal \"off\" is off", () => {
  const c = valid(f.cases[0].catalog);
  assert.equal(monetizationOf(c.series[0]), "off"); assert.equal(monetizationOf(c.series[1]), "demo");
  assert.equal(monetizationOf(c), "off");
  for (const m of ["OFF", "Off", " off", null, 0, "free"]) assert.equal(moneyOn(monetizationOf({ monetization: m } as any)), true);
});
test("seriesStateOf ignores prototype keys and gives other series nothing", () => {
  const st = { last: 2, progress: { 2: 5 }, entitlements: { weeklyUntil: 9e15, episodes: [1] } };
  assert.deepEqual(seriesStateOf(st, "x", 1), { last: null, progress: {}, entitlements: { weeklyUntil: 0, episodes: [] } });
  assert.equal(seriesStateOf(st, "a", 0).last, 2);
  assert.equal(seriesStateOf({ ...st, series: {} }, "toString", 1).last, null);
});
test("shelves: a dated episode already released is not coming soon", () => {
  const later = shelves(valid(f.cases[0].catalog), Date.UTC(2026, 11, 4)).find((s) => s.kind === "comingSoon")!;
  assert.deepEqual(later.items.map((x: any) => [x.seriesId, x.n]), [["a", 3]]);
});
test("existing selectors accept a v3 catalog and default to its first series", () => {
  const c = valid(f.cases[0].catalog);
  const st = { v: 1 as const, last: null, progress: {}, entitlements: { weeklyUntil: 0, episodes: [] }, settings: { muted: false, captions: true }, noticeShown: { storage: false }, likes: [], myList: false };
  assert.equal(seriesDetailView(c, st, 0).title, "Night Call");
  assert.equal(seriesDetailView(c, st, 0, "b").title, "Boss Bride");
  assert.deepEqual(seriesList(c).map((s) => s.id), ["a", "b", "c"]);
  const r = navReduce(initialNav(), { type: "open", n: 1 }, { catalog: c, entitlements: st.entitlements, now: 0 });
  assert.deepEqual(r.state.screen, { name: "watch", n: 1 });
});
