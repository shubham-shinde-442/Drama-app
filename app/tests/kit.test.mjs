import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installDom, fire, accName, roleOf } from "./dom-stub.mjs";
import * as kit from "../ui/kit.js";

const copy = JSON.parse(readFileSync(new URL("../data/copy.json", import.meta.url), "utf8"));
const t = (k, vars) => { let s = copy[k] ?? k; for (const [a, b] of Object.entries(vars || {})) s = s.split(`{${a}}`).join(String(b)); return s; };
let doc;
test.beforeEach(() => { doc = installDom(); kit.useCopy(t); });

test("copy keys the kit resolves all exist in copy.json", () => {
  const src = readFileSync(new URL("../ui/kit.js", import.meta.url), "utf8");
  const keys = [...src.matchAll(/"((?:tag|tile|shelf|ai)_[a-z_]+|loading)"/g)].map((m) => m[1]);
  assert.ok(keys.length >= 9);
  for (const k of keys) assert.equal(typeof copy[k], "string", k);
});
test("kit source: no innerHTML, no style= attribute; h() rejects a style string", () => {
  const src = readFileSync(new URL("../ui/kit.js", import.meta.url), "utf8");
  assert.doesNotMatch(src, /\.(innerHTML|outerHTML)\b|insertAdjacentHTML/);
  assert.doesNotMatch(src, /setAttribute\(\s*["']style["']/);
  assert.throws(() => kit.h("div", { style: "color:red" }), TypeError);
});

test("h: attributes, booleans, listeners, children", () => {
  let n = 0;
  const el = kit.h("button", { class: "a", hidden: true, disabled: false, "data-x": 1, onclick: () => n++ }, "Hi", null, [kit.h("span", null, "!")]);
  assert.equal(el.getAttribute("class"), "a"); assert.equal(el.hidden, true); assert.equal(el.hasAttribute("disabled"), false);
  assert.equal(el.getAttribute("data-x"), "1"); assert.equal(el.textContent, "Hi!");
  el.click(); assert.equal(n, 1);
  assert.equal(kit.h("p", { style: { color: "red" } }).style.color, "red");
});

test("icon: inline svg, aria-hidden, not focusable", () => {
  const s = kit.icon("close");
  assert.equal(s.localName, "svg"); assert.equal(s.getAttribute("aria-hidden"), "true"); assert.equal(s.getAttribute("focusable"), "false");
  assert.equal(s.children.length, 1);
  assert.equal(kit.icon("nope").children.length, 0);
});

test("aiChip and tagEl text come from copy", () => {
  assert.equal(kit.aiChip("sm").textContent, "AI"); assert.equal(kit.aiChip("lg").textContent, "AI-generated");
  assert.equal(kit.tagEl("hot").textContent, "Hot"); assert.equal(kit.tagEl("new").textContent, "New");
  assert.match(kit.tagEl("hot").className, /kit-tag--hot/);
});

test("posterCard: one link named 'Title, Hot', AI chip always, onOpen cancels navigation", () => {
  const opened = [];
  const card = kit.posterCard({ title: "Room 12", href: "#/series/room-12", poster: "media/p.jpg" }, { tag: "hot", onOpen: (c) => opened.push(c.title) });
  assert.equal(roleOf(card), "link"); assert.equal(accName(card), "Room 12, Hot");
  assert.equal(card.querySelectorAll("a").length, 0, "no nested links");
  assert.ok(card.querySelector(".kit-ai")); assert.equal(card.querySelector("img").getAttribute("alt"), "");
  const ev = fire(card, "click"); assert.equal(ev.defaultPrevented, true); assert.deepEqual(opened, ["Room 12"]);
  const plain = kit.posterCard({ title: "Quiet" });
  assert.equal(accName(plain), "Quiet"); assert.ok(plain.querySelector(".kit-ai")); assert.equal(plain.querySelector(".kit-tag"), null);
  assert.equal(accName(kit.posterCard({ title: "B" }, { tag: "new" })), "B, New");
});

test("toggleButton: aria-pressed flips and reports", () => {
  const seen = [];
  const b = kit.toggleButton({ label: "My List", pressed: false, onToggle: (on) => seen.push(on) });
  assert.equal(roleOf(b), "button"); assert.equal(accName(b), "My List"); assert.equal(b.getAttribute("aria-pressed"), "false");
  b.click(); assert.equal(b.getAttribute("aria-pressed"), "true"); b.click();
  assert.deepEqual(seen, [true, false]);
  assert.equal(accName(kit.toggleButton({ icon: "heart", ariaLabel: "Like", pressed: true })), "Like");
});

test("subTabs: nav of links, current is aria-current=page", () => {
  const nav = kit.subTabs([{ id: "pop", label: "Popular", href: "#/" }, { id: "new", label: "New", href: "#/new" }], "new", { label: "Home sections" });
  assert.equal(roleOf(nav), "navigation"); assert.equal(accName(nav), "Home sections");
  const links = nav.querySelectorAll("a");
  assert.deepEqual(links.map(accName), ["Popular", "New"]);
  assert.equal(links[0].hasAttribute("aria-current"), false); assert.equal(links[1].getAttribute("aria-current"), "page");
});

test("segmentTabs: tablist, selection, roving tabindex, arrow keys", () => {
  const picked = [];
  const tl = kit.segmentTabs([{ id: "f", label: "Following", panel: "p1" }, { id: "l", label: "Liked" }, { id: "h", label: "History" }], "l", { label: "My List", onSelect: (id) => picked.push(id) });
  doc.body.append(tl);
  assert.equal(roleOf(tl), "tablist");
  const tabs = tl.querySelectorAll('[role="tab"]');
  assert.deepEqual(tabs.map((x) => x.getAttribute("aria-selected")), ["false", "true", "false"]);
  assert.deepEqual(tabs.map((x) => x.getAttribute("tabindex")), ["-1", "0", "-1"]);
  assert.equal(tabs[0].getAttribute("aria-controls"), "p1");
  fire(tabs[1], "keydown", { key: "ArrowRight" }); assert.equal(doc.activeElement, tabs[2]); assert.equal(tabs[2].getAttribute("aria-selected"), "true");
  fire(tabs[2], "keydown", { key: "ArrowRight" }); assert.equal(doc.activeElement, tabs[0], "wraps");
  tabs[1].click();
  assert.deepEqual(picked, ["h", "f", "l"]);
});

test("tileGrid: names say the state in words; playing is aria-current", () => {
  const hits = [];
  const ul = kit.tileGrid([{ n: 1, status: "watched" }, { n: 2, title: "Say Your Side", status: "playing" }, { n: 3, status: "inprogress" }, { n: 4, status: "soon" }, { n: 5 }], { onTile: (x) => hits.push(x.n) });
  const b = ul.querySelectorAll("button");
  assert.deepEqual(b.map(accName), ["Episode 1, watched", "Episode 2, Say Your Side, playing now", "Episode 3, in progress", "Episode 4, coming soon", "Episode 5"]);
  assert.equal(b[1].getAttribute("aria-current"), "true"); assert.equal(b[0].hasAttribute("aria-current"), false);
  b[3].click(); assert.deepEqual(hits, [4]);
});

test("shelf: titled region, See all from copy, cards as links; empty -> null", () => {
  const s = kit.shelf({ title: "New releases", cards: [{ title: "A", tag: "hot" }, { title: "B" }], seeAll: { href: "#/new" } });
  assert.equal(roleOf(s), "region");
  doc.body.append(s); assert.equal(accName(s), "New releases");
  assert.equal(s.querySelector(".kit-link").textContent, "See all");
  assert.deepEqual(s.querySelectorAll(".kit-card").map(accName), ["A, Hot", "B"]);
  assert.equal(kit.shelf({ title: "X", cards: [] }), null);
  const node = kit.posterCard({ title: "N" });
  assert.equal(kit.shelf({ title: "Y", cards: [node] }).querySelector(".kit-card"), node);
});

test("listRow: link with href, button otherwise; meta is part of the name", () => {
  const a = kit.listRow({ label: "Settings", href: "#/settings" });
  assert.equal(roleOf(a), "link"); assert.equal(accName(a), "Settings");
  let n = 0; const b = kit.listRow({ label: "Reset", meta: "Clears this device", onClick: () => n++ });
  assert.equal(roleOf(b), "button"); assert.match(accName(b), /^Reset.*Clears this device$/); b.click(); assert.equal(n, 1);
});

test("switchRow: role=switch, aria-checked flips, label is the name", () => {
  const seen = [];
  const s = kit.switchRow({ label: "Play next episode automatically", checked: true, onChange: (v) => seen.push(v) });
  assert.equal(roleOf(s), "switch"); assert.equal(accName(s), "Play next episode automatically"); assert.equal(s.getAttribute("aria-checked"), "true");
  s.click(); assert.equal(s.getAttribute("aria-checked"), "false"); assert.deepEqual(seen, [false]);
});

test("radioGroup: labelled radiogroup of native radios", () => {
  const seen = [];
  const g = kit.radioGroup({ label: "Speed", options: [{ value: "1", label: "1.0x" }, { value: "1.5", label: "1.5x" }], value: "1", onChange: (v) => seen.push(v) });
  assert.equal(roleOf(g), "radiogroup"); assert.equal(accName(g), "Speed");
  const r = g.querySelectorAll("input");
  assert.deepEqual(r.map(roleOf), ["radio", "radio"]); assert.deepEqual(r.map(accName), ["1.0x", "1.5x"]);
  assert.equal(r[0].checked, true); assert.equal(r[1].checked, false);
  assert.equal(r[0].getAttribute("name"), r[1].getAttribute("name"));
  fire(r[1], "change"); assert.deepEqual(seen, ["1.5"]);
});

test("skeleton: blocks are aria-hidden; 'Loading' only when announced", () => {
  const s = kit.skeleton("shelf");
  assert.equal(s.querySelector(".kit-skel__blocks").getAttribute("aria-hidden"), "true");
  assert.equal(s.querySelectorAll(".kit-skel__block").length, 3);
  assert.equal(s.querySelector('[role="status"]'), null);
  assert.equal(kit.skeleton("hero", { announce: true }).querySelector('[role="status"]').textContent, "Loading");
});

test("formatTime re-exported from core/time", () => {
  assert.equal(kit.formatTime(72), "1:12"); assert.equal(kit.formatTime(3725), "1:02:05"); assert.equal(kit.formatTime(-1), "0:00");
});

test("without copy the kit shows keys, never English", () => {
  kit.useCopy((k) => k);
  assert.equal(kit.tagEl("hot").textContent, "tag_hot");
});

test("tokens: self-hosted fonts, type scale, focus ring, tag colours", () => {
  const css = readFileSync(new URL("../tokens.css", import.meta.url), "utf8");
  assert.match(css, /font-family: "Outfit";\s*src: url\("fonts\/Outfit-Variable\.woff2"\)/);
  assert.match(css, /font-family: "DM Sans";\s*src: url\("fonts\/DMSans-Variable\.woff2"\)/);
  assert.doesNotMatch(css, /https?:\/\//, "no font service or remote url");
  assert.match(css, /--font-display: "Outfit"/); assert.match(css, /--font-sans: "DM Sans"/);
  for (const k of ["display", "title", "section", "tab", "body", "meta", "tag"]) assert.match(css, new RegExp(`--type-${k}: [\\d.]+rem`));
  assert.match(css, /--focus-color: #8fd0ff/); assert.match(css, /--focus-width: 3px/); assert.match(css, /--focus-offset: 2px/);
  for (const k of ["hot", "new", "ai"]) assert.match(css, new RegExp(`--tag-${k}-bg:`));
  assert.match(css, /--player-btn: 44px/); assert.match(css, /prefers-reduced-motion: reduce/);
});
