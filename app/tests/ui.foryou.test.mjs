import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installDom, fire, accName, roleOf } from "./dom-stub.mjs";
import { MemStorage } from "./helpers.mjs";
import { createStore } from "../core/store.js";
import { validateCatalog } from "../core/catalog.js";
import { seriesView } from "../core/device.js";
import { useCopy } from "../ui/kit.js";
import { render, leave, _state, _forget } from "../ui/foryou.js";

const copy = JSON.parse(readFileSync(new URL("../data/copy.json", import.meta.url), "utf8"));
const t = (k, vars) => { let s = copy[k] ?? k; for (const [a, b] of Object.entries(vars || {})) s = s.split(`{${a}}`).join(String(b)); return s; };
const NOW = Date.UTC(2026, 11, 5, 9, 30, 0);
const room = {
  id: "room-12", title: "ROOM 12", aiLabel: "AI-generated fictional series", freeEpisodes: 2, poster: "media/room-12.jpg", monetization: "off",
  genres: ["Thriller"], tagline: "Eight years ago she made one call.",
  episodes: [
    { n: 1, title: "Too Late", video: "media/x1.mp4", captions: "burned" },
    { n: 2, title: "Say Your Side", video: "media/x2.mp4", captions: "burned" },
    { n: 3, title: "The Key", video: "media/x3.mp4", captions: "burned" },
    { n: 4, title: "Coming soon", releaseDate: "2026-12-20" },
  ],
};
const night = { id: "night", title: "Night Shift", aiLabel: "AI-generated fictional series", freeEpisodes: 1, poster: "media/n.jpg", monetization: "off", genres: ["Romance"],
  episodes: [{ n: 1, title: "Open", video: "media/n1.mp4", captions: "burned" }] };
const cat = (series) => { const v = validateCatalog({ schema: 3, app: { name: "DramaClips" }, series }); assert.equal(v.ok, true, JSON.stringify(v.errors)); return v.catalog; };
const one = cat([room]);

// ---- fake media + globals the screen touches ----
let doc, clock, shared;
function installMedia() {
  const proto = Object.getPrototypeOf(doc.createElement("video"));
  Object.defineProperty(proto, "paused", { configurable: true, get() { return this._paused !== false; } });
  proto.play = function () { this._paused = false; this.plays = (this.plays || 0) + 1; this.dispatchEvent({ type: "play", bubbles: false, cancelBubble: false, preventDefault() {}, stopPropagation() {} }); return Promise.resolve(); };
  proto.pause = function () { if (this._paused === false) { this._paused = true; this.dispatchEvent({ type: "pause", bubbles: false, cancelBubble: false, preventDefault() {}, stopPropagation() {} }); } };
  proto.load = function () { this.loads = (this.loads || 0) + 1; };
  doc.listeners = {};
  doc.addEventListener = (ty, f) => (doc.listeners[ty] ||= []).push(f);
  doc.removeEventListener = (ty, f) => { doc.listeners[ty] = (doc.listeners[ty] || []).filter((g) => g !== f); };
  doc.visibilityState = "visible";
  globalThis.window = { listeners: {}, addEventListener(ty, f) { (this.listeners[ty] ||= []).push(f); }, removeEventListener(ty, f) { this.listeners[ty] = (this.listeners[ty] || []).filter((g) => g !== f); } };
}
const origNav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
const setNav = (n) => Object.defineProperty(globalThis, "navigator", { configurable: true, writable: true, value: n });
const tick = () => new Promise((r) => setTimeout(r, 0));

function mk(catalog = one, prep) {
  const storage = new MemStorage();
  const store = createStore({ getStorage: () => storage, now: () => clock });
  if (prep) prep(store);
  const calls = { go: [], toasts: [], sheets: [] };
  const ctx = {
    t, tm: t, store, catalog, now: () => clock, layout: () => "phone",
    go: (r) => calls.go.push(r), back: () => {}, toast: (m) => calls.toasts.push(m),
    openSheet: (name, params) => { calls.sheets.push({ name, params }); return Promise.resolve(null); },
  };
  const root = doc.createElement("section");
  doc.body.append(root);
  render(root, ctx, { name: "foryou" });
  return { root, ctx, store, calls };
}
const byName = (root, sel, name) => root.querySelectorAll(sel).find((el) => accName(el) === name);
const key = (k, target = doc.body) => fire(target, "keydown", { key: k });

