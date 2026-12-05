// W2-13 W-SEARCH (spec 2.9; boards Search, B-searchrecent, B-searchnone): 3 states, "key" highlight bold + underline,
// count status debounced 500 ms, recent saved on submit/open only (max 10, Clear, survives restart), Cancel returns focus.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installDom, accName, roleOf, fire } from "./dom-stub.mjs";
import { MemStorage } from "./helpers.mjs";
import * as kit from "../ui/kit.js";
import * as search from "../ui/search.js";
import { validateCatalog } from "../core/catalog.js";
import { createStore } from "../core/store.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const copy = JSON.parse(read("../data/copy.json"));
const board = JSON.parse(read("../../shared/contract/copy.board.cases.json"));
const t = (k, vars) => { let s = copy[k] ?? k; for (const [a, b] of Object.entries(vars || {})) s = s.split(`{${a}}`).join(String(b)); return s; };
const catalog = validateCatalog(JSON.parse(read("../data/catalog.json"))).catalog;
const NOW = Date.parse("2026-12-05T12:00:00Z");

function setup({ mem = new MemStorage(), cat = catalog } = {}) {
  const doc = installDom(); kit.useCopy(t);
  const hdr = doc.createElement("header"); hdr.id = "hdr";
  const hdrSearch = doc.createElement("a"); hdrSearch.className = "sh-search"; hdrSearch.setAttribute("href", "#/search"); hdr.append(hdrSearch);
  const root = doc.createElement("section"); root.id = "scr-search";
  doc.body.append(hdr, root);
  const store = createStore({ getStorage: () => mem, now: () => NOW });
  const calls = { go: [], back: 0 };
  const ctx = { t, tm: t, store, catalog: cat, now: () => NOW, go: (r) => calls.go.push(r), back: () => { calls.back++; }, toast() {}, openSheet() {}, layout: () => "phone" };
  search.render(root, ctx, { name: "search" });
  const input = root.querySelector("input");
  const type = (v) => { input.value = v; fire(input, "input"); };
  return { doc, root, store, ctx, calls, input, type, mem, hdrSearch };
}
const texts = (els) => els.map((e) => e.textContent.trim());
const noBrackets = (root) => assert.ok(!/\[[A-Z]/.test(root.textContent), "no bracket text");

test.afterEach(() => { search.leave(); });

test("field: labelled search input, placeholder, focus starts in the field; Cancel is a 44 pt text button", () => {
  const { doc, root, input } = setup();
  assert.equal(accName(input), copy.search_label);
  assert.equal(input.getAttribute("placeholder"), copy.search_placeholder);
  assert.equal(input.getAttribute("type"), "search");
  assert.equal(doc.activeElement, input);
  assert.equal(root.querySelector("form").getAttribute("role"), "search");
  const cancel = root.querySelector(".srch-cancel");
  assert.equal(roleOf(cancel), "button"); assert.equal(accName(cancel), copy.search_cancel);
  const clear = root.querySelector(".srch-field__clear");
  assert.equal(accName(clear), copy.search_clear_aria); assert.equal(clear.hidden, true, "Clear search only when non-empty");
  for (const k of ["search_label", "search_placeholder", "search_clear_aria", "search_cancel", "search_recent", "search_recent_clear",
    "search_recent_remove_aria", "search_browse_genres", "search_count_one", "search_count_many", "search_episodes", "search_none", "browse_categories"]) {
    const row = board.cases ? board.cases.find((c) => c.key === k) : board.find?.((c) => c.key === k);
    if (row && row.text) assert.equal(copy[k], row.text, k);
  }
});

test("empty-field (B-searchrecent): no recent -> only Browse genres, one chip per catalog genre linking to B-genre", () => {
  const { root } = setup();
  assert.equal(root.querySelector(".srch-recents"), null);
  const labels = texts(root.querySelectorAll(".srch-label"));
  assert.deepEqual(labels, [copy.search_browse_genres]);
  const chips = root.querySelectorAll(".srch-chip");
  assert.deepEqual(texts(chips), ["Thriller"]);
  assert.equal(chips[0].getAttribute("href"), "#/genre/thriller");
  noBrackets(root);
});

test("results (Search): \"key\" returns Episode 3 \"The Key\" with the match bold + underlined, AI chip, series meta", () => {
  const { root, type } = setup();
  type("key");
  const eps = root.querySelectorAll(".srch-ep");
  assert.equal(eps.length, 1);
  assert.equal(eps[0].getAttribute("href"), "#/watch/room-12/3");
  assert.equal(roleOf(eps[0]), "link");
  assert.equal(eps[0].querySelector(".srch-ep__title").textContent, t("ep_label_title", { n: 3, title: "The Key" }));
  const hit = eps[0].querySelector("strong");
  assert.equal(hit.textContent, "Key"); assert.ok(hit.classList.contains("srch-hit"));
  assert.equal(eps[0].querySelector(".kit-ai").textContent, copy.tag_ai);
  assert.match(eps[0].querySelector(".srch-ep__meta").textContent, /ROOM 12/);
  assert.equal(root.querySelector(".srch-count").textContent, t("search_count_one", { q: "key" }));
  assert.deepEqual(texts(root.querySelectorAll(".srch-label")), [copy.search_episodes], "Series section hidden (no series match)");
  assert.equal(root.querySelector(".srch-field__clear").hidden, false);
  noBrackets(root);
  const css = read("../ui/search.css");
  assert.match(css, /\.srch-hit\s*\{[^}]*font-weight:\s*var\(--fw-heavy\)[^}]*text-decoration:\s*underline/s, "highlight not colour alone");
  assert.match(css, /\.srch-label\s*\{[^}]*text-transform:\s*uppercase/s, "section labels uppercased by style");
});

