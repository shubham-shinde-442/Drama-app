// W2-11 Home > New (spec 2.5, board New.dc.html): Coming soon rows + reminder toggles, New releases cards, empty states.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installDom, accName, roleOf } from "./dom-stub.mjs";
import { MemStorage } from "./helpers.mjs";
import { createStore } from "../core/store.js";
import { useCopy } from "../ui/kit.js";
import { render, formatRelease } from "../ui/newtab.js";

const copy = JSON.parse(readFileSync(new URL("../data/copy.json", import.meta.url), "utf8"));
const t = (k, vars) => { let s = copy[k] ?? k; for (const [a, b] of Object.entries(vars || {})) s = s.split(`{${a}}`).join(String(b)); return s; };
const NOW = Date.UTC(2026, 11, 5, 9, 30, 0);
const ROOM = (over = {}) => ({ id: "room-12", title: "ROOM 12", episodes: [
  { n: 1, title: "Too Late", video: "media/ep1.mp4", poster: "media/p1.jpg", releaseDate: "2026-10-01" },
  { n: 2, title: "Say Your Side", video: "media/ep2.mp4", poster: "media/p2.jpg", releaseDate: "2026-10-20" },
  { n: 3, title: "The Key", video: "media/ep3.mp4", poster: "media/p3.jpg", releaseDate: "2026-11-25" },
  { n: 4, title: "Coming soon", releaseDate: "2026-12-20" },
  { n: 5, title: "Coming soon" },
  { n: 6 },
], ...over });
const CATALOG = { app: { name: "DramaClips" }, series: [ROOM()] };

let doc;
test.beforeEach(() => { doc = installDom(); doc.documentElement.setAttribute("lang", "en"); useCopy(t); });

function mount(catalog = CATALOG, storage = new MemStorage()) {
  const store = createStore({ getStorage: () => storage, now: () => NOW });
  const toasts = [];
  const ctx = { t, tm: t, store, catalog, now: () => NOW, toast: (m) => toasts.push(m), go() {}, back() {}, openSheet() {}, layout: () => "phone" };
  const root = doc.createElement("section");
  doc.body.append(root);
  render(root, ctx, { name: "new" });
  return { root, store, storage, toasts, ctx };
}
const texts = (el) => (el.nodeType === 3 || el.data !== undefined ? [el.data] : el.childNodes.flatMap(texts));

