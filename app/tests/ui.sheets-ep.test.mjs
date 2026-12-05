// W2-18: Episodes sheet (spec 2.13) and Playback sheet (spec 2.16) with the fake DOM.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installDom, fire, accName, roleOf } from "./dom-stub.mjs";
import * as kit from "../ui/kit.js";
import * as episodes from "../ui/episodes.js";
import * as playback from "../ui/playback.js";
import { defaultDevice } from "../core/device.js";
import { setSetting } from "../core/deviceActions.js";

const copy = JSON.parse(readFileSync(new URL("../data/copy.json", import.meta.url), "utf8"));
const catalogFile = JSON.parse(readFileSync(new URL("../data/catalog.json", import.meta.url), "utf8"));
// Keys proposed to the manager (Needs-manager); used only when copy.json does not have them yet.
const PROPOSED = { speed_value: "{speed}x", lang_en: "English", sheet_range_tab: "{from}–{to}" };
const makeT = (c) => (k, vars) => { let s = Object.prototype.hasOwnProperty.call(c, k) ? c[k] : k; for (const [a, b] of Object.entries(vars || {})) s = s.split(`{${a}}`).join(String(b)); return s; };
const COPY = { ...PROPOSED, ...copy };
const t = makeT(COPY);
const copyValues = new Set(Object.values(COPY));

let doc;
test.beforeEach(() => { doc = installDom(); kit.useCopy(t); });

function makeStore(state = defaultDevice()) {
  let s = state;
  return { get: () => s, setSetting: (k, v) => { s = setSetting(s, k, v); }, calls: [] };
}
function makeCtx({ catalog = catalogFile, store = makeStore(), tt = t } = {}) {
  const log = { toasts: [], go: [] };
  return { log, ctx: { t: tt, tm: tt, store, catalog, now: () => Date.parse("2026-12-05T12:00:00Z"), toast: (m) => log.toasts.push(m), go: (r) => log.go.push(r), back() {}, openSheet() {}, layout: () => "phone" } };
}
function mount() { const root = doc.createElement("div"); root.id = "sheets"; doc.body.append(root); return root; }
const bigCatalog = (n, released) => ({
  schema: 3, app: { name: "x" }, shelves: [], featured: [], ranking: [],
  series: [{ id: "big", title: "BIG", genres: ["Drama"], poster: "media/p.jpg", monetization: "off",
    episodes: Array.from({ length: n }, (_, i) => (i < released ? { n: i + 1, title: "T" + (i + 1), video: `media/e${i + 1}.mp4` } : { n: i + 1, title: "Coming soon" })) }],
});
/** every visible text node (not inside aria-hidden=false parts only) must be a copy value, a number, or a series/episode title */
function textsOf(el, out = []) {
  for (const c of el.childNodes) { if (c.data !== undefined) { if (c.data.trim()) out.push(c.data.trim()); } else textsOf(c, out); }
  return out;
}

// ---------------- Episodes sheet ----------------
test("episodes: dialog labelled by the series title, focus on title, close name from copy", () => {
  const root = mount(), { ctx } = makeCtx();
  const sh = episodes.render(root, ctx, { seriesId: "room-12", n: 2, inertEls: [] });
  const dlg = root.querySelector('[role="dialog"]');
  assert.equal(dlg.getAttribute("aria-modal"), "true");
  assert.equal(accName(dlg), "ROOM 12");
  assert.equal(doc.activeElement, sh.title);
  assert.ok(root.querySelector(`[aria-label="${copy.sheet_episodes_close_aria}"]`));
  assert.ok(textsOf(dlg).includes("Thriller · 3 of 6 episodes out"));
  assert.ok(textsOf(dlg).includes(copy.ai_badge_series));
  assert.ok(root.querySelector(".kit-ai"), "AI chip on the poster");
});

test("episodes: tile count = catalog, names say number + state, playing has aria-current", () => {
  const root = mount(), store = makeStore({ ...defaultDevice() });
  const { ctx } = makeCtx({ store });
  episodes.render(root, ctx, { seriesId: "room-12", n: 2, inertEls: [] });
  const tiles = root.querySelectorAll(".kit-tile");
  assert.equal(tiles.length, catalogFile.series[0].episodes.length);
  assert.equal(accName(tiles[1]), "Episode 2, Say Your Side, playing now");
  assert.equal(tiles[1].getAttribute("aria-current"), "true");
  assert.equal(accName(tiles[0]), t("tile_aria", { n: 1 }));
  assert.equal(accName(tiles[3]), "Episode 4, coming soon");
  assert.ok(tiles[3].querySelector(".ep-tile__soon"), "Soon text, not colour alone");
  assert.equal(root.querySelector("h3").textContent, "Episodes 1–6");
  assert.equal(root.querySelector('[role="tablist"]'), null, "no range tabs at 6 episodes");
  const legend = textsOf(root.querySelector(".ep-legend"));
  assert.deepEqual(legend, [copy.legend_watched, copy.legend_playing, copy.legend_soon]);
});

