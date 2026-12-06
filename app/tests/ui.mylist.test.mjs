// W2-20: My List (spec 2.17) screen and desktop side sheet with the fake DOM.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installDom, fire, accName } from "./dom-stub.mjs";
import * as kit from "../ui/kit.js";
import * as mylist from "../ui/mylist.js";
import { defaultDevice } from "../core/device.js";
import { toggleMyList, toggleLike, recordPlayed, markEnded } from "../core/deviceActions.js";

const copy = JSON.parse(readFileSync(new URL("../data/copy.json", import.meta.url), "utf8"));
const catalog = JSON.parse(readFileSync(new URL("../data/catalog.json", import.meta.url), "utf8"));
const t = (k, vars) => { let s = Object.prototype.hasOwnProperty.call(copy, k) ? copy[k] : k; for (const [a, b] of Object.entries(vars || {})) s = s.split(`{${a}}`).join(String(b)); return s; };
const NOW = Date.parse("2026-12-05T12:00:00Z");
const HOUR = 3600 * 1000;

let doc;
test.beforeEach(() => { doc = installDom(); kit.useCopy(t); mylist.leave(); });

function makeStore(state) {
  let s = state; const subs = new Set();
  return { get: () => s, update(fn) { s = fn(s); for (const f of [...subs]) f(s); return s; }, subscribe(f) { subs.add(f); return () => subs.delete(f); }, subs };
}
function makeCtx(store) {
  const log = { toasts: [], back: 0 };
  return { log, ctx: { t, tm: t, store, catalog, now: () => NOW, go() {}, back: () => { log.back++; }, openSheet() {},
    toast: (msg, opts = {}) => log.toasts.push({ msg, opts }), layout: () => "phone" } };
}
function mount(id = "scr-mylist") { const root = doc.createElement("section"); root.id = id; doc.body.append(root); return root; }
const full = () => {
  let s = defaultDevice();
  s = toggleMyList(s, "room-12");
  s = toggleLike(s, "room-12", 1, NOW); s = toggleLike(s, "room-12", 2, NOW); // likes: [2, 1]
  s = markEnded(s, "room-12", 1, 69, NOW - 30 * HOUR);
  s = recordPlayed(s, "room-12", 2, 19, 69, NOW - HOUR);
  return s;
};
function textsOf(el, out = []) {
  for (const c of el.childNodes) { if (c.data !== undefined) { if (c.data.trim()) out.push(c.data.trim()); } else if (c.getAttribute("aria-hidden") !== "true") textsOf(c, out); }
  return out;
}
const tab = (root, key) => root.querySelectorAll('[role="tab"]').find((b) => accName(b) === copy[key]);
const visiblePanel = (root) => root.querySelectorAll('[role="tabpanel"]').find((p) => !p.hidden);

test("screen: h1, tablist with 3 tabs from copy, Following selected, panels labelled by their tab", () => {
  const root = mount(); const { ctx } = makeCtx(makeStore(full()));
  mylist.render(root, ctx, { name: "mylist" });
  assert.equal(root.querySelector("h1").textContent, copy.mylist_title);
  const list = root.querySelector('[role="tablist"]');
  assert.equal(accName(list), copy.mylist_sections_aria);
  const tabs = root.querySelectorAll('[role="tab"]');
  assert.deepEqual(tabs.map(accName), [copy.mylist_following, copy.mylist_liked, copy.mylist_history]);
  assert.deepEqual(tabs.map((b) => b.getAttribute("aria-selected")), ["true", "false", "false"]);
  const panels = root.querySelectorAll('[role="tabpanel"]');
  assert.equal(panels.length, 3);
  panels.forEach((p, i) => assert.equal(p.getAttribute("aria-labelledby"), tabs[i].id));
  assert.deepEqual(panels.map((p) => p.hidden), [false, true, true]);
});

test("following: row link to detail, AI chip, genre, progress line + bar, Continue CTA", () => {
  const root = mount(); const { ctx } = makeCtx(makeStore(full()));
  mylist.render(root, ctx, {});
  const p = visiblePanel(root);
  const link = p.querySelector(".ml-row__link");
  assert.equal(link.getAttribute("href"), "#/series/room-12");
  assert.ok(link.querySelector(".kit-ai"), "AI chip on the poster");
  const texts = textsOf(link);
  assert.ok(texts.includes("ROOM 12") && texts.includes("Thriller"));
  assert.ok(texts.includes(t("mylist_row_progress", { n: 2, total: 6, time: "0:19" })));
  const bar = p.querySelector('[role="progressbar"]');
  assert.equal(accName(bar), t("player_progress_aria", { n: 2 }));
  assert.equal(bar.getAttribute("aria-valuenow"), "28"); // round(19 / 69 * 100) from the real history duration
  const cta = p.querySelector(".ml-cta");
  assert.equal(accName(cta), t("cta_continue_ep", { n: 2 }));
  assert.equal(cta.getAttribute("href"), "#/watch/room-12/2");
});