test.beforeEach(() => { leave(); _forget(); doc = installDom(); installMedia(); useCopy(t); clock = NOW; setNav({}); delete globalThis.matchMedia; });
test.after(() => { leave(); if (origNav) Object.defineProperty(globalThis, "navigator", origNav); delete globalThis.window; delete globalThis.matchMedia; });

test("source: copy keys exist; no innerHTML / style= / bracket text; CSS uses tokens only", () => {
  const src = readFileSync(new URL("../ui/foryou.js", import.meta.url), "utf8");
  const keys = [...src.matchAll(/\bt\(\s*"([a-z0-9_]+)"/g)].map((m) => m[1]).concat([...src.matchAll(/"((?:foryou|cta|player)_[a-z_]+)"/g)].map((m) => m[1]));
  assert.ok(keys.length >= 15, keys.join());
  for (const k of keys) assert.equal(typeof copy[k], "string", k);
  assert.doesNotMatch(src, /\.(innerHTML|outerHTML)\b|insertAdjacentHTML/);
  assert.doesNotMatch(src, /["']style["']\s*:|setAttribute\(\s*["']style/);
  assert.doesNotMatch(src, /\[[A-Z][A-Z ]+\]/);
  const css = readFileSync(new URL("../ui/foryou.css", import.meta.url), "utf8");
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b|rgba?\(/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});

test("renders the first item: h1, one muted autoplaying video, AI chip, rail, card and pill", async () => {
  const { root } = mk();
  await tick();
  assert.equal(root.querySelector("h1").textContent, t("foryou_title"));
  const vids = doc.querySelectorAll("video");
  assert.equal(vids.length, 1);
  const v = vids[0];
  assert.equal(v.getAttribute("src"), "media/x1.mp4");
  assert.equal(v.muted, true);
  assert.ok(v.plays >= 1, "autoplay called");
  assert.equal(root.querySelectorAll(".kit-ai").length, 1);
  assert.equal(root.querySelector(".kit-ai").textContent, t("ai_badge"));
  const rail = root.querySelector("[role=\"group\"]");
  assert.equal(accName(rail), t("rail_actions_aria"));
  assert.deepEqual(rail.children.map((b) => accName(b)), [t("rail_like"), t("rail_mylist"), t("rail_episodes"), t("rail_share")]);
  assert.equal(byName(root, "button", t("rail_like")).getAttribute("aria-pressed"), "false");
  assert.equal(byName(root, "button", t("player_unmute")) !== undefined, true);
  assert.equal(root.querySelector(".fy-card__title").textContent, "ROOM 12");
  assert.equal(root.querySelector(".fy-card__meta").textContent, "Thriller · " + t("ep_label_title", { n: 1, title: "Too Late" }));
  assert.equal(accName(root.querySelector(".fy-pill")), t("foryou_watch_from", { n: 1 }));
  assert.ok(byName(root, "button", t("foryou_next_aria")));
  assert.equal(byName(root, "button", t("foryou_prev_aria")).disabled, true);
  for (const b of root.querySelectorAll("button")) assert.ok(accName(b), "every button has a name");
});

test("unmute / mute toggles the one video's sound", () => {
  const { root } = mk();
  const v = doc.querySelector("video");
  fire(byName(root, "button", t("player_unmute")), "click");
  assert.equal(v.muted, false);
  assert.ok(byName(root, "button", t("player_mute")));
});

test("ArrowDown/PageDown next, ArrowUp/PageUp previous; the same <video> moves; end card loops to the first", () => {
  const { root } = mk();
  const v = doc.querySelector("video");
  key("ArrowDown"); assert.equal(_state().item.n, 2); assert.equal(v.getAttribute("src"), "media/x2.mp4");
  key("PageDown"); assert.equal(_state().item.n, 3);
  key("PageUp"); assert.equal(_state().item.n, 2);
  key("ArrowUp"); assert.equal(_state().item.n, 1);
  key("ArrowUp"); assert.equal(_state().i, 0, "no wrap backwards");
  key("ArrowDown"); key("ArrowDown"); key("ArrowDown");
  assert.equal(_state().item.kind, "end");
  assert.equal(doc.querySelector("video") && doc.querySelector("video").isConnected ? 1 : 0, 0, "no video on the end card");
  assert.equal(v.hasAttribute("src"), false, "released on the end card");
  assert.equal(root.querySelector("h2").textContent, t("end_caught_up"));
  assert.equal(root.querySelector(".fy-end__eyebrow").textContent, t("end_eyebrow", { series: "ROOM 12", n: 3, total: 4 }));
  assert.ok(root.querySelector(".fy-end__line").textContent.startsWith("Episode 4 · "));
  assert.ok(root.querySelector(".reminder-toggle"));
  assert.equal(root.querySelectorAll(".kit-ai").length, 1, "AI chip on the end card too");
  key("ArrowDown");
  assert.equal(_state().item.n, 1); assert.equal(_state().item.kind, "episode");
  assert.equal(doc.querySelectorAll("video").length, 1);
  assert.equal(doc.querySelector("video"), v);
});

test("keys are ignored inside a dialog or text field, and with modifiers", () => {
  mk();
  const dlg = doc.createElement("div"); dlg.setAttribute("role", "dialog"); const b = doc.createElement("button"); dlg.append(b); doc.body.append(dlg);
  key("ArrowDown", b); assert.equal(_state().i, 0);
  const inp = doc.createElement("input"); doc.body.append(inp);
  key("ArrowDown", inp); assert.equal(_state().i, 0);
  fire(doc.body, "keydown", { key: "ArrowDown", ctrlKey: true }); assert.equal(_state().i, 0);
  assert.equal(key("ArrowDown").defaultPrevented, true); assert.equal(_state().i, 1);
});

test("next/previous buttons and swipe work", () => {
  const { root } = mk();
  fire(byName(root, "button", t("foryou_next_aria")), "click"); assert.equal(_state().i, 1);
  fire(byName(root, "button", t("foryou_prev_aria")), "click"); assert.equal(_state().i, 0);
  const stage = root.querySelector(".fy-stage");
  fire(stage, "pointerdown", { clientX: 100, clientY: 500 }); fire(stage, "pointerup", { clientX: 102, clientY: 300 });
  assert.equal(_state().i, 1, "swipe up = next");
  fire(stage, "pointerdown", { clientX: 100, clientY: 300 }); fire(stage, "pointerup", { clientX: 100, clientY: 320 });
  assert.equal(_state().i, 1, "short drag ignored");
});

test("Reduce Motion: instant cut (no slide class) and no auto-advance at the end", () => {
  globalThis.matchMedia = (q) => ({ matches: q === "(prefers-reduced-motion: reduce)" });
  const { root, store } = mk();
  key("ArrowDown");
  assert.equal(root.querySelector(".fy-item--from-below"), null);
  const v = _state().video; v.duration = 60; v.currentTime = 60; v.ended = true;
  fire(v, "ended");
  assert.equal(_state().i, 1, "stays");
  assert.ok(seriesView(store.get(), "room-12").finished.includes(2));
});

test("without Reduce Motion: slide class and auto-advance after markEnded", () => {
  const { root, store } = mk();
  key("ArrowDown");
  assert.ok(root.querySelector(".fy-item--from-below"));
  const v = _state().video; v.duration = 60; v.currentTime = 60; v.ended = true;
  fire(v, "ended");
  assert.ok(seriesView(store.get(), "room-12").finished.includes(2));
  assert.equal(_state().i, 2);
});

test("progress: recordPlayed on the 5 s cadence, forced on pause; leave pauses and releases", async () => {
  const { store } = mk();
  await tick();
  const v = _state().video;
  v.duration = 60; fire(v, "loadedmetadata");
  const prog = () => seriesView(store.get(), "room-12").progress[1];
  v.currentTime = 4; fire(v, "timeupdate"); assert.equal(prog(), 4);
  clock += 2000; v.currentTime = 6; fire(v, "timeupdate"); assert.equal(prog(), 4, "throttled");
  clock += 3000; v.currentTime = 9; fire(v, "timeupdate"); assert.equal(prog(), 9);
  clock += 1000; v.currentTime = 10; v.pause(); assert.equal(prog(), 10, "forced on pause");
  v.play(); v.currentTime = 12;
  leave();
  assert.equal(prog(), 12, "saved on leave");
  assert.equal(v.paused, true);
  assert.equal(v.hasAttribute("src"), false);
  assert.ok(v.loads >= 1);
  assert.equal(_state(), null);
  assert.equal((doc.listeners.keydown || []).length, 0, "key listener removed");
});

test("Like and My List toggle through the store with aria-pressed; Episodes opens the sheet", () => {
  const { root, store, calls } = mk();
  const like = byName(root, "button", t("rail_like"));
  fire(like, "click");
  assert.equal(like.getAttribute("aria-pressed"), "true");
  assert.ok(seriesView(store.get(), "room-12").likes.includes(1));
  const list = byName(root, "button", t("rail_mylist"));
  fire(list, "click");
  assert.equal(list.getAttribute("aria-pressed"), "true");
  assert.equal(seriesView(store.get(), "room-12").myList, true);
  assert.deepEqual(calls.toasts, [t("player_rail_liked", { n: 1 }), t("player_rail_added")]);
  const ep = byName(root, "button", t("rail_episodes"));
  fire(ep, "click");
  assert.equal(calls.sheets[0].name, "episodes");
  assert.equal(calls.sheets[0].params.seriesId, "room-12");
  assert.equal(calls.sheets[0].params.n, 1);
  store.toggleMyList("room-12");
  assert.equal(list.getAttribute("aria-pressed"), "false", "store changes repaint the rail");
});

test("Share: navigator.share first; no Web Share -> the share sheet; cancel does nothing", async () => {
  let shared = null;
  setNav({ share: (d) => { shared = d; return Promise.resolve(); } });
  let x = mk();
  fire(byName(x.root, "button", t("rail_share")), "click");
  await tick();
  assert.equal(shared.title, "ROOM 12");
  assert.equal(x.calls.sheets.length, 0);
  leave();
  setNav({ share: () => Promise.reject(Object.assign(new Error("x"), { name: "AbortError" })) });
  x = mk();
  fire(byName(x.root, "button", t("rail_share")), "click");
  await tick(); await tick();
  assert.equal(x.calls.sheets.length, 0, "cancel keeps quiet");
  leave();
  setNav({});
  x = mk();
  const b = byName(x.root, "button", t("rail_share"));
  fire(b, "click");
  assert.equal(x.calls.sheets[0].name, "share");
  assert.deepEqual({ ...x.calls.sheets[0].params, opener: null }, { seriesId: "room-12", n: 1, opener: null });
  assert.equal(x.calls.sheets[0].params.opener, b);
});

test("series card -> Series detail; pill -> Player (hero CTA rule when there is progress)", () => {
  let x = mk();
  fire(x.root.querySelector(".fy-card"), "click");
  fire(x.root.querySelector(".fy-pill"), "click");
  assert.deepEqual(x.calls.go, [{ name: "series", seriesId: "room-12" }, { name: "watch", seriesId: "room-12", n: 1 }]);
  assert.equal(roleOf(x.root.querySelector(".fy-card")), "link");
  leave();
  x = mk(one, (s) => s.recordPlayed("room-12", 2, 20, 60));
  assert.equal(accName(x.root.querySelector(".fy-pill")), t("cta_continue_ep", { n: 2 }));
});

test("many series: one item per series (its next episode), no end card, wraps forward", () => {
  mk(cat([room, night]));
  assert.deepEqual(_state().items.map((i) => [i.kind, i.seriesId]), [["episode", "room-12"], ["episode", "night"]]);
  key("ArrowDown"); assert.equal(_state().item.seriesId, "night");
  assert.equal(_state().video.getAttribute("src"), "media/n1.mp4");
  key("ArrowDown"); assert.equal(_state().item.seriesId, "room-12");
});

test("re-render keeps the position and the single video; nothing released -> just the h1", () => {
  const x = mk();
  key("ArrowDown");
  render(x.root, x.ctx, { name: "foryou" });
  assert.equal(_state().item.n, 2);
  assert.equal(doc.querySelectorAll("video").length, 1);
  leave();
  x.root.remove();
  const none = cat([{ ...night, episodes: [{ n: 1, title: "Soon", releaseDate: "2027-01-01" }] }]);
  const y = mk(none);
  assert.equal(y.root.querySelector("h1").textContent, t("foryou_title"));
  assert.equal(doc.querySelectorAll("video").length, 0);
});

test("hidden page pauses and saves", async () => {
  const { store } = mk();
  await tick();
  const v = _state().video; v.duration = 60; fire(v, "loadedmetadata"); v.currentTime = 7;
  doc.visibilityState = "hidden";
  for (const f of doc.listeners.visibilitychange) f({});
  assert.equal(v.paused, true);
  assert.equal(seriesView(store.get(), "room-12").progress[1], 7);
});
