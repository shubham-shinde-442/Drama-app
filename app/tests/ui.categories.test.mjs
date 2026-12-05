// W2-12 W-CATS: Home > Ranking, Home > Categories, B-genre and the owner-shelf list (spec 2.6-2.8, Q4).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installDom, accName, roleOf } from "./dom-stub.mjs";
import * as kit from "../ui/kit.js";
import * as cats from "../ui/categories.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const copy = JSON.parse(read("../data/copy.json"));
const board = JSON.parse(read("../../shared/contract/copy.board.cases.json")).cases;
const t = (k, vars) => { let s = copy[k] ?? `MISSING:${k}`; for (const [a, b] of Object.entries(vars || {})) s = s.split(`{${a}}`).join(String(b)); return s; };
const NOW = Date.parse("2026-12-05T12:00:00Z");
const DAY = 24 * 3600 * 1000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

const room12 = { id: "room-12", title: "ROOM 12", tagline: "Eight years ago she made one call.", genres: ["Thriller"], poster: "media/ep1.jpg", releaseDate: "2026-11-01",
  episodes: [1, 2, 3].map((n) => ({ n, title: ["Too Late", "Say Your Side", "The Key"][n - 1], video: `media/ep${n}.mp4` }))
    .concat([4, 5, 6].map((n) => ({ n, title: "Coming soon" }))) };
const catalog = (extra = {}) => ({ schema: 3, app: { name: "DramaClips" }, series: [room12], shelves: [], featured: [], ranking: [], ...extra });
const two = (extra = {}) => catalog({ series: [room12, { id: "abc", title: "Zed", genres: ["thriller", "Romance"], releaseDate: "2026-12-01",
  episodes: [{ n: 1, title: "One", video: "media/x.mp4", releaseDate: iso(NOW - 2 * DAY) }] }], ...extra });

