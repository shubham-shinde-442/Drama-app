// W2-32 N-CATS: pure helpers of Home > Ranking, Home > Categories and B-genre (spec 2.6-2.8). No renderer.
// The screens import AppContext -> services/persist (AsyncStorage) and reminders (expo-notifications); nothing here touches them.
jest.mock("@react-native-async-storage/async-storage", () => ({ __esModule: true, default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} } }));
jest.mock("expo-notifications", () => ({}));
import * as assert from "node:assert/strict";
import shipped from "../data/catalog.json";
import { validateCatalog } from "../core/catalog";
import { categoriesView } from "../core/home";
import { initialNav, navReduce2, type NavState } from "../core/navStack";
import type { CatalogV3 } from "../core/types";
import { t } from "../data/copy";
import { artOf, cornerTagOf, countText, genreChips, genreTiles, gridMeta, sortChips, sortLabel, tabBarSpace } from "../screens/home/Categories";
import { episodeLabel, rankRowLabel, rankingModel } from "../screens/home/Ranking";
import { browseAllEvents, genreModel, nextSort, sortButtonLabel } from "../screens/home/Genre";

const NOW = Date.UTC(2026, 11, 5);
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
function valid(raw: unknown): CatalogV3 {
  const r = validateCatalog(raw);
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  return r.catalog as CatalogV3;
}
/** Shipped catalog (ROOM 12, Thriller, 3 released + 3 coming soon) plus two series, a ranking and an owner shelf. */
function multi(): CatalogV3 {
  const c = clone(shipped) as any;
  const base = c.series[0];
  const ep = (n: number, extra: object = {}) => ({ n, title: `T${n}`, video: "media/ep1.mp4", captions: "media/ep1.vtt", ...extra });
  c.series.push(
    { ...clone(base), id: "alpha", title: "alpha line", genres: ["thriller ", "Romance"], badges: ["hot"], releaseDate: "2026-11-01", tagline: "A",
      episodes: [ep(1), ep(2, { releaseDate: "2026-11-20" })] },
    { ...clone(base), id: "zed", title: "Zed", genres: ["Romance"], badges: ["new", "exclusive"], releaseDate: "2026-10-01", tagline: undefined, episodes: [ep(1), { n: 2, title: "Soon" }] },
  );
  c.ranking = ["zed", "room-12"];
  c.shelves = [{ id: "picks", title: "Owner picks", seriesIds: ["zed", "alpha"] }];
  return valid(c);
}

