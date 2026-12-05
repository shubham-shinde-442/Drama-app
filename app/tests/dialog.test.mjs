import test from "node:test";
import assert from "node:assert/strict";
import { createDialog, createSheet } from "../dialog.js";
import { readFileSync } from "node:fs";
import { installDom, fire, accName, roleOf } from "./dom-stub.mjs";

// Minimal DOM stubs (no browser): enough for open/close/focus-return/trap.
function mkEl(name) {
  const l = {};
  return { name, hidden: false, offsetParent: {}, isConnected: true, attrs: {}, l,
    focus() { doc.activeElement = this; },
    setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; }, hasAttribute(k) { return k in this.attrs; },
    addEventListener(t, f) { (l[t] ||= []).push(f); }, fire(t, ev) { (l[t] || []).forEach((f) => f(ev)); } };
}
const doc = { activeElement: null };
function setup() {
  doc.activeElement = null;
  const wrap = mkEl("wrap"), sheet = mkEl("sheet"), a = mkEl("a"), b = mkEl("b"), c = mkEl("c"), app = mkEl("app"), opener = mkEl("opener");
  sheet.querySelectorAll = () => [a, b, c]; sheet.contains = (e) => [a, b, c].includes(e);
  wrap.querySelector = () => sheet; wrap.hidden = true;
  let closed = 0;
  const dlg = createDialog({ wrap, inertEls: [app], onRequestClose: () => closed++, doc });
  return { wrap, sheet, a, b, c, app, opener, dlg, closed: () => closed };
}
const tab = (shiftKey = false) => { let prevented = false; return { key: "Tab", shiftKey, preventDefault() { prevented = true; }, get prevented() { return prevented; } }; };

test("open: shows, makes background inert, focuses first control", () => {
  const s = setup(); s.dlg.open(s.opener);
  assert.equal(s.wrap.hidden, false); assert.equal(s.app.hasAttribute("inert"), true); assert.equal(doc.activeElement, s.a); assert.equal(s.dlg.isOpen(), true);
});
test("close: removes inert and returns focus to the opener", () => {
  const s = setup(); s.dlg.open(s.opener); s.dlg.close(true);
  assert.equal(s.wrap.hidden, true); assert.equal(s.app.hasAttribute("inert"), false); assert.equal(doc.activeElement, s.opener); assert.equal(s.dlg.isOpen(), false);
});
test("close(false) leaves focus alone; closing twice is harmless", () => {
  const s = setup(); s.dlg.open(s.opener); s.b.focus(); s.dlg.close(false);
  assert.equal(doc.activeElement, s.b); assert.equal(s.dlg.close(), null);
});
test("detached opener: no focus return, no throw (S-2)", () => {
  const s = setup(); s.opener.isConnected = false; s.dlg.open(s.opener); s.dlg.close(true);
  assert.notEqual(doc.activeElement, s.opener);
});
test("Tab wraps last -> first and Shift+Tab first -> last", () => {
  const s = setup(); s.dlg.open(s.opener);
  s.c.focus(); let ev = tab(); s.sheet.fire("keydown", ev); assert.equal(doc.activeElement, s.a); assert.equal(ev.prevented, true);
  ev = tab(true); s.sheet.fire("keydown", ev); assert.equal(doc.activeElement, s.c);
  s.b.focus(); ev = tab(); s.sheet.fire("keydown", ev); assert.equal(ev.prevented, false, "middle: native Tab");
});
test("backdrop click requests close, sheet click does not", () => {
  const s = setup(); s.dlg.open(s.opener);
  s.wrap.fire("click", { target: s.sheet }); assert.equal(s.closed(), 0);
  s.wrap.fire("click", { target: s.wrap }); assert.equal(s.closed(), 1);
});

