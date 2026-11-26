import test from "node:test";
import assert from "node:assert/strict";
import { createDialog } from "../dialog.js";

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