test("results: series matches render poster cards (AI chip, series link) under Series; count says N results", () => {
  const { root, type } = setup();
  type("room");
  const cards = root.querySelectorAll(".kit-card");
  assert.equal(cards.length, 1);
  assert.equal(accName(cards[0]), "ROOM 12");
  assert.equal(cards[0].getAttribute("href"), "#/series/room-12");
  assert.ok(cards[0].querySelector(".kit-ai"));
  assert.ok(texts(root.querySelectorAll(".srch-label")).includes(copy.search_series));
  type("e");
  const n = root.querySelectorAll(".srch-ep").length + root.querySelectorAll(".kit-card").length;
  assert.ok(n > 1);
  assert.equal(root.querySelector(".srch-count").textContent, t("search_count_many", { n, q: "e" }));
});

test("no-results (B-searchnone): \"romance\" -> h1 No results + Browse categories link", () => {
  const { root, type } = setup();
  type("romance");
  const h1 = root.querySelector("h1");
  assert.equal(h1.textContent, t("search_none", { q: "romance" }));
  const link = root.querySelector(".srch-none__link");
  assert.equal(accName(link), copy.browse_categories); assert.equal(link.getAttribute("href"), "#/categories");
  assert.equal(root.querySelectorAll(".srch-ep").length, 0);
  noBrackets(root);
});

test("count status: polite live region, updated only after 500 ms of no typing", (tt) => {
  tt.mock.timers.enable({ apis: ["setTimeout"] });
  const { root, type } = setup();
  const live = root.querySelector(".srch-live");
  assert.equal(live.getAttribute("role"), "status"); assert.equal(live.getAttribute("aria-live"), "polite");
  type("k"); tt.mock.timers.tick(300);
  type("ke"); tt.mock.timers.tick(300);
  type("key"); tt.mock.timers.tick(499);
  assert.equal(live.textContent, "", "nothing announced while typing");
  tt.mock.timers.tick(1);
  assert.equal(live.textContent, t("search_count_one", { q: "key" }));
  type("romance"); tt.mock.timers.tick(500);
  assert.equal(live.textContent, t("search_none", { q: "romance" }));
});

