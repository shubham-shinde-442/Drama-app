import assert from "../testing/assert";
import { filterSeries, genresOf, genresOfSeries, seriesList, shelvesFor, showGenreChips, showSearch, showShelves } from "../core/browse";
import { seriesDetailView } from "../core/seriesDetail";
import { defaultState } from "../core/state";
import { sampleCatalog } from "../testing/helpers";
import { t } from "../data/copy";
import shipped from "../data/catalog.json";

const mk = (series: any): any => ({ ...(sampleCatalog() as any), schema: 2, series: { ...(sampleCatalog() as any).series, ...series } });
const one = mk({ genres: ["Thriller"], shelves: [] });

test("filterSeries: empty/blank query = all; case-insensitive; trims", () => {
  assert.equal(filterSeries(one, "").length, 1);
  assert.equal(filterSeries(one, "   ").length, 1);
  assert.equal(filterSeries(one, "  room 12 ").length, 1);
  assert.equal(filterSeries(one, "THRILLER").length, 1);
});
test("filterSeries: matches title, tagline, genres", () => {
  const c = mk({ title: "ROOM 12", tagline: "One call changes everything", genres: ["Thriller", "Mystery"] });
  assert.equal(filterSeries(c, "call changes").length, 1);
  assert.equal(filterSeries(c, "myst").length, 1);
  assert.equal(filterSeries(c, "room").length, 1);
});
test("filterSeries: no match -> empty list (empty state); genre filter", () => {
  assert.deepEqual(filterSeries(one, "zzz"), []);
  assert.deepEqual(filterSeries(one, "", "Romance"), []);
  assert.equal(filterSeries(one, "", " thriller ").length, 1);
  assert.deepEqual(filterSeries(one, "zzz", "Thriller"), []);
  assert.deepEqual(filterSeries(null, "x"), []);
});
test("genres: v1 genre fallback, dedupe, chips only with more than one distinct genre", () => {
  assert.deepEqual(genresOfSeries({ genre: "Thriller" } as any), ["Thriller"]);
  assert.deepEqual(genresOfSeries({ genres: ["A", "a", " ", "B"] } as any), ["A", "B"]);
  assert.equal(showGenreChips(one), false);
  assert.equal(showGenreChips(mk({ genres: ["Thriller", "Mystery"] })), true);
  assert.deepEqual(genresOf(null), []);
});
test("search is hidden while there is a single series", () => {
  assert.equal(seriesList(one).length, 1);
  assert.equal(showSearch(one), false);
  assert.equal(showSearch(null), false);
});
test("shelvesFor: default single shelf; named shelves in order; blanks and duplicates ignored", () => {
  assert.deepEqual(shelvesFor(one).map((s) => [s.key, s.name, s.series.length]), [["all", null, 1]]);
  assert.equal(showShelves(one), false);
  const c = mk({ shelves: ["Trending", " ", "New", "trending"] });
  assert.deepEqual(shelvesFor(c).map((s) => s.name), ["Trending", "New"]);
  assert.ok(shelvesFor(c).every((s) => s.series.length === 1));
  assert.equal(showShelves(c), true);
  assert.deepEqual(shelvesFor(null), []);
});
test("shipped catalog: one default shelf, no chips, no search (nothing extra renders)", () => {
  assert.equal(showShelves(shipped as any), false);
  assert.equal(showGenreChips(shipped as any), false);
  assert.equal(showSearch(shipped as any), false);
});
test("seriesDetailView: free mode has no lock/free tags; cta from targetFor", () => {
  const off = mk({ monetization: "off" });
  const v = seriesDetailView(off, defaultState(), 0);
  assert.equal(v.title, "ROOM 12");
  assert.deepEqual(v.cta, { n: 1, kind: "watch" });
  assert.ok(v.rows.every((r) => r.icon !== "lock" && r.tagKind !== "locked" && r.tagKind !== "free"));
  assert.equal(v.rows.find((r) => r.n === 4)!.tagKind, "soon");
  assert.equal(v.rows.find((r) => r.n === 1)!.icon, undefined);
});
test("seriesDetailView: demo mode keeps free/locked decoration", () => {
  const v = seriesDetailView(mk({ monetization: "demo" }), defaultState(), 0);
  assert.equal(v.rows.find((r) => r.n === 1)!.tagKind, "free");
  assert.equal(v.rows.find((r) => r.n === 3)!.icon, "lock");
});
test("copy: new keys exist", () => {
  for (const k of ["series_back_aria", "browse_empty_title", "browse_search_label", "series_details_button"]) assert.notEqual(t(k), k);
});
