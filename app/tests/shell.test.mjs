// W2-03 app shell: tab bar, desktop header, sub-tabs, screen sections, sheets, toast timing, CSP.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installDom, accName, fire } from "./dom-stub.mjs";
import * as kit from "../ui/kit.js";
import * as shell from "../ui/shell.js";
import { parseHash } from "../core/router.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const copy = JSON.parse(read("../data/copy.json"));
const html = read("../index.html");
const t = (k, vars) => { let s = copy[k] ?? k; for (const [a, b] of Object.entries(vars || {})) s = s.split(`{${a}}`).join(String(b)); return s; };
const cat = (ranking) => ({ schema: 3, app: { name: "DramaClips" }, series: [{ id: "room-12", title: "ROOM 12", episodes: [{ n: 1, title: "A", video: "media/a.mp4" }] }], shelves: [], featured: [], ranking: ranking ? ["room-12"] : [] });

// A document with the index.html body ids the shell uses.
function setup() {
  const doc = installDom(); kit.useCopy(t);
  const app = doc.createElement("div"); app.id = "app"; doc.body.append(app);
  const hdr = doc.createElement("header"); hdr.id = "hdr";
  const main = doc.createElement("main"); main.id = "main";
  for (const s of shell.SCREENS) { const sec = doc.createElement("section"); sec.id = "scr-" + s; sec.hidden = true; main.append(sec); }
  const bar = doc.createElement("nav"); bar.id = "tabbar";
  app.append(hdr, main, bar);
  const sheets = doc.createElement("div"); sheets.id = "sheets";
  const box = doc.createElement("div"); box.className = "toast";
  const status = doc.createElement("p"); status.id = "status";
  const act = doc.createElement("button"); act.id = "toastAction"; act.hidden = true;
  box.append(status, act); doc.body.append(sheets, box);
  return doc;
}
const R = (hash) => parseHash(hash);

test("index.html: one empty hidden section per screen, player block kept, shell hosts present, old markup gone", () => {
  for (const s of shell.SCREENS) assert.match(html, new RegExp(`<section id="scr-${s}" class="scr" hidden></section>`), s);
  for (const id of ["hdr", "tabbar", "player", "playerOverlay", "playerAside", "sheets", "paywall", "status", "toastAction"]) assert.match(html, new RegExp(`id="${id}"`), id);
  for (const id of ["home", "endscreen", "catErr", "legal", "confirm", "report", "library"]) assert.ok(!new RegExp(`id="${id}"`).test(html), id);
  assert.ok(!/\bstyle=/.test(html), "no style= attributes");
  for (const f of ["ui/kit.css", "ui/shell.css", "ui/home.css", "ui/player.css", "ui/me.css"]) assert.match(html, new RegExp(`href="${f}"`), f);
});
test("CSP: font-src 'self' added and nothing else new", () => {
  const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  assert.equal(csp, "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; media-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'");
});
test("layoutFor: phone < 768, tablet 768-1023, desktop >= 1024", () => {
  assert.deepEqual([320, 393, 767, 768, 834, 1023, 1024, 1440].map(shell.layoutFor), ["phone", "phone", "phone", "tablet", "tablet", "tablet", "desktop", "desktop"]);
  assert.equal(shell.layoutFor(NaN), "phone");
});

