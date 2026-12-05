// Episodes sheet (spec 2.13, boards Episodes-sheet + C-eprange) (W2-18). Sheet module:
// render(sheetsRoot, ctx, {name, seriesId?, n? (playing episode), opener?, onPlay?(seriesId, n), inertEls}) -> kit sheet handle.
// Data from core/detail.js (seriesDetail, episodeSheet); DOM through ui/kit.js + createSheet (ui/dialog.js). Strings: copy keys only.
import { h, icon, aiChip, tileGrid, segmentTabs, uid } from "./kit.js";
import { createSheet } from "../dialog.js";
import { seriesDetail, episodeSheet } from "../core/detail.js";
import { allSeries } from "../core/catalog.js";

/** Bare range tab label "1–25" (C-eprange). Until the manager adds sheet_range_tab, fall back to the existing "Episodes 1–25". */
export function rangeLabel(t, r) {
  const s = t("sheet_range_tab", r);
  return s && s !== "sheet_range_tab" ? s : t("sheet_episodes_range", r);
}

/** Header meta: "Thriller · 3 of 6 episodes out" (≤ 25 with a genre), else "60 episodes · 52 out". */
export function metaLine(t, d) {
  return d.total > 25 || !d.meta.genre
    ? t("sheet_meta_long", { total: d.total, released: d.released })
    : t("sheet_episodes_meta", { genre: d.meta.genre, released: d.released, total: d.total });
}

function bars() {
  return h("span", { class: "ep-bars", "aria-hidden": "true" }, h("span"), h("span"), h("span"));
}

export function render(root, ctx, params = {}) {
  const { t, store, catalog, now } = ctx;
  const first = allSeries(catalog)[0];
  const seriesId = params.seriesId || (first ? first.id : null);
  const currentN = Number.isInteger(params.n) ? params.n : null;
  const time = typeof now === "function" ? now() : Date.now();
  const d = seriesId ? seriesDetail(catalog, store.get(), time, seriesId) : null;
  const data = seriesId ? episodeSheet(catalog, store.get(), time, seriesId, currentN) : null;
  if (!d || !data) return null;

  const sheet = createSheet({
    title: d.title,
    closeLabel: t("sheet_episodes_close_aria"),
    inertEls: params.inertEls || [],
    onClose: () => sheet.el.remove(),
  });
  sheet.el.classList.add("ep-scrim");
  sheet.sheet.classList.add("ep-sheet");

  // head: poster | title + meta + AI line | Close
  const head = sheet.title.parentNode;
  const text = h("div", { class: "ep-head__text" });
  head.insertBefore(text, sheet.title);
  text.append(sheet.title,
    h("span", { class: "ep-head__meta" }, metaLine(t, d)),
    h("span", { class: "ep-head__ai" }, t("ai_badge_series")));
  head.insertBefore(h("span", { class: "ep-head__poster" },
    d.art ? h("img", { class: "ep-head__img", src: d.art, alt: "" }) : null, aiChip("sm")), text);
  head.classList.add("ep-head");

  const play = (tile) => {
    if (tile.status === "soon") { ctx.toast(t("toast_soon")); return; }
    sheet.close(false);
    if (typeof params.onPlay === "function") params.onPlay(data.seriesId, tile.n);
    else ctx.go({ name: "watch", seriesId: data.seriesId, n: tile.n });
  };

  const rangeOf = (i) => (data.ranges.length ? data.ranges[i] : { from: 1, to: data.total });
  const heading = h("h3", { class: "ep-range-h", id: uid("ep-range") });
  const panel = h("div", { class: "ep-panel", id: uid("ep-panel") });
  const showRange = (i) => {
    const r = rangeOf(i);
    heading.textContent = t("sheet_episodes_range", r);
    const tiles = data.tiles.filter((x) => x.n >= r.from && x.n <= r.to);
    const grid = tileGrid(tiles, { label: heading.textContent, onTile: play });
    grid.classList.add("ep-tiles");
    [...grid.children].forEach((li, j) => {
      const b = li.children[0], st = tiles[j].status;
      if (st === "playing") b.append(bars());
      if (st === "soon") b.append(h("span", { class: "ep-tile__soon", "aria-hidden": "true" }, t("tile_soon")));
    });
    panel.replaceChildren(grid);
  };

  const parts = [];
  if (data.ranges.length) {
    const items = data.ranges.map((r, i) => ({ id: String(i), label: rangeLabel(t, r), panel: panel.id }));
    let tabs = null;
    const labelPanel = () => { const s = tabs.querySelector('[aria-selected="true"]'); if (s) panel.setAttribute("aria-labelledby", s.id); };
    tabs = segmentTabs(items, String(data.selected), { label: t("sheet_ranges_aria"), onSelect: (id) => { showRange(Number(id)); labelPanel(); } });
    tabs.classList.add("ep-ranges");
    panel.setAttribute("role", "tabpanel");
    labelPanel();
    parts.push(tabs);
  }
  showRange(data.selected || 0);

  const legend = h("ul", { class: "ep-legend" },
    h("li", { class: "ep-legend__item ep-legend__item--watched" }, icon("check"), t("legend_watched")),
    h("li", { class: "ep-legend__item ep-legend__item--playing" }, bars(), t("legend_playing")),
    h("li", { class: "ep-legend__item ep-legend__item--soon" }, h("span", { class: "ep-legend__mark", "aria-hidden": "true" }), t("legend_soon")));

  sheet.body.append(...parts, heading, panel, legend);
  root.append(sheet.el);
  sheet.open(params.opener || (root.ownerDocument || document).activeElement);
  return sheet;
}