test("source: copy keys exist; no innerHTML, style attributes, bracket text or English literals", () => {
  const src = readFileSync(new URL("../ui/newtab.js", import.meta.url), "utf8");
  const keys = [...src.matchAll(/tr\("([a-z_]+)"/g)].map((m) => m[1]);
  assert.ok(keys.length >= 6, keys.join());
  for (const k of keys) assert.equal(typeof copy[k], "string", k);
  const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(code, /\.(innerHTML|outerHTML)\b|insertAdjacentHTML|style:/);
  assert.doesNotMatch(code, /Coming soon|Date to be|New releases|Remind|No series|"EP |\[[A-Z]/);
  const css = readFileSync(new URL("../ui/newtab.css", import.meta.url), "utf8");
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ""), /#[0-9a-fA-F]{3,8}\b|rgba?\(/, "tokens only");
});

test("two labelled sections in board order: Coming soon, then New releases", () => {
  const { root } = mount();
  const secs = root.querySelectorAll("section");
  assert.equal(secs.length, 2);
  assert.deepEqual(secs.map((s) => roleOf(s)), ["region", "region"]);
  assert.deepEqual(secs.map((s) => accName(s)), ["Coming soon", "New releases"]);
  assert.deepEqual(root.querySelectorAll("h2").map((x) => x.textContent), [copy.new_coming_soon, copy.shelf_new_releases]);
});

test("Coming soon: exactly the unreleased episodes in order; date or 'Date to be announced'; EP n + tag", () => {
  const { root } = mount();
  const rows = root.querySelectorAll(".newtab-soon__item");
  assert.deepEqual(rows.map((r) => r.querySelector(".newtab-soon__ep").textContent), ["EP 4", "EP 5", "EP 6"]);
  assert.ok(rows.every((r) => roleOf(r) === "listitem"));
  const dated = rows[0].querySelector("time");
  assert.equal(dated.getAttribute("datetime"), "2026-12-20");
  assert.equal(dated.textContent, "Dec 20");
  for (const r of rows.slice(1)) {
    assert.equal(r.querySelector("time"), null);
    assert.equal(r.querySelector(".newtab-soon__date").textContent, "Date to be announced");
  }
  for (const r of rows) {
    assert.equal(r.querySelector(".newtab-soon__series").textContent, "ROOM 12");
    assert.equal(r.querySelector(".newtab-soon__tag").textContent, copy.new_coming_soon);
  }
});

test("reminder toggles: button, aria-pressed, board names; turning one on persists across a restart", () => {
  const storage = new MemStorage();
  const first = mount(CATALOG, storage);
  const bs = first.root.querySelectorAll(".reminder-toggle");
  assert.equal(bs.length, 3);
  assert.deepEqual(bs.map((b) => [roleOf(b), b.getAttribute("aria-pressed"), accName(b)]), [
    ["button", "false", "Remind me about episode 4"], ["button", "false", "Remind me about episode 5"], ["button", "false", "Remind me about episode 6"]]);
  bs[1].click(); // no date: saved on device, no calendar file
  assert.equal(bs[1].getAttribute("aria-pressed"), "true");
  assert.equal(accName(bs[1]), "Reminder set for episode 5");
  assert.equal(bs[1].querySelector(".kit-toggle__label").textContent, copy.remind_set);
  assert.deepEqual(first.toasts, [copy.remind_set]);
  assert.deepEqual(first.store.get().reminders.map(({ seriesId, n }) => ({ seriesId, n })), [{ seriesId: "room-12", n: 5 }]);
  doc = installDom(); useCopy(t);
  const again = mount(CATALOG, storage); // restart: new store over the same storage
  const pressed = again.root.querySelectorAll(".reminder-toggle").map((b) => b.getAttribute("aria-pressed"));
  assert.deepEqual(pressed, ["false", "true", "false"]);
});

test("New releases: released episodes newest first, one link each to the Player, AI chip on each, New tag by 30-day rule", () => {
  const { root } = mount();
  const links = root.querySelectorAll(".newtab-rel__card");
  assert.deepEqual(links.map((a) => roleOf(a)), ["link", "link", "link"]);
  assert.deepEqual(links.map((a) => a.getAttribute("href")), ["#/watch/room-12/3", "#/watch/room-12/2", "#/watch/room-12/1"]);
  assert.deepEqual(links.map((a) => accName(a)), ["EP 3 · The Key, ROOM 12, New", "EP 2 · Say Your Side, ROOM 12", "EP 1 · Too Late, ROOM 12"]);
  assert.deepEqual(links.map((a) => a.querySelector(".newtab-rel__title").textContent), ["EP 3 · The Key", "EP 2 · Say Your Side", "EP 1 · Too Late"]);
  for (const a of links) {
    assert.equal(a.querySelector(".kit-ai").textContent, copy.tag_ai);
    assert.equal(a.querySelector("img").getAttribute("alt"), "", "decorative: the link carries the name");
  }
  assert.deepEqual(links.map((a) => (a.querySelector(".kit-tag") || { textContent: null }).textContent), [copy.tag_new, null, null]);
});

test("empty sections are not rendered; both empty -> 'No series yet.'", () => {
  const allOut = { series: [ROOM({ episodes: ROOM().episodes.slice(0, 3) })] };
  let { root } = mount(allOut);
  assert.deepEqual(root.querySelectorAll("h2").map((x) => x.textContent), [copy.shelf_new_releases]);
  assert.equal(root.querySelector(".reminder-toggle"), null);
  const noneOut = { series: [ROOM({ episodes: ROOM().episodes.slice(3) })] };
  ({ root } = mount(noneOut));
  assert.deepEqual(root.querySelectorAll("h2").map((x) => x.textContent), [copy.new_coming_soon]);
  ({ root } = mount({ series: [] }));
  assert.equal(root.querySelectorAll("section").length, 0);
  assert.equal(root.textContent, copy.home_empty_series);
});

test("every rendered string comes from copy, the catalog or the date formatter; no bracket text", () => {
  const { root } = mount();
  const allowed = new Set([copy.new_coming_soon, copy.shelf_new_releases, copy.new_date_tba, copy.remind_me, copy.tag_ai, copy.tag_new,
    "ROOM 12", "Dec 20", ...[4, 5, 6].map((n) => t("ep_short_n", { n })),
    ...[[1, "Too Late"], [2, "Say Your Side"], [3, "The Key"]].map(([n, title]) => t("ep_short", { n, title }))]);
  for (const s of texts(root).filter((x) => x.trim())) {
    assert.ok(allowed.has(s), `unexpected text: ${s}`);
    assert.doesNotMatch(s, /\[[A-Z]/);
  }
});

test("formatRelease: date-only is a UTC calendar day; other years show the year; bad input -> ''", () => {
  assert.equal(formatRelease("2026-12-20", Date.UTC(2026, 11, 20), NOW, "en"), "Dec 20");
  assert.equal(formatRelease("2027-01-03", Date.UTC(2027, 0, 3), NOW, "en"), "Jan 3, 2027");
  assert.equal(formatRelease("2026-12-20", NaN, NOW, "en"), "");
});