let doc, root, calls;
function mk(cat) {
  calls = { go: [], back: 0 };
  return { t, tm: t, catalog: cat, now: () => NOW, go: (r) => calls.go.push(r), back: () => calls.back++, toast() {}, openSheet() {}, layout: () => "phone", store: { get: () => ({}) } };
}
test.beforeEach(() => { doc = installDom(); kit.useCopy(t); root = doc.createElement("section"); doc.body.append(root); });
const all = (sel) => root.querySelectorAll(sel);
const allText = () => root.textContent;
function noStrayText() {
  assert.doesNotMatch(allText(), /MISSING:|\[[A-Z]/);
}

test("source: no innerHTML, no style= attribute, no hex colours in css", () => {
  const src = read("../ui/categories.js"), css = read("../ui/categories.css");
  assert.doesNotMatch(src, /\.(innerHTML|outerHTML)\b|insertAdjacentHTML|setAttribute\(\s*["']style["']/);
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b/);
});
test("every copy key the module uses exists and matches the board text", () => {
  const src = read("../ui/categories.js");
  const keys = [...src.matchAll(/t\("([a-z0-9_]+)"/g)].map((m) => m[1]).concat(["cat_sort_newest", "cat_sort_az", "genre_back_aria", "series_back_aria"]);
  for (const k of keys) assert.equal(typeof copy[k], "string", k);
  for (const c of board.filter((c) => ["Ranking", "Categories", "B-genre"].includes(c.board))) assert.equal(copy[c.key], c.text, c.key);
});

test("Ranking: rows only from ranking[], owner order, rank names; no period control; episode rows open the player in n order", () => {
  const cat = two({ ranking: ["abc", "room-12"] });
  cats.render(root, mk(cat), { name: "ranking" });
  assert.equal(root.querySelector("h2").textContent, "Top chart");
  assert.equal(all("[role=\"group\"]").length, 0, "period control hidden (Q4)");
  for (const k of ["Daily", "Weekly", "Monthly"]) assert.ok(!allText().includes(k));
  const rows = all(".cat-rank-row");
  assert.deepEqual(rows.map((a) => accName(a)), ["Rank 1 Zed", "Rank 2 ROOM 12"]);
  assert.equal(rows[0].getAttribute("href"), "#/series/abc");
  assert.equal(rows[0].querySelectorAll(".kit-ai").length, 1);
  assert.doesNotMatch(allText(), /views|score/i);
  assert.equal(root.querySelector("h3").textContent, "Zed episodes, in order");
  const eps = all(".cat-ep-row");
  assert.deepEqual(eps.map((a) => [a.textContent, a.getAttribute("href")]), [["Episode 1 · One", "#/watch/abc/1"]]);
  noStrayText();
});
test("Ranking: one series shows its released episodes 1..3, never coming-soon ones", () => {
  cats.render(root, mk(catalog({ ranking: ["room-12"] })), { name: "ranking" });
  assert.deepEqual(all(".cat-ep-row").map((a) => a.textContent), ["Episode 1 · Too Late", "Episode 2 · Say Your Side", "Episode 3 · The Key"]);
  assert.equal(all(".cat-ep-row")[2].getAttribute("href"), "#/watch/room-12/3");
});
test("Ranking: empty ranking[] renders the heading only, no rows", () => {
  cats.render(root, mk(catalog()), { name: "ranking" });
  assert.equal(all(".cat-rank-row").length, 0); assert.equal(all(".cat-ep-row").length, 0);
});

test("Categories: chips group, All + catalog genres, pressed state, count, grid meta, tiles", () => {
  cats.render(root, mk(two()), { name: "categories" });
  const groups = all("[role=\"group\"]");
  assert.deepEqual(groups.map((g) => accName(g)), ["Genre", "Sort"]);
  const chips = groups[0].querySelectorAll("button");
  assert.deepEqual(chips.map((b) => accName(b)), ["All", "Thriller", "Romance"]);
  assert.deepEqual(chips.map((b) => b.getAttribute("aria-pressed")), ["true", "false", "false"]);
  for (const b of chips) assert.equal(b.querySelectorAll("svg").length, 1, "check icon present (shown when pressed)");
  assert.equal(root.querySelector(".cat-count").textContent, "2 series");
  assert.equal(root.querySelector(".cat-count").getAttribute("aria-live"), "polite");
  const cards = all(".kit-card");
  assert.deepEqual(cards.map((a) => accName(a)), ["Zed", "ROOM 12"], "newest first");
  for (const c of cards) assert.equal(c.querySelectorAll(".kit-ai").length, 1);
  assert.deepEqual(all(".cat-grid__item").map((li) => li.querySelector(".cat-row__meta").textContent), ["thriller · 1 eps", "Thriller · 6 eps"]);
  const tiles = all(".cat-tile");
  assert.deepEqual(tiles.map((a) => [a.querySelector(".cat-tile__name").textContent, a.querySelector(".cat-row__meta").textContent, a.getAttribute("href")]),
    [["Thriller", "2 series", "#/genre/thriller"], ["Romance", "1 series", "#/genre/romance"]]);
  assert.equal(root.querySelector("h2").textContent, "Browse by genre");
  noStrayText();
});
test("Categories: a chip filters the grid in place and updates the count; sort A-Z reorders", () => {
  cats.render(root, mk(two()), { name: "categories" });
  const chips = all("[role=\"group\"]")[0].querySelectorAll("button");
  const grid = root.querySelector(".cat-grid");
  chips[2].click();
  assert.equal(root.querySelector(".cat-grid"), grid, "same grid node (in place)");
  assert.deepEqual(chips.map((b) => b.getAttribute("aria-pressed")), ["false", "false", "true"]);
  assert.equal(root.querySelector(".cat-count").textContent, "1 series");
  assert.deepEqual(all(".kit-card").map((a) => accName(a)), ["Zed"]);
  chips[0].click();
  const sorts = all("[role=\"group\"]")[1].querySelectorAll("button");
  assert.deepEqual(sorts.map((b) => [accName(b), b.getAttribute("aria-pressed")]), [["Newest", "true"], ["A–Z", "false"]]);
  sorts[1].click();
  assert.deepEqual(sorts.map((b) => b.getAttribute("aria-pressed")), ["false", "true"]);
  assert.deepEqual(all(".kit-card").map((a) => accName(a)), ["ROOM 12", "Zed"]);
  sorts[0].click(); // leave module state at the default for later tests
});

test("B-genre: back, h1 canonical genre, sort cycles with its name, rows, no New episode tag without a dated release", () => {
  cats.render(root, mk(catalog()), { name: "genre", genre: "thriller" });
  const back = root.querySelector(".cat-back");
  assert.equal(roleOf(back), "button"); assert.equal(accName(back), "Back to categories");
  back.click(); assert.equal(calls.back, 1);
  assert.equal(root.querySelector("h1").textContent, "Thriller");
  const sort = root.querySelector(".cat-sortbtn");
  assert.equal(accName(sort), "Sort: Newest. Change sort"); assert.equal(sort.textContent, "Newest");
  const rows = all(".cat-genre-row");
  assert.equal(rows.length, 1);
  assert.equal(accName(rows[0]), "ROOM 12"); assert.equal(rows[0].getAttribute("href"), "#/series/room-12");
  assert.ok(rows[0].textContent.includes("6 episodes"));
  assert.equal(rows[0].querySelectorAll(".kit-ai").length, 1);
  assert.ok(!allText().includes("New episode"), "today: absent");
  const foot = root.querySelector(".cat-genre__foot").querySelector("a");
  assert.equal(foot.textContent, "Browse all categories"); assert.equal(foot.getAttribute("href"), "#/categories");
  sort.click();
  assert.equal(accName(root.querySelector(".cat-sortbtn")), "Sort: A–Z. Change sort");
  root.querySelector(".cat-sortbtn").click();
  noStrayText();
});
test("B-genre: New episode tag when a release is within 30 days; sort A-Z", () => {
  cats.render(root, mk(two()), { name: "genre", genre: "thriller" });
  const rows = all(".cat-genre-row");
  assert.deepEqual(rows.map((a) => accName(a)), ["Zed New episode", "ROOM 12"]);
  root.querySelector(".cat-sortbtn").click();
  assert.deepEqual(all(".cat-genre-row").map((a) => accName(a).split(" ")[0]), ["ROOM", "Zed"]);
  root.querySelector(".cat-sortbtn").click();
});
test("B-genre: unknown genre goes to Categories", () => {
  cats.render(root, mk(catalog()), { name: "genre", genre: "western" });
  assert.deepEqual(calls.go, [{ name: "categories" }]);
});
test("shelf list: owner title, owner order, back to Home; unknown shelf goes home", () => {
  const cat = two({ shelves: [{ id: "picks", title: "Owner picks", seriesIds: ["room-12", "abc"] }] });
  cats.render(root, mk(cat), { name: "shelf", id: "picks" });
  assert.equal(root.querySelector("h1").textContent, "Owner picks");
  assert.equal(accName(root.querySelector(".cat-back")), "Back to Home");
  assert.equal(root.querySelector(".cat-sortbtn"), null);
  assert.deepEqual(all(".cat-genre-row").map((a) => accName(a)), ["ROOM 12", "Zed New episode"]);
  cats.render(root, mk(cat), { name: "shelf", id: "nope" });
  assert.deepEqual(calls.go, [{ name: "home" }]);
});
