// W2-17 up next + caught-up overlay (spec 2.12 C-upnext / C-endcard): plan matrix, countdown, Cancel, end card variants.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installDom, accName, roleOf, fire } from "./dom-stub.mjs";
import { MemStorage } from "./helpers.mjs";
import { createStore } from "../core/store.js";
import { setSetting, markEnded } from "../core/deviceActions.js";
import { UP_NEXT_SEC } from "../core/detail.js";
import { useCopy } from "../ui/kit.js";
import { render, leave, endPlan } from "../ui/upnext.js";

const copy = JSON.parse(readFileSync(new URL("../data/copy.json", import.meta.url), "utf8"));
const cases = JSON.parse(readFileSync(new URL("../../shared/contract/copy.board.cases.json", import.meta.url), "utf8")).cases;
const t = (k, vars) => { let s = copy[k] ?? k; for (const [a, b] of Object.entries(vars || {})) s = s.split(`{${a}}`).join(String(b)); return s; };
const NOW = Date.UTC(2026, 11, 5, 9, 30, 0);
const EPS = [
  { n: 1, title: "Too Late", video: "media/ep1.mp4", poster: "media/p1.jpg", releaseDate: "2026-10-01" },
  { n: 2, title: "Say Your Side", video: "media/ep2.mp4", poster: "media/p2.jpg", releaseDate: "2026-10-20" },
  { n: 3, title: "The Key", video: "media/ep3.mp4", poster: "media/p3.jpg", releaseDate: "2026-11-25" },
  { n: 4, title: "Coming soon", releaseDate: "2026-12-20" },
  { n: 5, title: "Coming soon" },
  { n: 6 },
];
const ROOM = (over = {}) => ({ id: "room-12", title: "ROOM 12", monetization: "off", episodes: EPS, ...over });
const CATALOG = { app: { name: "DramaClips" }, series: [ROOM()] };
const ALL_OUT = { app: { name: "DramaClips" }, series: [ROOM({ episodes: EPS.slice(0, 3) })] };

let doc, reduce = false;
test.beforeEach(() => {
  doc = installDom(); doc.documentElement.setAttribute("lang", "en"); useCopy(t); reduce = false;
  globalThis.matchMedia = (q) => ({ matches: q.includes("reduce") && reduce });
});
test.afterEach(() => { leave(); delete globalThis.matchMedia; });

function mount({ catalog = CATALOG, n = 2, prep } = {}) {
  const store = createStore({ getStorage: () => new MemStorage(), now: () => NOW });
  if (prep) store.update(prep);
  const gone = [], toasts = [];
  const ctx = { t, tm: t, store, catalog, now: () => NOW, toast: (m) => toasts.push(m), go: (r) => gone.push(r), back() {}, openSheet() {}, layout: () => "phone" };
  const root = doc.createElement("div"); root.hidden = true;
  doc.body.append(root);
  const took = render(root, ctx, { name: "upnext", seriesId: "room-12", n });
  return { root, store, ctx, gone, toasts, took };
}
const texts = (el) => (el.data !== undefined ? [el.data] : el.childNodes.flatMap(texts)).join("");
const btn = (root, name) => root.querySelectorAll("button").find((b) => accName(b) === name);