describe("Categories helpers (spec 2.7)", () => {
  test("chips: All + catalog genres, exactly one selected; unknown genre selects All", () => {
    const cat = multi();
    const all = genreChips(categoriesView(cat));
    assert.deepEqual(all.map((c) => [c.id, c.label, c.selected]), [[null, t("cat_all"), true], ["Thriller", "Thriller", false], ["Romance", "Romance", false]]);
    const rom = genreChips(categoriesView(cat, { genre: "romance" }));
    assert.deepEqual(rom.filter((c) => c.selected).map((c) => c.id), ["Romance"]);
    assert.deepEqual(genreChips(categoriesView(cat, { genre: "Nope" })).filter((c) => c.selected).map((c) => c.id), [null]);
    assert.equal(t("cat_all"), "All");
  });
  test("a chip filters in place and the count follows (\"N series\")", () => {
    const cat = multi();
    assert.equal(countText(categoriesView(cat).count), "3 series");
    const v = categoriesView(cat, { genre: "Romance" });
    assert.deepEqual(v.items.map((i) => i.seriesId), ["alpha", "zed"]);
    assert.equal(countText(v.count), "2 series");
    assert.equal(countText(categoriesView(valid(shipped)).count), "1 series");
  });
  test("sort chips Newest / A–Z, one selected; A–Z and newest orders", () => {
    assert.deepEqual(sortChips("az").map((c) => [c.label, c.selected]), [["Newest", false], ["A–Z", true]]);
    const cat = multi();
    assert.deepEqual(categoriesView(cat, { sort: "az" }).items.map((i) => i.title), ["alpha line", "ROOM 12", "Zed"]);
    assert.deepEqual(categoriesView(cat, { sort: "newest" }).items.map((i) => i.seriesId), ["alpha", "zed", "room-12"]);
  });
  test("grid meta matches the board (\"Thriller · 6 eps\"); no genre -> \"N episodes\"", () => {
    const v = categoriesView(valid(shipped));
    assert.equal(gridMeta(v.items[0].genre, v.items[0].episodeCount), "Thriller · 6 eps");
    assert.equal(gridMeta(null, 2), "2 episodes");
  });
  test("Browse by genre tiles: genre + \"N series\", name says both, art from a series poster", () => {
    const cat = multi();
    const tiles = genreTiles(cat, categoriesView(cat));
    assert.deepEqual(tiles.map((x) => [x.genre, x.count, x.label]), [["Thriller", "2 series", "Thriller, 2 series"], ["Romance", "2 series", "Romance, 2 series"]]);
    assert.equal(tiles[0].art, "media/ep1.jpg");
    assert.deepEqual(genreTiles(null, categoriesView(null)), []);
  });
  test("corner tag only from owner badges (Hot before New, exclusive none); art resolves bundled or http only", () => {
    assert.equal(cornerTagOf(["new", "hot"]), "hot");
    assert.equal(cornerTagOf(["new", "exclusive"]), "new");
    assert.equal(cornerTagOf(["exclusive"]), null);
    assert.equal(cornerTagOf(undefined), null);
    assert.equal(artOf(null), null);
    assert.equal(artOf("https://x.test/p.jpg"), "https://x.test/p.jpg");
    assert.equal(artOf("javascript:alert(1)"), null);
    assert.notEqual(artOf("media/ep1.jpg"), null);
  });
  test("content clears the tab bar", () => {
    assert.equal(tabBarSpace(34), 49 + 34 + 24);
    assert.equal(tabBarSpace(-5), 49 + 24);
  });
});

describe("Ranking helpers (spec 2.6)", () => {
  test("rows only from ranking[] in owner order, ranks 1..n, no scores", () => {
    const m = rankingModel(multi());
    assert.deepEqual(m.rows.map((r) => [r.rank, r.seriesId]), [[1, "zed"], [2, "room-12"]]);
    assert.equal(m.rows[1].label, "Rank 2, ROOM 12, Thriller");
    for (const r of m.rows) assert.deepEqual(Object.keys(r).sort(), ["badges", "genre", "label", "poster", "rank", "seriesId", "tagline", "title"]);
  });
  test("episode list = released episodes of the #1 series, episode-number order, rows open the Player", () => {
    const c = clone(shipped) as any; c.ranking = ["room-12"];
    const m = rankingModel(valid(c));
    assert.equal(m.episodes!.heading, "ROOM 12 episodes, in order");
    assert.deepEqual(m.episodes!.rows.map((e) => e.label), ["Episode 1 · Too Late", "Episode 2 · Say Your Side", "Episode 3 · The Key"]);
    const nav = navReduce2(initialNav(), { type: "open", seriesId: "room-12", n: m.episodes!.rows[2].n }, { catalog: valid(c), now: NOW });
    assert.deepEqual(nav.state.stacks.home.at(-1), { name: "watch", seriesId: "room-12", n: 3 });
    assert.deepEqual(rankingModel(multi()).episodes!.rows.map((e) => e.label), ["Episode 1 · T1"]); // zed: ep 2 unreleased
  });
  test("no ranking -> no rows and no episode list (sub-tab hidden by homeTabs)", () => {
    assert.deepEqual(rankingModel(valid(shipped)), { rows: [], episodes: null });
    assert.deepEqual(rankingModel(null), { rows: [], episodes: null });
    assert.equal(rankRowLabel({ rank: 1, seriesId: "x", title: "X", poster: null, badges: [], genre: null, tagline: null }), "Rank 1, X");
    assert.equal(episodeLabel(4, "  "), "Episode 4");
  });
});

