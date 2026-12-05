// Minimal fake DOM for node tests of ui/* modules. Covers only what the kit and screen tests use:
// create elements/text, attributes, classList, textContent, children, append/replace/remove, events with bubbling,
// focus/activeElement, and querySelector(All) for simple selectors (tag, #id, .class, [attr], [attr="v"], :not(...), lists).
const VOID_HIDDEN = (el) => el.hasAttribute && el.hasAttribute("hidden");

class Node {
  constructor(doc) { this.ownerDocument = doc; this.parentNode = null; this.childNodes = []; }
  get isConnected() { let n = this; while (n.parentNode) n = n.parentNode; return n === this.ownerDocument; }
  get textContent() { return this.childNodes.map((c) => c.textContent).join(""); }
  set textContent(v) { this.replaceChildren(); if (v !== "" && v != null) this.append(String(v)); }
  get firstChild() { return this.childNodes[0] || null; }
  get children() { return this.childNodes.filter((c) => c instanceof Element); }
  append(...xs) { for (const x of xs) this.appendChild(typeof x === "string" ? new Text(this.ownerDocument, x) : x); }
  prepend(...xs) { const ns = xs.map((x) => (typeof x === "string" ? new Text(this.ownerDocument, x) : x)); ns.reverse().forEach((n) => this.insertBefore(n, this.firstChild)); }
  appendChild(n) { return this.insertBefore(n, null); }
  insertBefore(n, ref) {
    n.remove?.();
    const i = ref ? this.childNodes.indexOf(ref) : -1;
    if (i < 0) this.childNodes.push(n); else this.childNodes.splice(i, 0, n);
    n.parentNode = this; return n;
  }
  removeChild(n) { const i = this.childNodes.indexOf(n); if (i >= 0) { this.childNodes.splice(i, 1); n.parentNode = null; } return n; }
  replaceChildren(...xs) { for (const c of [...this.childNodes]) this.removeChild(c); this.append(...xs); }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  contains(n) { for (; n; n = n.parentNode) if (n === this) return true; return false; }
}
class Text extends Node {
  constructor(doc, data) { super(doc); this.data = data; }
  get textContent() { return this.data; }
  set textContent(v) { this.data = String(v); }
}
class Element extends Node {
  constructor(doc, tag, ns) {
    super(doc); this.tagName = ns ? tag : tag.toUpperCase(); this.namespaceURI = ns || "http://www.w3.org/1999/xhtml";
    this.attributes = new Map(); this.listeners = {}; this.style = {};
    const el = this;
    this.classList = {
      add: (...c) => el.setAttribute("class", [...new Set([...el.classList.values(), ...c])].join(" ")),
      remove: (...c) => el.setAttribute("class", el.classList.values().filter((x) => !c.includes(x)).join(" ")),
      contains: (c) => el.classList.values().includes(c),
      toggle: (c, on = !el.classList.contains(c)) => { (on ? el.classList.add : el.classList.remove)(c); return on; },
      values: () => (el.getAttribute("class") || "").split(/\s+/).filter(Boolean),
    };
  }
  get localName() { return this.tagName.toLowerCase(); }
  setAttribute(k, v) { this.attributes.set(k, String(v)); }
  getAttribute(k) { return this.attributes.has(k) ? this.attributes.get(k) : null; }
  hasAttribute(k) { return this.attributes.has(k); }
  removeAttribute(k) { this.attributes.delete(k); }
  toggleAttribute(k, on = !this.hasAttribute(k)) { if (on) this.setAttribute(k, ""); else this.removeAttribute(k); return on; }
  get id() { return this.getAttribute("id") || ""; }
  set id(v) { this.setAttribute("id", v); }
  get className() { return this.getAttribute("class") || ""; }
  set className(v) { this.setAttribute("class", v); }
  get hidden() { return this.hasAttribute("hidden"); }
  set hidden(v) { this.toggleAttribute("hidden", !!v); }
  get disabled() { return this.hasAttribute("disabled"); }
  set disabled(v) { this.toggleAttribute("disabled", !!v); }
  get tabIndex() { const v = this.getAttribute("tabindex"); return v === null ? -1 : Number(v); }
  set tabIndex(v) { this.setAttribute("tabindex", v); }
  /** null when detached or inside a hidden subtree (like display:none in a browser). */
  get offsetParent() {
    if (!this.isConnected) return null;
    for (let n = this; n && n instanceof Element; n = n.parentNode) if (VOID_HIDDEN(n)) return null;
    return this.parentNode;
  }
  focus() { this.ownerDocument.activeElement = this; }
  blur() { if (this.ownerDocument.activeElement === this) this.ownerDocument.activeElement = this.ownerDocument.body; }
  click() { return this.dispatchEvent(makeEvent("click")); }
  addEventListener(t, f) { (this.listeners[t] ||= []).push(f); }
  removeEventListener(t, f) { this.listeners[t] = (this.listeners[t] || []).filter((g) => g !== f); }
  dispatchEvent(ev) {
    ev.target ||= this;
    for (let n = this; n && !ev.cancelBubble; n = ev.bubbles ? n.parentNode : null) {
      ev.currentTarget = n;
      for (const f of [...((n.listeners && n.listeners[ev.type]) || [])]) f.call(n, ev);
    }
    return !ev.defaultPrevented;
  }
  matches(sel) { return sel.split(",").some((s) => matchSimple(this, s.trim())); }
  closest(sel) { for (let n = this; n instanceof Element; n = n.parentNode) if (n.matches(sel)) return n; return null; }
  querySelectorAll(sel) {
    const out = [];
    const walk = (n) => { for (const c of n.children) { if (c.matches(sel)) out.push(c); walk(c); } };
    walk(this); return out;
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}

// One compound selector: tag? then any of #id .class [attr] [attr="v"] :not(compound).
function matchSimple(el, sel) {
  const re = /^([a-zA-Z][\w-]*)|#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:="([^"]*)")?\]|:not\(([^)]*)\)/y;
  let i = 0, m;
  while (i < sel.length) {
    re.lastIndex = i; m = re.exec(sel);
    if (!m) throw new Error(`dom-stub: unsupported selector "${sel}"`);
    i = re.lastIndex;
    if (m[1] && el.localName !== m[1].toLowerCase()) return false;
    if (m[2] && el.id !== m[2]) return false;
    if (m[3] && !el.classList.contains(m[3])) return false;
    if (m[4] && (!el.hasAttribute(m[4]) || (m[5] !== undefined && el.getAttribute(m[4]) !== m[5]))) return false;
    if (m[6] && matchSimple(el, m[6])) return false;
  }
  return true;
}

export function makeEvent(type, props = {}) {
  return { type, bubbles: true, cancelBubble: false, defaultPrevented: false, target: null,
    preventDefault() { this.defaultPrevented = true; }, stopPropagation() { this.cancelBubble = true; }, ...props };
}
/** el.dispatchEvent with a fresh event; returns the event so tests can check defaultPrevented. */
export function fire(el, type, props) { const ev = makeEvent(type, props); el.dispatchEvent(ev); return ev; }

export class Document extends Node {
  constructor() {
    super(null); this.ownerDocument = this;
    this.documentElement = this.createElement("html"); this.appendChild(this.documentElement);
    this.body = this.createElement("body"); this.documentElement.appendChild(this.body);
    this.activeElement = this.body;
  }
  createElement(tag) { return new Element(this, tag); }
  createElementNS(ns, tag) { return new Element(this, tag, ns); }
  createTextNode(s) { return new Text(this, String(s)); }
  getElementById(id) { return this.documentElement.id === id ? this.documentElement : this.documentElement.querySelector("#" + id); }
  querySelector(s) { return this.documentElement.matches(s) ? this.documentElement : this.documentElement.querySelector(s); }
  querySelectorAll(s) { return this.documentElement.querySelectorAll(s); }
}

/** Fresh document as globalThis.document (kit.js reads it at call time). */
export function installDom() { const d = new Document(); globalThis.document = d; return d; }

/** Accessible name, enough for the kit: aria-label, aria-labelledby, or visible text minus aria-hidden parts. */
export function accName(el) {
  if (el.getAttribute("aria-label")) return el.getAttribute("aria-label");
  const by = el.getAttribute("aria-labelledby");
  if (by) return by.split(/\s+/).map((id) => text(el.ownerDocument.getElementById(id))).join(" ");
  if (el.localName === "input" && el.parentNode?.localName === "label") return text(el.parentNode);
  if (el.localName === "img") return el.getAttribute("alt") || "";
  return text(el);
}
function text(n) {
  if (!n) return "";
  if (n instanceof Text) return n.data;
  if (n.getAttribute("aria-hidden") === "true") return "";
  return n.childNodes.map(text).join("").replace(/\s+/g, " ").trim();
}

const IMPLICIT = { button: "button", nav: "navigation", ul: "list", li: "listitem", h1: "heading", h2: "heading", h3: "heading", img: "img", section: "region" };
/** Explicit role, else the implicit one for the tags the kit uses. */
export function roleOf(el) {
  const r = el.getAttribute("role");
  if (r) return r;
  if (el.localName === "a") return el.hasAttribute("href") ? "link" : "";
  if (el.localName === "input") return el.getAttribute("type") === "radio" ? "radio" : el.getAttribute("type") === "checkbox" ? "checkbox" : "textbox";
  return IMPLICIT[el.localName] || "";
}
