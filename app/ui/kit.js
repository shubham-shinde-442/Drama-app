// UI kit for every web screen (W2-01): DOM builders only, no innerHTML, no style= attributes (CSP style-src 'self').
// Strings: callers pass labels; the few built-in names (tags, AI chip, tiles, See all, Loading) are copy KEYS resolved
// through the t() handed to useCopy(), never English literals. Styles: ui/kit.css.
import { formatTime } from "../core/time.js";

export { formatTime };

let tx = (k, vars) => { let s = String(k); for (const [a, b] of Object.entries(vars || {})) s = s.split(`{${a}}`).join(String(b)); return s; };
/** Hand the kit the app's t()/tm() once at boot; until then keys render as themselves (visible in QA, never English). */
export function useCopy(t) { if (typeof t === "function") tx = t; }

let seq = 0;
/** Unique id for aria wiring. */
export const uid = (p = "kit") => `${p}-${++seq}`;

/**
 * h("button", { class: "x", "aria-pressed": "false", onclick: fn }, "Label", child).
 * Attribute values: true -> present (""), false/null/undefined -> absent. on* functions become listeners.
 * style takes an object only (CSSOM is allowed by the CSP; a style= attribute is not).
 */
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v === null || v === undefined) continue;
    if (k === "style") {
      if (typeof v !== "object") throw new TypeError("h(): style must be an object");
      Object.assign(el.style, v);
    } else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else el.setAttribute(k === "className" ? "class" : k, v === true ? "" : String(v));
  }
  appendAll(el, children);
  return el;
}
function appendAll(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(typeof c === "object" ? c : String(c));
  }
}