test("episodes: watched tile name from copy", () => {
  const root = mount();
  const st = defaultDevice();
  const store = makeStore({ ...st, series: { "room-12": { last: null, progress: {}, finished: [1], unlocked: [] } } });
  const { ctx } = makeCtx({ store });
  episodes.render(root, ctx, { seriesId: "room-12", n: 2, inertEls: [] });
  const name = accName(root.querySelectorAll(".kit-tile")[0]);
  assert.equal(name, t("tile_watched_aria", { n: 1 }));
  assert.ok(root.querySelectorAll(".kit-tile")[0].querySelector("svg"), "check mark shape");
});

test("episodes: tap released tile closes and plays; soon tile toasts and stays open", () => {
  const root = mount(), { ctx, log } = makeCtx();
  const sh = episodes.render(root, ctx, { seriesId: "room-12", n: 2, inertEls: [] });
  root.querySelectorAll(".kit-tile")[3].click();
  assert.deepEqual(log.toasts, [copy.toast_soon]);
  assert.equal(sh.isOpen(), true);
  root.querySelectorAll(".kit-tile")[2].click();
  assert.equal(sh.isOpen(), false);
  assert.deepEqual(log.go, [{ name: "watch", seriesId: "room-12", n: 3 }]);
  assert.equal(root.querySelector('[role="dialog"]'), null, "removed from #sheets");
});

test("episodes: > 25 episodes -> range tabs, current range selected, switching re-renders tiles", () => {
  const root = mount(), { ctx } = makeCtx({ catalog: bigCatalog(60, 52) });
  episodes.render(root, ctx, { seriesId: "big", n: 33, inertEls: [] });
  const list = root.querySelector('[role="tablist"]');
  assert.equal(accName(list), copy.sheet_ranges_aria);
  const tabs = list.querySelectorAll('[role="tab"]');
  assert.deepEqual(tabs.map((b) => b.textContent), ["1–25", "26–50", "51–60"].map((x) => t("sheet_range_tab", { from: x.split("–")[0], to: x.split("–")[1] })));
  assert.equal(tabs[1].getAttribute("aria-selected"), "true");
  assert.ok(textsOf(root).includes("60 episodes · 52 out"));
  const panel = root.querySelector('[role="tabpanel"]');
  assert.equal(panel.getAttribute("aria-labelledby"), tabs[1].id);
  assert.equal(root.querySelectorAll(".kit-tile").length, 25);
  assert.equal(accName(root.querySelector('[aria-current="true"]')), "Episode 33, T33, playing now");
  tabs[2].click();
  assert.equal(root.querySelectorAll(".kit-tile").length, 10);
  assert.equal(root.querySelector("h3").textContent, "Episodes 51–60");
  assert.equal(panel.getAttribute("aria-labelledby"), tabs[2].id);
  fire(tabs[2], "keydown", { key: "Home" });
  assert.equal(root.querySelectorAll(".kit-tile").length, 25);
  assert.equal(root.querySelector("h3").textContent, "Episodes 1–25");
});

test("episodes: exactly 25 -> no tabs; range tab falls back to copy when sheet_range_tab is missing", () => {
  const root = mount(), { ctx } = makeCtx({ catalog: bigCatalog(25, 25) });
  episodes.render(root, ctx, { seriesId: "big", n: 1, inertEls: [] });
  assert.equal(root.querySelector('[role="tablist"]'), null);
  assert.equal(root.querySelectorAll(".kit-tile").length, 25);
  const bare = makeT(copy);
  assert.equal(episodes.rangeLabel(bare, { from: 1, to: 25 }), copy.sheet_range_tab ? "1–25" : "Episodes 1–25");
});

test("episodes: unknown series -> no sheet", () => {
  const root = mount(), { ctx } = makeCtx();
  assert.equal(episodes.render(root, ctx, { seriesId: "nope", inertEls: [] }), null);
  assert.equal(root.children.length, 0);
});