describe("B-genre helpers (spec 2.8)", () => {
  test("genre: canonical h1, real series of that genre only, \"6 episodes\", sortable, Back to categories", () => {
    const m = genreModel(valid(shipped), { name: "genre", genre: "thriller" }, NOW);
    assert.equal(m.title, "Thriller");
    assert.deepEqual(m.rows.map((r) => [r.title, r.meta, r.newEpisode]), [["ROOM 12", "6 episodes", false]]);
    assert.equal(m.rows[0].label, "ROOM 12, 6 episodes, Eight years ago she made one call. Tonight she hears who answered.");
    assert.equal(m.sortable, true);
    assert.equal(m.backLabel, "Back to categories");
  });
  test("\"New episode\" only for a release within 30 days (today: absent on the shipped catalog)", () => {
    const m = genreModel(multi(), { name: "genre", genre: "Romance" }, NOW, "az");
    assert.deepEqual(m.rows.map((r) => [r.seriesId, r.newEpisode]), [["alpha", true], ["zed", false]]);
    assert.ok(m.rows[0].label.includes("New episode"));
    assert.equal(genreModel(multi(), { name: "genre", genre: "Romance" }, NOW + 31 * 864e5).rows.some((r) => r.newEpisode), false);
  });
  test("sort cycles Newest -> A–Z -> Newest; button name says the current sort", () => {
    assert.equal(nextSort("newest"), "az");
    assert.equal(nextSort("az"), "newest");
    assert.equal(sortButtonLabel("newest"), "Sort: Newest. Change sort");
    assert.equal(sortLabel("az"), "A–Z");
    assert.deepEqual(genreModel(multi(), { name: "genre", genre: "Thriller" }, NOW, "az").rows.map((r) => r.title), ["alpha line", "ROOM 12"]);
  });
  test("unknown genre or shelf -> no h1, no rows", () => {
    assert.deepEqual([genreModel(multi(), { name: "genre", genre: "Horror" }, NOW).title, genreModel(multi(), { name: "genre", genre: "Horror" }, NOW).rows], [null, []]);
    assert.equal(genreModel(multi(), { name: "genre", genre: "Horror" }, NOW).sortable, false);
    assert.deepEqual(genreModel(multi(), { name: "shelf", id: "nope" }, NOW), { title: null, rows: [], sortable: false, sort: "newest", backLabel: "Back to Home" });
  });
  test("owner shelf (\"See all\"): shelf title, owner order kept, no sort, Back to Home", () => {
    const m = genreModel(multi(), { name: "shelf", id: "picks" }, NOW, "az");
    assert.equal(m.title, "Owner picks");
    assert.deepEqual(m.rows.map((r) => [r.seriesId, r.episodeCount, r.newEpisode]), [["zed", 2, false], ["alpha", 2, true]]);
    assert.equal(m.sortable, false);
    assert.equal(m.backLabel, "Back to Home");
  });
  test("Browse all categories lands on the Home tab root with the Categories sub-tab", () => {
    const cat = multi();
    const run = (s: NavState) => browseAllEvents(s).reduce((acc, e) => navReduce2(acc, e, { catalog: cat, now: NOW }).state, s);
    let s = initialNav();
    s = navReduce2(s, { type: "push", screen: { name: "search" } }, { catalog: cat, now: NOW }).state;
    s = navReduce2(s, { type: "push", screen: { name: "genre", genre: "Romance" } }, { catalog: cat, now: NOW }).state;
    const a = run(s);
    assert.deepEqual([a.tab, a.homeSub, a.stacks.home], ["home", "categories", [{ name: "root" }]]);
    const other = navReduce2(s, { type: "tab", tab: "me" }, { catalog: cat, now: NOW }).state;
    const b = run(other);
    assert.deepEqual([b.tab, b.homeSub, b.stacks.home], ["home", "categories", [{ name: "root" }]]);
  });
});
