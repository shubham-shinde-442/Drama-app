import { readFileSync } from "fs";
jest.mock("@react-native-async-storage/async-storage", () => ({ __esModule: true, default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} } }));
jest.mock("expo-notifications", () => ({}));
import { join } from "path";
import assert from "../testing/assert";
import { validateCatalog } from "../core/catalog";
import { searchAll } from "../core/search";
import { addRecentSearch, clearRecentSearches, removeRecentSearch } from "../core/deviceActions";
import { sanitizeDevice } from "../core/device";
import type { CatalogV3 } from "../core/types";
import { t } from "../data/copy";
import {
  STATUS_DEBOUNCE_MS, cardTag, cleanQuery, episodeLabelParts, episodeMeta, episodeName, genreChips, highlightParts, recentTarget, searchView, statusText,
} from "../screens/Search";

const shipped = JSON.parse(readFileSync(join(__dirname, "../data/catalog.json"), "utf8"));
const cat = (): CatalogV3 => { const r = validateCatalog(shipped); assert.equal(r.ok, true); return r.catalog!; };
const SRC = readFileSync(join(__dirname, "../screens/Search.tsx"), "utf8");

describe("states (spec 2.9)", () => {
  test("empty field -> empty, blank spaces too", () => {
    assert.equal(searchView(searchAll(cat(), "")), "empty");
    assert.equal(searchView(searchAll(cat(), "   ")), "empty");
    assert.equal(statusText(searchAll(cat(), "  "), "  "), "");
  });
  test('acceptance: "key" returns Episode 3 "The Key" with the match highlighted', () => {
    const r = searchAll(cat(), "key");
    assert.equal(searchView(r), "results");
    const ep = r.episodes.find((e) => e.n === 3)!;
    assert.equal(ep.title, "The Key");
    const parts = episodeLabelParts(ep);
    assert.equal(parts.map((p) => p.text).join(""), t("ep_label_title", { n: 3, title: "The Key" }));
    assert.deepEqual(parts.filter((p) => p.hit).map((p) => p.text), ["Key"]);
    assert.equal(statusText(r, "key"), r.total === 1 ? "1 result for “key”" : `${r.total} results for “key”`);
  });
  test('acceptance: "romance" shows no results', () => {
    const r = searchAll(cat(), "romance");
    assert.equal(searchView(r), "none");
    assert.equal(statusText(r, " romance "), "No results for “romance”");
  });
  test("status keeps the typed spelling, trimmed and collapsed", () => {
    assert.ok(statusText(searchAll(cat(), "THE   key"), "  THE   key ").includes("“THE key”"));
  });
  test("count status is debounced 500 ms", () => { assert.equal(STATUS_DEBOUNCE_MS, 500); });
});

describe("highlight", () => {
  test("splits at the range", () => {
    assert.deepEqual(highlightParts("The Key", [4, 7]), [{ text: "The ", hit: false }, { text: "Key", hit: true }]);
    assert.deepEqual(highlightParts("Key", [0, 3]), [{ text: "Key", hit: true }]);
    assert.deepEqual(highlightParts("A key b", [2, 5]), [{ text: "A ", hit: false }, { text: "key", hit: true }, { text: " b", hit: false }]);
  });
  test("bad ranges -> one plain part, never a crash", () => {
    for (const m of [null, undefined, [5, 2], [-1, 2], [0, 99], [1.5, 2]] as any[]) assert.deepEqual(highlightParts("abc", m), [{ text: "abc", hit: false }]);
    assert.deepEqual(highlightParts("", [0, 0]), []);
  });
  test("highlight is bold + underline, not colour alone", () => {
    expect(SRC).toMatch(/HIT_STYLE = \{ fontFamily: font\.bodyBold, textDecorationLine: "underline"/);
  });
});

describe("rows and names", () => {
  const hit = { seriesId: "room-12", n: 3, title: "The Key", seriesTitle: "ROOM 12", genre: "Thriller", poster: null, match: [4, 7] as [number, number], isNew: true };
  test("episode meta never shows a raw copy key", () => {
    const m = episodeMeta(hit);
    assert.ok(m.startsWith("ROOM 12"));
    assert.ok(!/search_ep_meta|\{|\[/.test(m));
    assert.equal(episodeMeta({ seriesTitle: "X", genre: null }), "X");
  });
  test("episode accessible name says title, meta and New", () => {
    const n = episodeName(hit);
    assert.ok(n.startsWith(t("ep_label_title", { n: 3, title: "The Key" })));
    assert.ok(n.endsWith(t("tag_new")));
    assert.ok(!episodeName({ ...hit, isNew: false }).endsWith(t("tag_new")));
  });
  test("series card tag: hot first, then new, else none", () => {
    assert.equal(cardTag(["new", "hot"]), "hot");
    assert.equal(cardTag(["new"]), "new");
    assert.equal(cardTag(["exclusive"]), null);
    assert.equal(cardTag(undefined), null);
  });
  test("genre chips come from the catalog", () => {
    const g = genreChips(cat());
    assert.ok(g.length >= 1);
    assert.ok(g.some((x) => x.toLowerCase() === "thriller"));
  });
});

describe("recent searches", () => {
  test("a recent genre name opens B-genre in its catalog spelling; other queries re-run", () => {
    const g = genreChips(cat());
    assert.deepEqual(recentTarget(" THRILLER ", g), { kind: "genre", genre: g.find((x) => x.toLowerCase() === "thriller") });
    assert.deepEqual(recentTarget("key", g), { kind: "query", q: "key" });
  });
  test("cleanQuery trims, collapses and caps (case kept)", () => {
    assert.equal(cleanQuery("  The   Key "), "The Key");
    assert.equal(cleanQuery("x".repeat(150)).length, 100);
    assert.equal(cleanQuery(5 as any), "");
  });
  test("save on submit/open, max 10, newest first, remove and Clear (state actions the screen calls)", () => {
    let s = sanitizeDevice(null, 0);
    for (let i = 0; i < 12; i++) s = addRecentSearch(s, cleanQuery(`q${i}`));
    assert.equal(s.recentSearches.length, 10);
    assert.equal(s.recentSearches[0], "q11");
    s = removeRecentSearch(s, "Q11");
    assert.equal(s.recentSearches[0], "q10");
    s = clearRecentSearches(s);
    assert.deepEqual(s.recentSearches, []);
  });
  test("survives restart: recent searches go through the stored state", () => {
    const s = addRecentSearch(sanitizeDevice(null, 0), "key");
    assert.deepEqual(sanitizeDevice(JSON.parse(JSON.stringify(s)), 0).recentSearches, ["key"]);
  });
  test("the screen saves only on submit or open, never on keystroke", () => {
    expect(SRC).toMatch(/onChangeText=\{setQuery\}/);
    expect(SRC).toMatch(/onSubmitEditing=\{save\}/);
    assert.ok(!/onChangeText=\{[^}]*addRecentSearch/.test(SRC));
  });
});

describe("source rules", () => {
  test("strings via copy keys only (no capitalised literals in JSX text or labels)", () => {
    assert.ok(!/accessibilityLabel="[^"]*"/.test(SRC));
    assert.ok(!/placeholder="[^"]*"/.test(SRC));
    assert.ok(!/>[A-Z][a-z][^<{]*</.test(SRC));
  });
  test("focus starts in the field", () => { expect(SRC).toMatch(/autoFocus/); });
});