// ---------------- Playback sheet ----------------
test("playback: title, two labelled radio groups, role=radio + aria-checked, ✓ aria-hidden", () => {
  const root = mount(), { ctx } = makeCtx();
  const sh = playback.render(root, ctx, { inertEls: [] });
  assert.equal(accName(root.querySelector('[role="dialog"]')), copy.playback_title);
  assert.equal(doc.activeElement, sh.title);
  assert.ok(root.querySelector(`[aria-label="${copy.close}"]`));
  const groups = root.querySelectorAll('[role="radiogroup"]');
  assert.deepEqual(groups.map(accName), [copy.playback_speed, copy.playback_captions]);
  const speed = groups[0].querySelectorAll('[role="radio"]');
  assert.deepEqual(speed.map(accName), ["0.75x", "1.0x", "1.25x", "1.5x"]);
  assert.deepEqual(speed.map((b) => b.getAttribute("aria-checked")), ["false", "true", "false", "false"]);
  for (const b of speed) assert.equal(roleOf(b), "radio");
  assert.equal(speed[1].querySelector("svg").getAttribute("aria-hidden"), "true");
  const cc = groups[1].querySelectorAll('[role="radio"]');
  assert.deepEqual(cc.map(accName), [copy.captions_off, "English"]);
  assert.equal(cc[1].getAttribute("aria-checked"), "true");
});

test("playback: choices save speed / captions / captionLang at once", () => {
  const root = mount(), store = makeStore(), { ctx } = makeCtx({ store });
  playback.render(root, ctx, { inertEls: [] });
  const [sp, cc] = root.querySelectorAll('[role="radiogroup"]');
  sp.querySelectorAll('[role="radio"]')[3].click();
  assert.equal(store.get().settings.speed, 1.5);
  fire(sp.querySelectorAll('[role="radio"]')[3], "keydown", { key: "ArrowLeft" });
  assert.equal(store.get().settings.speed, 1.25);
  assert.equal(doc.activeElement, sp.querySelectorAll('[role="radio"]')[2]);
  cc.querySelectorAll('[role="radio"]')[0].click();
  assert.equal(store.get().settings.captions, false);
  cc.querySelectorAll('[role="radio"]')[1].click();
  assert.equal(store.get().settings.captions, true);
  assert.equal(store.get().settings.captionLang, "en");
});

test("playback: opens on the saved values (speed survives restart = read from settings)", () => {
  let s = setSetting(defaultDevice(), "speed", 0.75); s = setSetting(s, "captions", false);
  const root = mount(), { ctx } = makeCtx({ store: makeStore(s) });
  playback.render(root, ctx, { inertEls: [] });
  const [sp, cc] = root.querySelectorAll('[role="radiogroup"]');
  assert.equal(sp.querySelectorAll('[role="radio"]')[0].getAttribute("aria-checked"), "true");
  assert.equal(sp.querySelectorAll('[role="radio"]')[0].getAttribute("tabindex"), "0");
  assert.equal(cc.querySelectorAll('[role="radio"]')[0].getAttribute("aria-checked"), "true");
});

test("playback: a language without a name in copy is never drawn (no [LANGUAGE 2])", () => {
  const root = mount(), { ctx } = makeCtx({ tt: (k, v) => (k === "lang_en" ? "lang_en" : t(k, v)) });
  playback.render(root, ctx, { inertEls: [] });
  const cc = root.querySelectorAll('[role="radiogroup"]')[1].querySelectorAll('[role="radio"]');
  assert.deepEqual(cc.map(accName), [copy.captions_off]);
  for (const s of textsOf(root)) assert.doesNotMatch(s, /\[[A-Z]/);
});

// ---------------- shared ----------------
test("rendered text comes from copy (or titles / numbers); no bracket text", () => {
  const root = mount(), { ctx } = makeCtx();
  episodes.render(root, ctx, { seriesId: "room-12", n: 2, inertEls: [] });
  playback.render(root, ctx, { inertEls: [] });
  const titles = new Set(["ROOM 12", "Thriller · 3 of 6 episodes out", "Episodes 1–6", "0.75x", "1.0x", "1.25x", "1.5x"]);
  for (const s of textsOf(root)) {
    assert.doesNotMatch(s, /\[[A-Z]/, s);
    assert.ok(copyValues.has(s) || titles.has(s) || /^\d+$/.test(s), `not from copy: ${s}`);
  }
});

test("sources: no innerHTML, no style= attribute, no hex colours in css", () => {
  for (const f of ["../ui/episodes.js", "../ui/playback.js"]) {
    const src = readFileSync(new URL(f, import.meta.url), "utf8");
    assert.doesNotMatch(src, /innerHTML|outerHTML|insertAdjacentHTML/);
    assert.doesNotMatch(src, /setAttribute\(\s*["']style["']|style=/);
  }
  const css = readFileSync(new URL("../ui/sheets-ep.css", import.meta.url), "utf8");
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b/);
});