test("recent: not saved per keystroke; saved on submit and on opening a result; newest first, max 10", () => {
  const { root, store, type } = setup();
  type("ke"); type("key");
  assert.deepEqual(store.get().recentSearches, [], "typing saves nothing");
  fire(root.querySelector("form"), "submit");
  assert.deepEqual(store.get().recentSearches, ["key"]);
  type("the");
  root.querySelector(".srch-ep").click();
  assert.deepEqual(store.get().recentSearches, ["the", "key"]);
  for (let i = 0; i < 12; i++) { type("q" + i); fire(root.querySelector("form"), "submit"); }
  assert.equal(store.get().recentSearches.length, 10);
  assert.equal(store.get().recentSearches[0], "q11");
});

test("recent list (B-searchrecent): rows, Remove {q} from recent, Clear; survives restart", () => {
  const mem = new MemStorage();
  let s = setup({ mem });
  for (const q of ["thriller", "key"]) { s.type(q); fire(s.root.querySelector("form"), "submit"); }
  search.leave();
  s = setup({ mem }); // restart: new store over the same storage, query reset by typing nothing
  s.type("");
  const { root, store, doc, input } = s;
  assert.deepEqual(texts(root.querySelectorAll(".srch-recent__q")), ["key", "thriller"]);
  assert.deepEqual(texts(root.querySelectorAll(".srch-label")), [copy.search_recent, copy.search_browse_genres]);
  const rms = root.querySelectorAll(".srch-recent__rm");
  assert.deepEqual(rms.map(accName), [t("search_recent_remove_aria", { q: "key" }), t("search_recent_remove_aria", { q: "thriller" })]);
  rms[0].click();
  assert.deepEqual(store.get().recentSearches, ["thriller"]);
  assert.equal(doc.activeElement, root.querySelector(".srch-recent__rm"), "focus moves to the next remove button");
  const clear = root.querySelector(".srch-textbtn");
  assert.equal(accName(clear), copy.search_recent_clear);
  clear.click();
  assert.deepEqual(store.get().recentSearches, []);
  assert.equal(root.querySelector(".srch-recents"), null);
  assert.equal(doc.activeElement, input);
});

test("recent row: a query runs the search again; a genre name opens B-genre", () => {
  const mem = new MemStorage();
  let s = setup({ mem });
  for (const q of ["thriller", "key"]) { s.type(q); fire(s.root.querySelector("form"), "submit"); }
  s.type("");
  const rows = s.root.querySelectorAll(".srch-recent__q");
  rows[0].click(); // "key"
  assert.equal(s.input.value, "key");
  assert.equal(s.root.querySelectorAll(".srch-ep").length, 1);
  s.type("");
  s.root.querySelectorAll(".srch-recent__q")[1].click(); // "thriller"
  assert.deepEqual(s.calls.go.at(-1), { name: "genre", genre: "thriller" });
});

test("Clear search empties the field and keeps focus there; Cancel goes back and returns focus to the Home search field", () => {
  const { root, doc, input, type, calls, hdrSearch } = setup();
  type("key");
  root.querySelector(".srch-field__clear").click();
  assert.equal(input.value, ""); assert.equal(doc.activeElement, input);
  assert.ok(root.querySelector(".srch-chip"), "back to empty-field state");
  type("key");
  root.querySelector(".srch-cancel").click();
  assert.equal(calls.back, 1);
  search.leave(); // the shell calls leave() when Home shows
  assert.equal(doc.activeElement, hdrSearch);
  const again = setup();
  assert.equal(again.input.value, "", "Cancel drops the query");
});

test("query kept when coming back from an opened result; no global '/' shortcut", () => {
  const s = setup();
  s.type("key");
  s.root.querySelector(".srch-ep").click();
  search.leave();
  const back = setup();
  assert.equal(back.input.value, "key");
  assert.equal(back.root.querySelectorAll(".srch-ep").length, 1);
  assert.ok(!/["']\/["']/.test(read("../ui/search.js").replace(/\/\/.*$/gm, "")), "no '/' key handler");
});

test("module rules: no innerHTML, no style attributes, no literal hex colours in CSS", () => {
  const js = read("../ui/search.js").replace(/\/\/.*$/gm, ""), css = read("../ui/search.css");
  assert.ok(!/innerHTML|insertAdjacentHTML/.test(js));
  assert.ok(!/style\s*:/.test(js.replace(/\/\/.*$/gm, "")));
  assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(css), "tokens only");
});