test("tab bar: 4 tabs in order with names from copy, aria-current on the active one only", () => {
  const doc = setup();
  const s = shell.createShell({ doc, t });
  s.paint(R("#/foryou"), { catalog: cat(false), layout: "phone" });
  const tabs = doc.getElementById("tabbar").querySelectorAll("a");
  assert.deepEqual(tabs.map(accName), ["Home", "For You", "My List", "Me"]);
  assert.equal(doc.getElementById("tabbar").getAttribute("aria-label"), copy.nav_main_aria);
  assert.deepEqual(tabs.map((a) => a.getAttribute("aria-current")), [null, "page", null, null]);
  s.paint(R("#/me/settings"), { catalog: cat(false), layout: "phone" });
  assert.equal(doc.getElementById("tabbar").hidden, true, "pushed pages hide the tab bar");
  s.paint(R("#/search"), { catalog: cat(false), layout: "phone" });
  assert.equal(doc.getElementById("tabbar").hidden, false);
  assert.deepEqual(tabs.map((a) => a.getAttribute("aria-current")), ["page", null, null, null]);
});
test("desktop >= 1024: layout class, header shown, no tab bar; phone: header only on Home sub-tabs", () => {
  const doc = setup();
  const s = shell.createShell({ doc, t });
  s.paint(R("#/foryou"), { catalog: cat(false), layout: "desktop" });
  const root = doc.documentElement;
  assert.ok(root.classList.contains("layout-desktop") && !root.classList.contains("layout-phone"));
  assert.equal(doc.getElementById("hdr").hidden, false); assert.equal(doc.getElementById("tabbar").hidden, true);
  const top = doc.getElementById("hdr").querySelectorAll(".sh-toplink");
  assert.deepEqual(top.map(accName), ["Home", "For You", "My List"]);
  assert.equal(top[1].getAttribute("aria-current"), "page");
  assert.equal(accName(doc.getElementById("hdr").querySelector(".sh-search")), copy.search_open_aria);
  s.paint(R("#/foryou"), { catalog: cat(false), layout: "phone" });
  assert.ok(root.classList.contains("layout-phone") && !root.classList.contains("layout-desktop"));
  assert.equal(doc.getElementById("hdr").hidden, true);
  s.paint(R("#/watch/room-12/1"), { catalog: cat(false), layout: "desktop" });
  assert.equal(doc.getElementById("hdr").hidden, true, "player has no header");
});
test("Home sub-tabs: nav named 'Home sections', Ranking only with catalog.ranking, current one aria-current", () => {
  const doc = setup();
  const s = shell.createShell({ doc, t });
  s.paint(R("#/new"), { catalog: cat(false), layout: "phone" });
  let nav = doc.getElementById("hdr").querySelector(".kit-subtabs");
  assert.equal(nav.getAttribute("aria-label"), "Home sections");
  let links = nav.querySelectorAll("a");
  assert.deepEqual(links.map(accName), ["Popular", "New", "Categories"]);
  assert.deepEqual(links.map((a) => a.getAttribute("aria-current")), [null, "page", null]);
  assert.equal(links[0].getAttribute("href"), "#/");
  s.paint(R("#/"), { catalog: cat(true), layout: "phone" });
  links = doc.getElementById("hdr").querySelector(".kit-subtabs").querySelectorAll("a");
  assert.deepEqual(links.map(accName), ["Popular", "New", "Ranking", "Categories"]);
  assert.equal(links[0].getAttribute("aria-current"), "page");
});

const ROUTES = { "#/": "home", "#/new": "new", "#/ranking": "cats", "#/categories": "cats", "#/genre/thriller": "genre", "#/shelf/trending": "genre",
  "#/search": "search", "#/foryou": "foryou", "#/series/room-12": "detail", "#/mylist": "mylist", "#/me": "me", "#/me/settings": "settings",
  "#/me/about": "about", "#/terms": "terms", "#/privacy": "privacy" };
