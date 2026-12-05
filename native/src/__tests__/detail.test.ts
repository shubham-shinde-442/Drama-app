import assert from "../testing/assert";
import { readFileSync } from "fs";
import { join } from "path";
import { validateCatalog } from "../core/catalog";
import { sanitizeDevice } from "../core/device";
import { nextActionFor } from "../core/episodes";
import type { CatalogV3 } from "../core/types";
import {
  RANGE_SIZE, UP_NEXT_SEC, UP_NEXT_MS, seriesDetail, episodeTiles, episodeRanges, episodeSheet, endCard, upNextPlan, feedItems,
} from "../core/detail";

const f = JSON.parse(readFileSync(join(__dirname, "../../../shared/contract/detail.cases.json"), "utf8"));
const FNS = ["seriesDetail", "episodeTiles", "episodeSheet", "endCard", "upNextPlan", "feedItems"];
const valid = (c: unknown): CatalogV3 => { const r = validateCatalog(c); assert.equal(r.ok, true, JSON.stringify(r.errors)); return r.catalog!; };
const cats: Record<string, CatalogV3> = Object.fromEntries(Object.entries(f.catalogs).map(([k, c]) => [k, valid(c)]));
const pick = (o: any, keys?: string[]) => (o && keys ? Object.fromEntries(keys.map((k) => [k, o[k]])) : o);
function run(k: any): unknown {
  const c = cats[k.catalog], s = sanitizeDevice(k.state, k.now);
  switch (k.fn) {
    case "seriesDetail": return seriesDetail(c, s, k.now, k.seriesId);
    case "episodeTiles": return episodeTiles(c, s, k.now, k.seriesId, k.playingN);
    case "episodeSheet": return episodeSheet(c, s, k.now, k.seriesId, k.currentN);
    case "endCard": return endCard(c, s, k.now, k.seriesId, k.n);
    case "upNextPlan": return upNextPlan(k.next, k.opts);
    case "feedItems": return feedItems(c, s, k.now);
  }
  throw new Error(`unknown fn ${k.fn}`);
}

test("constants: ranges of 25, up-next countdown 5 s", () => {
  assert.equal(RANGE_SIZE, 25);
  assert.equal(UP_NEXT_SEC, 5);
  assert.equal(UP_NEXT_MS, 5000);
});
test("shared contract: detail.cases.json has >= 40 cases, every fn known and covered", () => {
  assert.ok(f.cases.length >= 40);
  for (const k of f.cases as any[]) assert.ok(FNS.includes(k.fn), k.name);
  for (const fn of FNS) assert.ok(f.cases.some((k: any) => k.fn === fn), fn);
});
for (const fn of FNS) {
  test(`shared contract: ${fn}`, () => {
    for (const k of f.cases.filter((x: any) => x.fn === fn)) assert.deepEqual(pick(run(k), k.pick), k.expect, k.name);
  });
}
test("contract covers the WP list: 4 statuses + playing, 60-episode ranges, coming-soon-only, 8 up-next combos, feed end item", () => {
  const statuses = new Set((f.cases as any[]).filter((k) => k.fn === "episodeTiles").flatMap((k) => k.expect.map((t: any) => t.status)));
  assert.deepEqual([...statuses].sort(), ["available", "inprogress", "playing", "soon", "watched"]);
  assert.ok((f.cases as any[]).some((k) => k.fn === "episodeSheet" && k.currentN === 30 && k.expect.ranges.length === 3 && k.expect.selected === 1));
  assert.ok((f.cases as any[]).some((k) => k.fn === "seriesDetail" && k.expect && k.expect.comingSoonOnly === true));
  const combos = new Set((f.cases as any[]).filter((k) => k.fn === "upNextPlan" && k.next && k.next.type === "play").map((k) => JSON.stringify(k.opts)));
  assert.ok(combos.size >= 8);
  assert.ok((f.cases as any[]).some((k) => k.fn === "feedItems" && k.expect.some((x: any) => x.kind === "end")));
});
test("60-episode sheet: current 30 -> range 26-50 holds it; tiles are every episode", () => {
  const s = episodeSheet(cats.long60, sanitizeDevice(null, 0), 0, "long", 30)!;
  assert.deepEqual(s.ranges[s.selected!], { from: 26, to: 50 });
  assert.equal(s.tiles.length, 60);
  assert.equal(s.tiles.filter((t) => t.status === "soon").length, 8);
  assert.equal(s.tiles[29].status, "playing");
});
test("episodeRanges: only above 25, last range is short", () => {
  assert.deepEqual(episodeRanges(0), []);
  assert.deepEqual(episodeRanges(25), []);
  assert.deepEqual(episodeRanges(51), [{ from: 1, to: 25 }, { from: 26, to: 50 }, { from: 51, to: 51 }]);
  assert.deepEqual(episodeRanges(NaN), []);
});
test("tile count = catalog episode count; detail counts match the catalog", () => {
  for (const c of Object.values(cats)) for (const s of c.series) {
    assert.equal(episodeTiles(c, null, 0, s.id).length, s.episodes.length, s.id);
    const d = seriesDetail(c, null, 0, s.id)!;
    assert.equal(d.total, s.episodes.length);
    assert.equal(d.released, s.episodes.filter((e) => e.video).length);
    assert.equal(d.comingSoonOnly, d.released === 0);
    if (d.comingSoonOnly) assert.equal(d.cta, null);
  }
});
test("upNextPlan takes flow's nextActionFor result", () => {
  const c = cats.room12, s = sanitizeDevice(null, 0), ent = { weeklyUntil: 0, episodes: [] };
  const nx = (n: number) => nextActionFor({ catalog: c, currentN: n, entitlements: ent, now: 0 });
  assert.equal(upNextPlan(nx(2), s.settings), "countdown");
  assert.equal(upNextPlan(nx(3), s.settings), "none"); // EP4 is coming soon -> end card instead
  assert.equal(upNextPlan(nx(2), { ...s.settings, autoplayNext: false }), "manual");
  assert.equal(upNextPlan(nx(2), null), "countdown");
  assert.equal(upNextPlan({ type: "play", n: 0 }), "none");
});
test("robust: null catalog/state never throw", () => {
  assert.equal(seriesDetail(null, null, 0, "x"), null);
  assert.deepEqual(episodeTiles(undefined, undefined, 0, "x"), []);
  assert.equal(episodeSheet(null, null, 0, "x", 1), null);
  assert.equal(endCard(null, null, 0, "x", 1), null);
  assert.deepEqual(feedItems(null, null, 0), []);
  assert.equal(upNextPlan(undefined, undefined), "none");
  assert.equal(seriesDetail(cats.room12, null, 0, "room-12")!.cta!.kind, "watch");
});
test("pure: inputs are not mutated, same input gives the same output", () => {
  const c = cats.room12, s = sanitizeDevice({ v: 2, series: { "room-12": { last: 2, progress: { 2: 9 }, finished: [1], unlocked: [] } } }, 0);
  const before = JSON.stringify([c, s]);
  for (const call of [() => seriesDetail(c, s, 0, "room-12"), () => episodeSheet(c, s, 0, "room-12", 2), () => endCard(c, s, 0, "room-12", 3), () => feedItems(c, s, 0)]) assert.deepEqual(call(), call());
  assert.equal(JSON.stringify([c, s]), before);
});