test("following: Edit -> Done, remove button, removal + toast Undo restores in place", () => {
  const store = makeStore(full()); const root = mount(); const { ctx, log } = makeCtx(store);
  mylist.render(root, ctx, {});
  const edit = root.querySelectorAll(".ml-action").find((b) => !b.hidden);
  assert.equal(edit.textContent, copy.mylist_edit);
  assert.equal(root.querySelector(".ml-remove"), null, "no remove button outside edit mode");
  fire(edit, "click");
  assert.equal(edit.textContent, copy.mylist_done);
  const rm = root.querySelector(".ml-remove");
  assert.equal(accName(rm), t("mylist_remove_aria", { series: "ROOM 12" }));
  fire(rm, "click");
  assert.deepEqual(store.get().myList, []);
  assert.equal(log.toasts[0].msg, copy.toast_removed_mylist);
  assert.equal(log.toasts[0].opts.action.label, copy.toast_undo);
  assert.equal(textsOf(visiblePanel(root)).includes(copy.mylist_empty_title), true, "empty state after the last removal");
  assert.ok(edit.hidden, "Edit hidden on an empty list");
  log.toasts[0].opts.action.onAction();
  assert.deepEqual(store.get().myList, ["room-12"]);
  assert.ok(visiblePanel(root).querySelector(".ml-row__link"), "row back after Undo");
});

test("following empty (D-listempty): h2, line, Browse series -> Home", () => {
  const root = mount(); const { ctx } = makeCtx(makeStore(defaultDevice()));
  mylist.render(root, ctx, {});
  const p = visiblePanel(root);
  assert.equal(p.querySelector("h2").textContent, copy.mylist_empty_title);
  assert.deepEqual(textsOf(p), [copy.mylist_empty_title, copy.mylist_empty_line, copy.browse_series]);
  assert.equal(p.querySelector("a").getAttribute("href"), "#/");
});

test("liked (D-liked): rows newest first, Unlike button (no aria-pressed), Undo restores at its index", () => {
  const store = makeStore(full()); const root = mount(); const { ctx, log } = makeCtx(store);
  mylist.render(root, ctx, {});
  fire(tab(root, "mylist_liked"), "click");
  assert.equal(tab(root, "mylist_liked").getAttribute("aria-selected"), "true");
  assert.ok(root.querySelectorAll(".ml-action").every((b) => b.hidden), "no header action on Liked");
  const p = visiblePanel(root);
  const links = p.querySelectorAll(".ml-row__link");
  assert.deepEqual(links.map((a) => a.querySelector(".ml-row__title").textContent), ["Episode 2 · Say Your Side", "Episode 1 · Too Late"]);
  assert.equal(links[0].getAttribute("href"), "#/watch/room-12/2");
  assert.ok(links[0].querySelector(".kit-ai"));
  const btns = p.querySelectorAll(".ml-unlike");
  assert.deepEqual(btns.map(accName), [t("liked_unlike_aria", { n: 2 }), t("liked_unlike_aria", { n: 1 })]);
  assert.equal(btns[0].getAttribute("aria-pressed"), null);
  fire(btns[0], "click");
  assert.deepEqual(store.get().likes, [{ seriesId: "room-12", n: 1 }]);
  assert.equal(log.toasts[0].msg, copy.toast_like_removed);
  log.toasts[0].opts.action.onAction();
  assert.deepEqual(store.get().likes.map((l) => l.n), [2, 1], "restored in place");
});

test("liked empty: h2 + Browse series", () => {
  const root = mount(); const { ctx } = makeCtx(makeStore(defaultDevice()));
  mylist.render(root, ctx, {});
  fire(tab(root, "mylist_liked"), "click");
  assert.deepEqual(textsOf(visiblePanel(root)), [copy.liked_empty_title, copy.browse_series]);
});

test("history (D-history): Today / Yesterday groups, stopped line + percent bar, Watched, Clear + Undo", () => {
  const store = makeStore(full()); const root = mount(); const { ctx, log } = makeCtx(store);
  mylist.render(root, ctx, {});
  fire(tab(root, "mylist_history"), "click");
  const p = visiblePanel(root);
  const tz = -new Date(NOW).getTimezoneOffset();
  const heads = p.querySelectorAll("h2").map((x) => x.textContent);
  assert.equal(heads[0], copy.history_today);
  if (Math.abs(tz) <= 6 * 60) assert.equal(heads[1], copy.history_yesterday); // 30 h ago is yesterday for offsets near UTC
  const rows = p.querySelectorAll(".ml-row__link");
  assert.equal(rows[0].getAttribute("href"), "#/watch/room-12/2");
  assert.ok(textsOf(rows[0]).includes(t("history_stopped", { series: "ROOM 12", pos: "0:19", dur: "1:09" })));
  assert.equal(accName(rows[0].querySelector('[role="progressbar"]')), t("history_percent_aria", { p: 28 }));
  assert.ok(textsOf(rows[1]).includes(copy.history_watched));
  assert.equal(rows[1].querySelector('[role="progressbar"]'), null);
  const clear = root.querySelectorAll(".ml-action").find((b) => !b.hidden);
  assert.equal(clear.textContent, copy.history_clear);
  fire(clear, "click");
  assert.equal(store.get().history.length, 0);
  assert.equal(log.toasts[0].msg, copy.toast_history_cleared);
  assert.deepEqual(textsOf(visiblePanel(root)), [copy.history_empty_title, copy.browse_series]);
  assert.ok(clear.hidden);
  log.toasts[0].opts.action.onAction();
  assert.equal(store.get().history.length, 2);
});