test("source: copy keys exist and match the boards; no innerHTML, style attributes, bracket text or English literals", () => {
  const src = readFileSync(new URL("../ui/upnext.js", import.meta.url), "utf8");
  const keys = [...src.matchAll(/\bt\("([a-z_]+)"/g)].map((m) => m[1]);
  assert.ok(keys.length >= 10, keys.join());
  for (const k of keys) assert.equal(typeof copy[k], "string", k);
  for (const c of cases.filter((c) => /^(upnext_|end_(eyebrow|caught_up|next_line|back_home_aria|watch_again))/.test(c.key))) assert.equal(copy[c.key], c.text, c.key);
  const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(code, /\.(innerHTML|outerHTML)\b|insertAdjacentHTML|style:/);
  assert.doesNotMatch(code, /Up next|Starts in|Play now|Play next|Cancel"|caught up|Back to Home|Watch again|Remind|\[[A-Z]/);
  const css = readFileSync(new URL("../ui/upnext.css", import.meta.url), "utf8");
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ""), /#[0-9a-fA-F]{3,8}\b|rgba?\(/, "tokens only");
});

test("endPlan matrix: countdown / manual (setting off, Reduce Motion, screen reader) / end card / null", () => {
  const store = createStore({ getStorage: () => new MemStorage(), now: () => NOW });
  const s = store.get();
  assert.equal(endPlan(CATALOG, s, NOW, "room-12", 2).plan, "countdown");
  assert.equal(endPlan(CATALOG, s, NOW, "room-12", 2, { reduceMotion: true }).plan, "manual");
  assert.equal(endPlan(CATALOG, s, NOW, "room-12", 2, { screenReader: true }).plan, "manual");
  assert.equal(endPlan(CATALOG, setSetting(s, "autoplayNext", false), NOW, "room-12", 2).plan, "manual");
  assert.deepEqual(endPlan(CATALOG, s, NOW, "room-12", 2).next, { n: 3, title: "The Key", poster: "media/p3.jpg" });
  assert.equal(endPlan(CATALOG, s, NOW, "room-12", 3).kind, "end");
  assert.equal(endPlan(CATALOG, s, NOW, "nope", 2), null);
  const money = { series: [ROOM({ monetization: "demo", freeEpisodes: 1 })] };
  assert.equal(endPlan(money, s, NOW, "room-12", 1), null, "paywall: the old flow handles it");
});

test("up next countdown: labelled card, AI chip, Play now + Cancel, focus on Play now; announced once", () => {
  const { root, took } = mount();
  assert.equal(took, true);
  assert.equal(root.hidden, false);
  const sec = root.querySelector("section");
  assert.equal(roleOf(sec), "region");
  assert.equal(accName(sec), "Episode 3 · The Key");
  assert.equal(root.querySelector(".upnext__label").textContent, copy.upnext_label);
  assert.equal(root.querySelector(".kit-ai").textContent, copy.ai_badge);
  assert.ok(btn(root, copy.upnext_play_now));
  assert.ok(btn(root, copy.upnext_cancel));
  assert.equal(doc.activeElement, btn(root, copy.upnext_play_now));
  const status = root.querySelectorAll("[role=\"status\"]");
  assert.equal(status.length, 1);
  assert.equal(status[0].textContent, t("upnext_starts", { s: UP_NEXT_SEC }));
  assert.equal(root.querySelector("[role=\"timer\"]").getAttribute("aria-hidden"), "true");
  assert.doesNotMatch(texts(root), /\[[A-Z]/);
});

test("countdown ticks the visible timer, keeps the status unchanged, then plays the next episode", (tt) => {
  tt.mock.timers.enable({ apis: ["setInterval"] });
  const { root, gone } = mount();
  const status = root.querySelector("[role=\"status\"]");
  tt.mock.timers.tick(1000);
  assert.equal(root.querySelector("[role=\"timer\"]").textContent, t("upnext_starts", { s: UP_NEXT_SEC - 1 }));
  assert.equal(status.textContent, t("upnext_starts", { s: UP_NEXT_SEC }));
  assert.deepEqual(gone, []);
  tt.mock.timers.tick((UP_NEXT_SEC - 1) * 1000);
  assert.deepEqual(gone, [{ name: "watch", seriesId: "room-12", n: 3 }]);
  assert.equal(root.hidden, true);
  assert.equal(root.childNodes.length, 0);
});

test("Cancel stops the countdown and removes the card (player stays on the end frame); Esc = Cancel", (tt) => {
  tt.mock.timers.enable({ apis: ["setInterval"] });
  let m = mount();
  btn(m.root, copy.upnext_cancel).click();
  assert.equal(m.root.hidden, true);
  tt.mock.timers.tick(10000);
  assert.deepEqual(m.gone, []);
  m = mount();
  fire(m.root.querySelector(".upnext"), "keydown", { key: "Escape" });
  assert.equal(m.root.hidden, true);
  tt.mock.timers.tick(10000);
  assert.deepEqual(m.gone, []);
});

test("Play now goes to the next episode at once", () => {
  const { root, gone } = mount();
  btn(root, copy.upnext_play_now).click();
  assert.deepEqual(gone, [{ name: "watch", seriesId: "room-12", n: 3 }]);
  assert.equal(root.hidden, true);
});

for (const [why, opts] of [["Reduce Motion", { reduce: true }], ["setting off", { prep: (s) => setSetting(s, "autoplayNext", false) }]]) {
  test(`manual card (${why}): Play next + Cancel, no timer, no auto-play`, (tt) => {
    tt.mock.timers.enable({ apis: ["setInterval"] });
    reduce = !!opts.reduce;
    const { root, gone } = mount({ prep: opts.prep });
    assert.ok(btn(root, copy.upnext_play_next));
    assert.ok(btn(root, copy.upnext_cancel));
    assert.equal(btn(root, copy.upnext_play_now), undefined);
    assert.equal(root.querySelector("[role=\"timer\"]"), null);
    assert.equal(root.querySelector("[role=\"status\"]"), null);
    tt.mock.timers.tick(20000);
    assert.deepEqual(gone, []);
    btn(root, copy.upnext_play_next).click();
    assert.deepEqual(gone, [{ name: "watch", seriesId: "room-12", n: 3 }]);
  });
}

test("caught-up: Back to Home, eyebrow, h1 focused, next line with date, Remind me persists, Watch again", () => {
  const { root, store, gone, toasts } = mount({ n: 3, catalog: CATALOG });
  const back = btn(root, copy.end_back_home_aria);
  assert.ok(back);
  assert.equal(root.querySelector(".endcard__eyebrow").textContent, t("end_eyebrow", { series: "ROOM 12", n: 3, total: 6 }));
  const h1 = root.querySelector("h1");
  assert.equal(h1.textContent, copy.end_caught_up);
  assert.equal(doc.activeElement, h1);
  assert.equal(accName(root.querySelector("section")), copy.end_caught_up);
  const date = root.querySelector("time");
  assert.equal(date.getAttribute("datetime"), "2026-12-20");
  assert.equal(root.querySelector(".endcard__next").textContent, t("end_next_line", { n: 4, date: date.textContent }));
  const remind = root.querySelector("[aria-pressed]");
  assert.equal(accName(remind), t("remind_me_aria", { n: 4 }));
  globalThis.URL.createObjectURL = () => "blob:x"; // reminder .ics download in the stub
  globalThis.URL.revokeObjectURL = () => {};
  remind.click();
  assert.equal(remind.getAttribute("aria-pressed"), "true");
  assert.ok(store.get().reminders.some((r) => r.seriesId === "room-12" && r.n === 4));
  assert.deepEqual(toasts, [copy.remind_set]);
  assert.equal(root.querySelector(".kit-ai").textContent, copy.ai_badge);
  btn(root, copy.end_watch_again).click();
  assert.deepEqual(gone, [{ name: "watch", seriesId: "room-12", n: 1 }]);
  assert.equal(root.hidden, true);
});

test("caught-up: no date -> 'Date to be announced'; Back to Home and Esc go home", () => {
  const cat = { series: [ROOM({ episodes: [EPS[0], EPS[1], { n: 3 }] })] };
  const m = mount({ n: 2, catalog: cat });
  assert.equal(m.root.querySelector(".endcard__next").textContent, t("end_next_line", { n: 3, date: copy.new_date_tba }));
  btn(m.root, copy.end_back_home_aria).click();
  assert.deepEqual(m.gone, [{ name: "home" }]);
  const m2 = mount({ n: 2, catalog: cat });
  fire(m2.root.querySelector(".endcard"), "keydown", { key: "Escape" });
  assert.deepEqual(m2.gone, [{ name: "home" }]);
});

test("all released and watched: eyebrow 'Episode 3 of 3', no next line, no Remind me", () => {
  const prep = (s) => [1, 2].reduce((x, n) => markEnded(x, "room-12", n, 60, NOW), s);
  const { root } = mount({ n: 3, catalog: ALL_OUT, prep });
  assert.equal(root.querySelector(".endcard__eyebrow").textContent, t("player_ep_of", { n: 3, total: 3 }));
  assert.equal(root.querySelector(".endcard__next"), null);
  assert.equal(root.querySelector("[aria-pressed]"), null);
  assert.ok(btn(root, copy.end_watch_again));
});

test("returns false (old flow) for unknown series or a money-on paywall; a second render replaces the first", () => {
  assert.equal(mount({ catalog: { series: [ROOM({ id: "x" })] } }).took, false);
  assert.equal(mount({ n: 1, catalog: { series: [ROOM({ monetization: "demo", freeEpisodes: 1 })] } }).took, false);
  const a = mount();
  const b = mount({ n: 3 });
  assert.equal(a.root.hidden, true);
  assert.equal(b.root.hidden, false);
});
