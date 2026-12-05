// W2-10 Home > Popular (spec 2.4, 3.4; boards Main, B-homefirst, A-skeleton, Home-many, G-webhome).
import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installDom, fire, accName, roleOf } from "./dom-stub.mjs";
import { MemStorage } from "./helpers.mjs";
import * as kit from "../ui/kit.js";
import * as home from "../ui/home.js";
import { createStore } from "../core/store.js";
import { validateCatalog } from "../core/catalog.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const copy = JSON.parse(read("../data/copy.json"));
const cases = JSON.parse(read("../../shared/contract/copy.board.cases.json")).cases;
const fmt = (k, vars) => { let s = copy[k] ?? k; for (const [a, b] of Object.entries(vars || {})) s = s.split(`{${a}}`).join(String(b)); return s; };
const t = fmt, tm = (k, vars) => fmt(copy[k + "_free"] !== undefined ? k + "_free" : k, vars);
const SID = "room-12", T0 = 1_700_000_000_000;
const rawCatalog = JSON.parse(read("../data/catalog.json"));
const catalogOf = (patch = {}) => { const v = validateCatalog({ ...structuredClone(rawCatalog), ...patch }); assert.ok(v.ok, String(v.errors)); return v.catalog; };

let doc, root, storage, store, catalog, layout, went, toasts;
function setup({ cat = catalogOf(), lay = "phone", st = new MemStorage() } = {}) {
  doc = installDom(); kit.useCopy(tm);
  root = doc.createElement("section"); root.id = "scr-home"; doc.body.append(root);
  storage = st; store = createStore({ getStorage: () => storage, now: () => T0 });
  catalog = cat; layout = lay; went = []; toasts = [];
}
const ctx = () => ({ t, tm, store, get catalog() { return catalog; }, now: () => T0, go: (r) => went.push(r), back() {},
  toast: (m) => toasts.push(m), openSheet() {}, layout: () => layout });
const draw = () => { home.render(root, ctx(), { name: "home" }); return root; };
const hero = () => root.querySelector("section.home-hero");
const cta = () => root.querySelector(".home-hero__cta");
const shelfTitles = () => root.querySelectorAll("h2").map((x) => x.textContent);
test.afterEach(() => { home.leave(); delete globalThis.matchMedia; });