// ---- icons: 24 px line icons, currentColor. [tag, attrs] per shape. ----
const P = (d) => ["path", { d }];
const ICONS = {
  home: [P("M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z")],
  foryou: [["rect", { x: 5, y: 2.5, width: 14, height: 19, rx: 2.5 }], P("M10 9l5 3-5 3z")],
  mylist: [P("M6 3h12v18l-6-4-6 4z")],
  me: [["circle", { cx: 12, cy: 8, r: 4 }], P("M4 21a8 8 0 0 1 16 0")],
  search: [["circle", { cx: 11, cy: 11, r: 7 }], P("M20 20l-4-4")],
  close: [P("M6 6l12 12M18 6L6 18")],
  back: [P("M15 5l-7 7 7 7")],
  chevron: [P("M9 5l7 7-7 7")],
  check: [P("M5 12l5 5 9-10")],
  plus: [P("M12 5v14M5 12h14")],
  heart: [P("M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z")],
  play: [P("M7 4l13 8-13 8z")],
  pause: [P("M7 4v16M17 4v16")],
  share: [P("M12 3v12M7 8l5-5 5 5M5 14v6h14v-6")],
  captions: [["rect", { x: 3, y: 5, width: 18, height: 14, rx: 2 }], P("M10 10.5a2 2 0 1 0 0 3M17 10.5a2 2 0 1 0 0 3")],
  episodes: [P("M4 6h16M4 12h16M4 18h10")],
  more: [["circle", { cx: 5, cy: 12, r: 1.5 }], ["circle", { cx: 12, cy: 12, r: 1.5 }], ["circle", { cx: 19, cy: 12, r: 1.5 }]],
  bell: [P("M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0")],
};
const SVG = "http://www.w3.org/2000/svg";
/** Inline SVG icon, decorative (aria-hidden): the control around it carries the name. Unknown name -> empty svg. */
export function icon(name) {
  const svg = document.createElementNS(SVG, "svg");
  for (const [k, v] of Object.entries({ class: "kit-icon", viewBox: "0 0 24 24", width: 24, height: 24, fill: "none",
    stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false" })) svg.setAttribute(k, String(v));
  for (const [tag, attrs] of ICONS[name] || []) {
    const s = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, String(v));
    svg.append(s);
  }
  return svg;
}

// ---- tags and AI chip ----
const TAG_KEYS = { hot: "tag_hot", new: "tag_new", newEpisode: "tag_new_episode", soon: "tile_soon", ai: "tag_ai" };
/** Visible text of a corner tag kind (also used in accessible names). Unknown kind -> "". */
export const tagText = (kind) => (TAG_KEYS[kind] ? tx(TAG_KEYS[kind]) : "");
/** Corner tag. kind: hot | new | newEpisode | soon. */
export function tagEl(kind) { return h("span", { class: `kit-tag kit-tag--${kind}` }, tagText(kind)); }
/** "AI" chip (size "sm", poster cards) or "AI-generated" (size "lg", large surfaces). Always visible, not dismissible. */
export function aiChip(size = "sm") {
  return h("span", { class: `kit-ai kit-ai--${size === "lg" ? "lg" : "sm"}` }, tx(size === "lg" ? "ai_badge" : "tag_ai"));
}

// ---- poster card ----
/**
 * card: { title, href?, poster? }. The whole card is one link named "Title" or "Title, Hot" (spec 2 shared rules);
 * tag top-left (one at a time), AI chip bottom-left always, title under the art (2 lines max via CSS).
 * onOpen(card, ev) runs on activation and cancels the default navigation.
 */
export function posterCard(card, { tag, onOpen } = {}) {
  const tagLabel = tag ? tagText(tag) : "";
  const art = h("span", { class: "kit-card__art" },
    card.poster ? h("img", { class: "kit-card__img", src: card.poster, alt: "", loading: "lazy", decoding: "async" }) : null,
    tagLabel ? tagEl(tag) : null,
    aiChip("sm"));
  const a = h("a", { class: "kit-card", href: card.href || "#", "aria-label": tagLabel ? `${card.title}, ${tagLabel}` : card.title },
    art, h("span", { class: "kit-card__title", "aria-hidden": "true" }, card.title));
  if (onOpen) a.addEventListener("click", (ev) => { ev.preventDefault(); onOpen(card, ev); });
  return a;
}

// ---- toggle button ----
/** aria-pressed button. label = visible text (or a node); ariaLabel when the visible text alone is not the name. */
export function toggleButton({ label, pressed = false, onToggle, ariaLabel, icon: ic } = {}) {
  const b = h("button", { type: "button", class: "kit-toggle", "aria-pressed": String(!!pressed), "aria-label": ariaLabel },
    ic ? icon(ic) : null, label != null ? h("span", { class: "kit-toggle__label" }, label) : null);
  b.setPressed = (on) => b.setAttribute("aria-pressed", String(!!on));
  b.addEventListener("click", () => {
    const on = b.getAttribute("aria-pressed") !== "true";
    b.setPressed(on);
    if (onToggle) onToggle(on);
  });
  return b;
}

// ---- navigation ----
/** Home sub-tabs: links in a nav, the current one aria-current="page". items: [{id, label, href}]. */
export function subTabs(items, current, { label } = {}) {
  return h("nav", { class: "kit-subtabs", "aria-label": label },
    h("ul", { class: "kit-subtabs__list" }, items.map((it) =>
      h("li", null, h("a", { class: "kit-subtabs__link", href: it.href, "aria-current": it.id === current ? "page" : null }, it.label)))));
}

/**
 * In-page segment tabs (role=tablist, automatic activation, roving tabindex; arrows/Home/End move).
 * items: [{id, label, panel?}] (panel = id of the tabpanel it controls). onSelect(id) after a change.
 */
export function segmentTabs(items, current, { label, onSelect } = {}) {
  const list = h("div", { class: "kit-segment", role: "tablist", "aria-label": label });
  const tabs = items.map((it) => h("button", { type: "button", role: "tab", class: "kit-segment__tab", id: uid("tab"), "aria-controls": it.panel }, it.label));
  const select = (id, focus = false) => {
    tabs.forEach((b, i) => {
      const on = items[i].id === id;
      b.setAttribute("aria-selected", String(on)); b.setAttribute("tabindex", on ? "0" : "-1");
      if (on && focus) b.focus();
    });
  };
  tabs.forEach((b, i) => {
    b.addEventListener("click", () => { select(items[i].id); if (onSelect) onSelect(items[i].id); });
    b.addEventListener("keydown", (ev) => {
      const k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[ev.key];
      if (k === undefined) return;
      ev.preventDefault();
      const j = (k + tabs.length) % tabs.length;
      select(items[j].id, true); if (onSelect) onSelect(items[j].id);
    });
  });
  list.append(...tabs);
  select(items.some((it) => it.id === current) ? current : items[0] && items[0].id);
  list.select = (id) => select(id);
  return list;
}

// ---- episode tiles ----
const TILE_KEYS = { watched: "tile_watched_aria", inprogress: "tile_inprogress_aria", soon: "tile_soon_aria", playing: "tile_playing_aria" };
/** Tile name says the state in words: "Episode 4, coming soon" (H-a11y). */
export const tileName = (tile) => tx(TILE_KEYS[tile.status] || "tile_aria", { n: tile.n, title: tile.title || "" });
/** tiles: [{n, title?, status?: watched|inprogress|soon|playing}]. onTile(tile, ev) on activation. */
export function tileGrid(tiles, { onTile, label } = {}) {
  return h("ul", { class: "kit-tiles", "aria-label": label }, tiles.map((tile) => {
    const st = TILE_KEYS[tile.status] ? tile.status : "default";
    const b = h("button", { type: "button", class: `kit-tile kit-tile--${st}`, "aria-label": tileName(tile), "aria-current": st === "playing" ? "true" : null },
      h("span", { class: "kit-tile__n" }, String(tile.n)), st === "watched" ? icon("check") : null);
    if (onTile) b.addEventListener("click", (ev) => onTile(tile, ev));
    return h("li", null, b);
  }));
}

// ---- shelf ----
/**
 * Titled horizontal row of poster cards. cards: nodes, or card data built with posterCard(card, {tag: card.tag, onOpen}).
 * seeAll: {href, label?} (label defaults to the shelf_see_all copy). No cards -> null (empty shelves are absent).
 */
export function shelf({ title, cards, seeAll, onOpen } = {}) {
  if (!cards || !cards.length) return null;
  const hid = uid("shelf");
  return h("section", { class: "kit-shelf", "aria-labelledby": hid },
    h("div", { class: "kit-shelf__head" },
      h("h2", { class: "kit-shelf__title", id: hid }, title),
      seeAll ? h("a", { class: "kit-link", href: seeAll.href }, seeAll.label || tx("shelf_see_all")) : null),
    h("ul", { class: "kit-shelf__row" }, cards.map((c) =>
      h("li", { class: "kit-shelf__item" }, c.tagName ? c : posterCard(c, { tag: c.tag, onOpen })))));
}

// ---- rows and form controls ----
/** Settings/menu row: a link when href is given, else a button. 56 px min height, chevron for navigation. */
export function listRow({ label, meta, href, onClick, icon: ic, chevron = !!href } = {}) {
  const body = [ic ? icon(ic) : null,
    h("span", { class: "kit-row__text" }, h("span", { class: "kit-row__label" }, label), meta ? h("span", { class: "kit-row__meta" }, meta) : null),
    chevron ? icon("chevron") : null];
  const el = href ? h("a", { class: "kit-row", href }, body) : h("button", { type: "button", class: "kit-row" }, body);
  if (onClick) el.addEventListener("click", (ev) => onClick(ev));
  return el;
}

/** Whole row is the switch (role=switch, aria-checked); the label is the hit area (H-components). */
export function switchRow({ label, checked = false, onChange, meta } = {}) {
  const b = h("button", { type: "button", role: "switch", class: "kit-row kit-switchrow", "aria-checked": String(!!checked) },
    h("span", { class: "kit-row__text" }, h("span", { class: "kit-row__label" }, label), meta ? h("span", { class: "kit-row__meta" }, meta) : null),
    h("span", { class: "kit-switch", "aria-hidden": "true" }, h("span", { class: "kit-switch__knob" })));
  b.setChecked = (on) => b.setAttribute("aria-checked", String(!!on));
  b.addEventListener("click", () => { const on = b.getAttribute("aria-checked") !== "true"; b.setChecked(on); if (onChange) onChange(on); });
  return b;
}

/** Native radios (arrow keys for free) in a labelled radiogroup. options: [{value, label}]. */
export function radioGroup({ label, name = uid("radio"), options = [], value, onChange } = {}) {
  return h("div", { class: "kit-radios", role: "radiogroup", "aria-label": label }, options.map((o) => {
    const input = h("input", { type: "radio", class: "kit-radio__input", name, value: o.value, checked: o.value === value });
    input.checked = o.value === value;
    input.addEventListener("change", () => { if (onChange) onChange(o.value); });
    return h("label", { class: "kit-row kit-radio" }, input, h("span", { class: "kit-row__label" }, o.label));
  }));
}

// ---- skeleton ----
/**
 * Static grey placeholder blocks (no shimmer under Reduce Motion: CSS). kind: hero | shelf | row | text.
 * Blocks are aria-hidden; announce: true adds one visually hidden "Loading" status (a screen says it once).
 */
export function skeleton(kind = "row", { announce = false } = {}) {
  const n = { shelf: 3, row: 1, hero: 1, text: 2 }[kind] || 1;
  const box = h("div", { class: `kit-skel kit-skel--${kind}` },
    h("div", { class: "kit-skel__blocks", "aria-hidden": "true" }, Array.from({ length: n }, () => h("span", { class: "kit-skel__block" }))));
  if (announce) box.append(h("span", { class: "kit-sr", role: "status" }, tx("loading")));
  return box;
}