test("segment is kept across leave and render, arrow keys move between tabs", () => {
  const root = mount(); const { ctx } = makeCtx(makeStore(full()));
  mylist.render(root, ctx, {});
  fire(tab(root, "mylist_following"), "keydown", { key: "ArrowRight" });
  assert.equal(tab(root, "mylist_liked").getAttribute("aria-selected"), "true");
  assert.equal(doc.activeElement, tab(root, "mylist_liked"));
  mylist.leave();
  mylist.render(root, ctx, {});
  assert.equal(tab(root, "mylist_liked").getAttribute("aria-selected"), "true");
  fire(tab(root, "mylist_liked"), "keydown", { key: "Home" });
});

test("leave() unsubscribes from the store", () => {
  const store = makeStore(full()); const root = mount(); const { ctx } = makeCtx(store);
  mylist.render(root, ctx, {});
  assert.equal(store.subs.size, 1);
  mylist.render(root, ctx, {});
  assert.equal(store.subs.size, 1, "re-render does not leak a subscription");
  mylist.leave();
  assert.equal(store.subs.size, 0);
});

test("desktop side sheet (G-weblibrary): dialog, title, close name, footer links, viewer close -> back()", () => {
  const sheets = mount("sheets"); const store = makeStore(full()); const { ctx, log } = makeCtx(store);
  const hd = mylist.render(sheets, ctx, { name: "mylist", side: true, inertEls: [] });
  const dlg = sheets.querySelector('[role="dialog"]');
  assert.equal(dlg.getAttribute("aria-modal"), "true");
  assert.ok(dlg.classList.contains("kit-sheet--side"));
  assert.equal(accName(dlg), copy.mylist_title);
  assert.ok(sheets.querySelector(`[aria-label="${copy.library_close}"]`));
  assert.equal(accName(sheets.querySelector('[role="tablist"]')), copy.mylist_sections_aria);
  assert.ok(dlg.querySelector(".ml-cta"), "Continue button in the sheet");
  const foot = dlg.querySelectorAll(".ml-footer__link");
  assert.deepEqual(foot.map((a) => a.textContent), [copy.profile_settings, copy.about_title, copy.me_terms, copy.me_privacy]);
  assert.deepEqual(foot.map((a) => a.getAttribute("href")), ["#/me/settings", "#/me/about", "#/terms", "#/privacy"]);
  assert.equal(dlg.querySelector("h1"), null, "the sheet title is the heading");
  assert.equal(hd.isOpen(), true);
  fire(sheets.querySelector(".kit-sheet__close"), "click");
  assert.equal(log.back, 1, "viewer close goes back");
  assert.equal(sheets.querySelector('[role="dialog"]'), null, "sheet removed");
  assert.equal(store.subs.size, 0);
});

test("desktop side sheet: shell close(false) on a route change does not call back()", () => {
  const sheets = mount("sheets"); const { ctx, log } = makeCtx(makeStore(full()));
  const hd = mylist.render(sheets, ctx, { name: "mylist", side: true, inertEls: [] });
  hd.close(false);
  assert.equal(log.back, 0);
  assert.equal(hd.isOpen(), false);
});

test("every rendered text comes from copy or catalog data; no bracket text", () => {
  const root = mount(); const { ctx } = makeCtx(makeStore(full()));
  mylist.render(root, ctx, {});
  const allowed = new Set([...Object.values(copy), "ROOM 12", "Thriller"]);
  const dynamic = (s) => /^(EP \d+ of \d+ · \d+:\d\d watched|Episode \d+ · .+|ROOM 12 · stopped at .+|Continue Episode \d+|Play Episode \d+)$/.test(s);
  for (const id of ["mylist_following", "mylist_liked", "mylist_history"]) {
    fire(tab(root, id), "click");
    for (const s of textsOf(root.querySelector(".ml"))) {
      if (/^[A-Z][a-z]{2}, /.test(s)) continue; // locale date heading
      assert.ok(allowed.has(s) || dynamic(s), `unexpected text: ${s}`);
      assert.ok(!/\[[A-Z]/.test(s), `bracket text: ${s}`);
    }
  }
});