test("source: no innerHTML, no style= attribute, every copy key used exists", () => {
  const src = read("../ui/home.js");
  assert.doesNotMatch(src, /\.(innerHTML|outerHTML)\b|insertAdjacentHTML/);
  assert.doesNotMatch(src, /setAttribute\(\s*["']style["']/);
  const keys = [...src.matchAll(/\bt[m]?\(\s*(?:[^"()]*\?\s*)?"([a-z_]+)"/g)].map((m) => m[1]);
  for (const k of [...keys, "hero_dot_current_aria", "cta_continue_ep", "cta_again", "ep_short_n"]) assert.equal(typeof copy[k], "string", k);
  assert.ok(keys.length >= 12, String(keys.length));
});

test("copy used here matches the boards", () => {
  for (const k of ["home_tip_swipe", "home_tip_dismiss_aria", "hero_region_aria", "hero_dots_aria", "hero_dot_aria", "hero_dot_current_aria", "meta_free",
    "cta_play_ep", "cta_continue_ep", "cta_again", "mylist_toggle", "shelf_continue", "shelf_new_releases", "shelf_see_all", "home_empty_series", "ep_short", "ai_badge", "loading"]) {
    const c = cases.find((x) => x.key === k); assert.ok(c, k); assert.equal(copy[k], c.text, k);
  }
});

test("one series: 3 hero slides (one per released episode), each with real alt and the AI-generated chip; dots named", () => {
  setup(); draw();
  const sec = hero();
  assert.equal(roleOf(sec), "region");
  const group = root.querySelector(".home-dots");
  assert.equal(group.getAttribute("role"), "group"); assert.equal(accName(group), "Featured slides");
  const dots = root.querySelectorAll(".home-dot");
  assert.equal(dots.length, 3);
  assert.deepEqual(dots.map(accName), ["Slide 1, episode 1, current", "Slide 2, episode 2", "Slide 3, episode 3"]);
  const titles = ["Too Late", "Say Your Side", "The Key"];
  for (let i = 0; i < 3; i++) {
    dots[i].click();
    assert.equal(sec.getAttribute("aria-label"), `Featured, slide ${i + 1} of 3`);
    const img = root.querySelector(".home-hero__img");
    assert.equal(img.getAttribute("src"), `media/ep${i + 1}.jpg`);
    assert.equal(img.getAttribute("alt"), `Episode ${i + 1} · ${titles[i]}`);
    assert.equal(root.querySelector(".home-hero__body").querySelector(".kit-ai").textContent, "AI-generated");
    assert.equal(root.querySelector("h1").textContent, "ROOM 12");
    assert.equal(accName(dots[i]), `Slide ${i + 1}, episode ${i + 1}, current`);
    assert.equal(dots[i].getAttribute("aria-current"), "true");
    assert.equal(root.querySelectorAll(".home-dot[aria-current]").length, 1);
  }
  for (const b of [...dots, cta(), root.querySelector(".home-hero__list")]) assert.equal(b.localName, "button");
});

test("hero meta 'Thriller · Free': Free only when monetization is off (replaces the old free promise line)", () => {
  setup(); draw();
  assert.equal(root.querySelector(".home-hero__genre").textContent, "Thriller");
  assert.equal(root.querySelector(".home-hero__free").textContent, "Free");
  assert.equal(root.querySelector(".home-hero__free").hidden, false);
  const c = structuredClone(rawCatalog); c.series[0].monetization = "demo";
  setup({ cat: catalogOf(c) }); draw();
  assert.equal(root.querySelector(".home-hero__free").hidden, true);
  assert.equal(root.querySelector(".home-hero__free").textContent, "");
  assert.ok(!/Free to watch/.test(root.textContent));
});

test("CTA follows the 3 rules and opens the Player directly", () => {
  setup(); draw();
  assert.equal(cta().textContent, "Play Episode 1");
  cta().click(); assert.deepEqual(went.at(-1), { name: "watch", seriesId: SID, n: 1 });
  store.recordPlayed(SID, 2, 30, 100);
  assert.equal(cta().textContent, "Continue Episode 2", "repaints live on store change");
  cta().click(); assert.deepEqual(went.at(-1), { name: "watch", seriesId: SID, n: 2 });
  store.markEnded(SID, 2, 100); store.markEnded(SID, 3, 100);
  draw();
  assert.equal(cta().textContent, "Watch again from Episode 1");
  cta().click(); assert.deepEqual(went.at(-1), { name: "watch", seriesId: SID, n: 1 });
  for (let i = 0; i < 3; i++) { root.querySelectorAll(".home-dot")[i].click(); assert.equal(cta().textContent, "Watch again from Episode 1", "same CTA on every slide"); }
});

test("My List toggle: aria-pressed from device state, toggles and toasts", () => {
  setup(); draw();
  const b = root.querySelector(".home-hero__list");
  assert.equal(accName(b), "My List"); assert.equal(b.getAttribute("aria-pressed"), "false");
  b.click();
  assert.equal(b.getAttribute("aria-pressed"), "true"); assert.deepEqual(store.get().myList, [SID]); assert.deepEqual(toasts, ["Added to My List."]);
  b.click();
  assert.equal(b.getAttribute("aria-pressed"), "false"); assert.deepEqual(toasts.at(-1), "Removed from My List.");
});

test("Continue watching shelf only with progress; cards open the Player at that episode", () => {
  setup(); draw();
  assert.ok(!shelfTitles().includes("Continue watching"));
  store.recordPlayed(SID, 2, 30, 100);
  assert.ok(shelfTitles().includes("Continue watching"));
  const card = root.querySelector(".home-contslot").querySelector("a");
  assert.equal(accName(card), "ROOM 12"); assert.equal(card.getAttribute("href"), `#/watch/${SID}/2`);
  assert.ok(card.querySelector(".kit-ai"), "AI chip on the card");
});

test("shelves: empty or unknown owner shelves absent; owner shelf with Hot tag; New releases newest first, no See all when it fits", () => {
  // validateCatalog rejects unknown ids; the selector must still drop such a shelf (and an empty one)
  setup({ cat: { ...catalogOf(), shelves: [{ id: "ghost", title: "Ghost", seriesIds: ["nope"] }, { id: "empty", title: "Empty", seriesIds: [] }] } }); draw();
  assert.ok(!shelfTitles().includes("Empty"));
  assert.ok(!shelfTitles().includes("Ghost"));
  assert.deepEqual(shelfTitles(), ["New releases"]);
  const c = structuredClone(rawCatalog); c.series[0].badges = ["hot"]; c.shelves = [{ id: "trending", title: "Trending", seriesIds: [SID] }];
  setup({ cat: catalogOf(c) }); draw();
  assert.deepEqual(shelfTitles(), ["Trending", "New releases"]);
  const trend = root.querySelectorAll("section.kit-shelf")[0].querySelector("a.kit-card");
  assert.equal(accName(trend), "ROOM 12, Hot"); assert.equal(trend.getAttribute("href"), `#/series/${SID}`);
  const eps = root.querySelectorAll("section.kit-shelf")[1].querySelectorAll("a.kit-card");
  assert.deepEqual(eps.map(accName), ["EP 3 · The Key", "EP 2 · Say Your Side", "EP 1 · Too Late"]);
  assert.equal(eps[0].getAttribute("href"), `#/watch/${SID}/3`);
  assert.ok(eps.every((a) => a.querySelector(".kit-ai") && !a.querySelector(".kit-tag")), "AI chip on each, no New tag without dates");
  assert.equal(root.querySelectorAll("a.kit-link").length, 0, "3 cards fit a phone row: no See all");
});

test("See all appears when a shelf has more cards than one row (Home-many)", () => {
  const c = structuredClone(rawCatalog);
  for (let k = 2; k <= 4; k++) c.series.push({ ...structuredClone(c.series[0]), id: `s${k}`, title: `S${k}` });
  c.shelves = [{ id: "trending", title: "Trending", seriesIds: [SID, "s2", "s3", "s4"] }];
  setup({ cat: catalogOf(c) }); draw();
  const links = root.querySelectorAll("a.kit-link");
  assert.deepEqual(links.map((a) => [a.textContent, a.getAttribute("href")]), [["See all", "#/shelf/trending"], ["See all", "#/new"]]);
  setup({ cat: catalogOf(c), lay: "desktop" }); draw();
  assert.equal(root.querySelectorAll("a.kit-link").length, 1, "4 fit a desktop row; 12 episodes do not");
  // 2+ series: one hero slide per series, dots named by title, CTA per series
  assert.equal(root.querySelectorAll(".home-dot").length, 4);
  assert.equal(accName(root.querySelectorAll(".home-dot")[1]), "S2");
  assert.equal(root.querySelector(".home-hero__img").getAttribute("alt"), "ROOM 12");
});

test("first-time tip: role=note after first run, dismiss moves focus to the CTA and persists", () => {
  setup(); draw();
  assert.equal(root.querySelector(".home-tip"), null, "not before A-firstrun closed");
  store.update((s) => ({ ...s, firstRunDone: true }));
  const tip = root.querySelector(".home-tip");
  assert.equal(tip.getAttribute("role"), "note"); assert.equal(tip.querySelector("p").textContent, "Swipe up for the next episode.");
  const x = tip.querySelector("button"); assert.equal(accName(x), "Dismiss tip");
  x.click();
  assert.equal(root.querySelector(".home-tip"), null); assert.equal(doc.activeElement, cta());
  draw(); assert.equal(root.querySelector(".home-tip"), null);
  setup({ st: storage }); draw();
  assert.equal(root.querySelector(".home-tip"), null, "still gone after a reload");
  assert.deepEqual(store.get().tipsDismissed, [home.TIP_ID]);
});

test("skeleton: no catalog -> static blocks, 'Loading' announced once", () => {
  setup({ cat: null }); draw();
  const st = root.querySelectorAll("[role]").filter((e) => e.getAttribute("role") === "status");
  assert.equal(st.length, 1); assert.equal(st[0].textContent, "Loading");
  assert.equal(root.textContent, "Loading");
  assert.equal(root.querySelector(".home-hero"), null);
});

test("0 series -> one line 'No series yet.', no hero, no shelves", () => {
  setup({ cat: { schema: 3, app: { name: "DramaClips" }, series: [], shelves: [], featured: [], ranking: [] } }); draw();
  assert.equal(root.textContent, "No series yet.");
  assert.equal(root.querySelector("section"), null);
});

test("hero auto-advances every 6 s; not with Reduce Motion; not while focus or hover is inside; stops after a dot tap", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    setup(); draw();
    const label = () => hero().getAttribute("aria-label");
    mock.timers.tick(5999); assert.equal(label(), "Featured, slide 1 of 3");
    mock.timers.tick(1); assert.equal(label(), "Featured, slide 2 of 3");
    fire(cta(), "focusin"); mock.timers.tick(20000); assert.equal(label(), "Featured, slide 2 of 3", "held while focused");
    fire(cta(), "focusout", { relatedTarget: null }); mock.timers.tick(6000); assert.equal(label(), "Featured, slide 3 of 3");
    fire(hero(), "mouseenter"); mock.timers.tick(20000); assert.equal(label(), "Featured, slide 3 of 3", "held while hovered");
    fire(hero(), "mouseleave"); mock.timers.tick(6000); assert.equal(label(), "Featured, slide 1 of 3", "wraps");
    root.querySelectorAll(".home-dot")[1].click(); mock.timers.tick(60000); assert.equal(label(), "Featured, slide 2 of 3", "a dot tap ends auto-advance");
    home.leave();

    globalThis.matchMedia = (q) => ({ matches: q === "(prefers-reduced-motion: reduce)" });
    setup(); draw();
    mock.timers.tick(60000); assert.equal(hero().getAttribute("aria-label"), "Featured, slide 1 of 3", "Reduce Motion: no auto-advance");
    root.querySelectorAll(".home-dot")[2].click(); assert.equal(hero().getAttribute("aria-label"), "Featured, slide 3 of 3", "dots still work");
    home.leave();
    delete globalThis.matchMedia;
    setup(); draw(); home.leave();
    mock.timers.tick(60000); assert.equal(hero().getAttribute("aria-label"), "Featured, slide 1 of 3", "leave() stops the timer");
  } finally { mock.timers.reset(); }
});

test("every rendered string comes from copy or the catalog; no bracket text", () => {
  setup(); store.update((s) => ({ ...s, firstRunDone: true })); store.recordPlayed(SID, 2, 30, 100); draw();
  const s = rawCatalog.series[0];
  const allowed = new Set([s.title, s.tagline, ...s.genres]);
  const templates = Object.values(copy).filter((v) => typeof v === "string" && v)
    .map((v) => new RegExp("^" + v.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{[a-z]+\}/g, ".+") + "$"));
  const leaves = [];
  const walk = (n) => { for (const c of n.childNodes) { if (c.data !== undefined) { if (c.data.trim()) leaves.push(c.data); } else walk(c); } };
  walk(root);
  assert.ok(leaves.length > 8);
  for (const x of leaves) assert.ok(allowed.has(x) || templates.some((re) => re.test(x)), `not from copy/catalog: ${x}`);
  const attrs = root.querySelectorAll("[aria-label]").map((e) => e.getAttribute("aria-label"));
  for (const x of attrs) assert.ok(allowed.has(x) || templates.some((re) => re.test(x)) || x.startsWith("ROOM 12"), `aria-label: ${x}`);
  assert.doesNotMatch(root.textContent + attrs.join(" "), /\[[A-Z]/);
  const c = structuredClone(rawCatalog); c.series[0].tagline = "[SYNOPSIS]";
  setup({ cat: catalogOf(c) }); draw();
  assert.equal(root.querySelector(".home-hero__tagline").hidden, true);
  assert.doesNotMatch(root.textContent, /\[[A-Z]/);
});