// ---- createSheet (W2-01), on the shared dom-stub ----
function sheetSetup(opts = {}) {
  const d = installDom();
  const app = d.createElement("main"), opener = d.createElement("button");
  app.append(opener); d.body.append(app);
  let closedWith = [];
  const sh = createSheet({ title: "Episodes", closeLabel: "Close episodes", inertEls: [app], doc: d, onClose: (o) => closedWith.push(o), ...opts });
  const btn = d.createElement("button"); btn.textContent = "Ep 1"; sh.body.append(btn);
  d.body.append(sh.el);
  opener.focus();
  return { d, app, opener, sh, btn, closed: () => closedWith };
}
test("sheet: dialog role, aria-modal, labelled by its title; handle + named 44 px Close", () => {
  const { sh, d } = sheetSetup();
  assert.equal(roleOf(sh.sheet), "dialog"); assert.equal(sh.sheet.getAttribute("aria-modal"), "true");
  assert.equal(accName(sh.sheet), "Episodes");
  assert.equal(sh.sheet.querySelector(".kit-sheet__handle").getAttribute("aria-hidden"), "true");
  const close = sh.sheet.querySelector(".kit-sheet__close");
  assert.equal(roleOf(close), "button"); assert.equal(accName(close), "Close episodes");
  assert.equal(close.querySelector("svg").getAttribute("aria-hidden"), "true");
  assert.equal(sh.el.hidden, true); assert.equal(d.body.contains(sh.el), true);
  assert.throws(() => createSheet({ title: "x", doc: d }), TypeError, "closeLabel comes from copy, never a default");
});
test("sheet: open focuses the title and makes the background inert; close button returns focus", () => {
  const s = sheetSetup();
  s.sh.open(s.opener);
  assert.equal(s.sh.isOpen(), true); assert.equal(s.sh.el.hidden, false); assert.equal(s.sh.el.hasAttribute("data-open"), true);
  assert.equal(s.d.activeElement, s.sh.title); assert.equal(s.sh.title.getAttribute("tabindex"), "-1");
  assert.equal(s.app.hasAttribute("inert"), true);
  s.sh.sheet.querySelector(".kit-sheet__close").click();
  assert.equal(s.sh.isOpen(), false); assert.equal(s.sh.el.hidden, true); assert.equal(s.app.hasAttribute("inert"), false);
  assert.equal(s.d.activeElement, s.opener); assert.deepEqual(s.closed(), [s.opener]);
});
test("sheet: Esc closes (and stops there); scrim tap closes; sheet tap does not", () => {
  const s = sheetSetup();
  s.sh.open(s.opener);
  const ev = fire(s.btn, "keydown", { key: "Escape" });
  assert.equal(ev.defaultPrevented, true); assert.equal(ev.cancelBubble, true); assert.equal(s.sh.isOpen(), false); assert.equal(s.d.activeElement, s.opener);
  s.sh.open(s.opener);
  fire(s.btn, "click"); assert.equal(s.sh.isOpen(), true);
  fire(s.sh.el, "click"); assert.equal(s.sh.isOpen(), false);
});
test("sheet: Tab from the title wraps inside; swipe down on the handle closes", () => {
  const s = sheetSetup();
  s.sh.open(s.opener);
  const close = s.sh.sheet.querySelector(".kit-sheet__close");
  let ev = fire(s.sh.title, "keydown", { key: "Tab", shiftKey: true });
  assert.equal(ev.defaultPrevented, true); assert.equal(s.d.activeElement, s.btn, "Shift+Tab from title -> last control");
  ev = fire(s.btn, "keydown", { key: "Tab" }); assert.equal(s.d.activeElement, close, "last -> first (Close)");
  const handle = s.sh.sheet.querySelector(".kit-sheet__handle");
  fire(handle, "pointerdown", { clientY: 100 }); fire(handle, "pointerup", { clientY: 120 }); assert.equal(s.sh.isOpen(), true, "small drag stays open");
  fire(handle, "pointerdown", { clientY: 100 }); fire(handle, "pointerup", { clientY: 200 }); assert.equal(s.sh.isOpen(), false);
});
test("sheet: close(false) leaves focus; detached opener gets no focus; side variant classes", () => {
  const s = sheetSetup();
  s.sh.open(s.opener); s.btn.focus(); s.sh.close(false); assert.equal(s.d.activeElement, s.btn);
  s.sh.open(s.opener); s.opener.remove(); s.sh.close(); assert.notEqual(s.d.activeElement, s.opener);
  const side = sheetSetup({ side: true }).sh;
  assert.match(side.el.className, /kit-scrim--side/); assert.match(side.sheet.className, /kit-sheet--side/);
  side.setTitle("My List"); assert.equal(accName(side.sheet), "My List");
});
test("sheet CSS: slide by default, 150 ms cross-fade under Reduce Motion, centred dialog on desktop", () => {
  const css = readFileSync(new URL("../ui/kit.css", import.meta.url), "utf8");
  assert.match(css, /@keyframes kit-sheet-up/);
  const rm = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
  assert.match(rm, /\.kit-sheet[^{]*\{[^}]*animation-name: kit-fade !important[^}]*var\(--dur-fade\)/);
  assert.match(readFileSync(new URL("../tokens.css", import.meta.url), "utf8"), /--dur-fade: 150ms/);
  assert.match(css, /@media \(min-width: 1024px\)[\s\S]*\.kit-sheet:not\(\.kit-sheet--side\) \{ max-width: var\(--dialog-max\)/);
});