test("every route renders its section with render(root, ctx, route) and hides the others; leave() on the way out", async () => {
  const doc = setup();
  const calls = [];
  const loaders = Object.fromEntries(shell.SCREENS.map((id) => [id, async () => ({
    render: (root, ctx, route) => calls.push(["render", id, root.id, route.name, ctx.tag]), leave: () => calls.push(["leave", id]) })]));
  const screens = shell.createScreens({ doc, ctx: { tag: "ctx" }, loaders });
  for (const [hash, id] of Object.entries(ROUTES)) {
    calls.length = 0;
    assert.equal(await screens.show(R(hash), "phone"), id, hash);
    for (const s of shell.SCREENS) assert.equal(doc.getElementById("scr-" + s).hidden, s !== id, `${hash}: scr-${s}`);
    const r = calls.find((c) => c[0] === "render");
    assert.deepEqual(r, ["render", id, "scr-" + id, R(hash).name, "ctx"], hash);
  }
  assert.equal(await screens.show({ name: "loaderror" }, "phone"), "loaderror");
  calls.length = 0;
  assert.equal(await screens.show(R("#/watch/room-12/1"), "phone"), null, "player route shows no section");
  assert.ok(shell.SCREENS.every((s) => doc.getElementById("scr-" + s).hidden));
  assert.deepEqual(calls, [["leave", "loaderror"]]);
  assert.equal(await screens.show(R("#/mylist"), "desktop"), "home", "desktop My List = Home + side sheet");
});
test("real stub modules load and export render (every screen and sheet loader)", async () => {
  for (const [k, load] of Object.entries({ ...shell.SCREEN_LOADERS, ...shell.SHEET_LOADERS, ...shell.OVERLAY_LOADERS })) {
    const m = await load();
    assert.equal(typeof m.render, "function", k);
  }
});
test("sheets: open renders into #sheets with params + inertEls; closeAll closes the returned handles", async () => {
  const doc = setup();
  let got = null, closed = 0;
  const sheets = shell.createSheets({ doc, ctx: {}, inertEls: () => ["app"], loaders: { report: async () => ({ render: (root, ctx, p) => { got = [root.id, p]; return { close: () => closed++ }; } }) } });
  await sheets.open("report", { seriesId: "room-12", n: 2 });
  assert.deepEqual(got, ["sheets", { seriesId: "room-12", n: 2, name: "report", inertEls: ["app"] }]);
  sheets.closeAll(); sheets.closeAll();
  assert.equal(closed, 1);
  await assert.rejects(() => sheets.open("nope"));
});

function fakeTimers() {
  let id = 0; const q = new Map();
  return { setTimeout: (f, ms) => { q.set(++id, { f, ms }); return id; }, clearTimeout: (i) => q.delete(i),
    run() { const [[k, v]] = [...q.entries()]; q.delete(k); v.f(); return v.ms; }, size: () => q.size };
}
test("toast: 5 s plain, 8 s with an action; the action button runs once; toasts queue one after another", () => {
  assert.equal(shell.toastMs(false), 5000); assert.equal(shell.toastMs(true), 8000);
  const doc = setup(), tm = fakeTimers();
  const { toast } = shell.createToaster({ doc, timers: tm });
  const status = doc.getElementById("status"), act = doc.getElementById("toastAction");
  toast("Episode 3 is out"); toast("Episode 4 is out");
  assert.equal(tm.run(), 30); assert.equal(status.textContent, "Episode 3 is out"); assert.equal(act.hidden, true);
  assert.equal(tm.run(), 5000); // hides, next queued one starts
  assert.equal(tm.run(), 30); assert.equal(status.textContent, "Episode 4 is out");
  assert.equal(tm.run(), 5000);
  let undone = 0;
  toast("Removed from My List", { action: { label: "Undo", onAction: () => undone++ } });
  tm.run();
  assert.equal(act.hidden, false); assert.equal(act.textContent, "Undo");
  fire(act, "click"); assert.equal(undone, 1); assert.equal(act.hidden, true);
  toast("A"); toast("B", { replace: true });
  tm.run(); assert.equal(status.textContent, "B");
  assert.equal(tm.run(), 5000);
  assert.equal(tm.size(), 0, "A was dropped by replace");
});

test("shell and app sources: no innerHTML, no style= attribute, no bracket placeholders", () => {
  for (const f of ["../ui/shell.js", "../app.js"]) {
    const src = read(f);
    assert.doesNotMatch(src, /\.(innerHTML|outerHTML)\b|insertAdjacentHTML/, f);
    assert.doesNotMatch(src, /setAttribute\(\s*["']style["']/, f);
  }
});
test("copy keys used by the shell exist (missing ones are on the Needs-manager list)", () => {
  const src = read("../ui/shell.js");
  const keys = [...src.matchAll(/\bt\("([a-z_]+)"\)/g)].map((m) => m[1]).concat(shell.TABS.map((x) => x.key), ["home_tab_popular", "home_tab_new", "home_tab_ranking", "home_tab_categories"]);
  const missing = keys.filter((k) => typeof copy[k] !== "string");
  assert.deepEqual(missing.filter((k) => k !== "nav_me_aria"), []); // nav_me_aria ("Me and settings") is Needs-manager
});
