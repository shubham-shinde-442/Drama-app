// Share sheet (spec 2.15, board C-share, Q8) (W2-19). Sheet module: render(sheetsRoot, ctx, {name, seriesId, n?, opener?, inertEls}) -> kit sheet handle.
// Order: shareOrSheet() tries the system share (navigator.share) first and opens this sheet only when it is missing or fails
// (a cancel is not a failure). n absent -> the series link (Series detail). Web link = current origin/path + route hash (Q8).
import { h, icon, aiChip } from "./kit.js";
import { createSheet } from "../dialog.js";
import { buildHash } from "../core/router.js";
import { seriesCatalog } from "../core/catalog.js";
import { copyText } from "./report.js";

/** Shareable link for an episode (n) or a series (no n); null without a page URL. */
export function shareUrl(seriesId, n, loc = globalThis.location) {
  if (!loc || typeof loc.href !== "string") return null;
  const route = Number.isInteger(n) ? { name: "watch", seriesId, n } : { name: "series", seriesId };
  const hash = buildHash(route);
  return hash === "#/" ? null : loc.href.split("#")[0] + hash;
}

const sysShare = () => {
  const nav = globalThis.navigator;
  return nav && typeof nav.share === "function" ? nav : null;
};

/** System share first; on missing or failure (not a cancel) open the fallback sheet. Resolves "system" | "cancel" | sheet handle | null. */
export function shareOrSheet(ctx, params = {}) {
  const nav = sysShare();
  const url = shareUrl(params.seriesId, params.n);
  const fallback = () => ctx.openSheet("share", params);
  if (!nav || !url) return Promise.resolve(fallback());
  const s = seriesCatalog(ctx.catalog, params.seriesId);
  const title = s && s.series ? s.series.title : undefined;
  return Promise.resolve().then(() => nav.share({ title, url })).then(() => "system",
    (e) => (e && e.name === "AbortError" ? "cancel" : fallback()));
}

export function render(root, ctx, params = {}) {
  const { t } = ctx;
  const s = typeof params.seriesId === "string" ? seriesCatalog(ctx.catalog, params.seriesId) : null;
  if (!s || !s.series || s.series.id !== params.seriesId) return null;
  const n = Number.isInteger(params.n) ? params.n : null;
  const url = shareUrl(s.series.id, n);
  if (!url) return null; // no shareable URL -> no Share control at all (spec 2.15 acceptance)
  const ep = n !== null ? s.episodes.find((e) => e && e.n === n) : null;

  const sheet = createSheet({
    // Series share: no "Share this series" key yet (Needs-manager); the existing "Share series" label stands in.
    title: n !== null ? t("share_title") : t("share_series_aria"),
    closeLabel: t("close"),
    inertEls: params.inertEls || [],
    onClose: () => sheet.el.remove(),
  });
  sheet.el.classList.add("rs-scrim");
  sheet.sheet.classList.add("rs-sheet");

  const poster = s.series.poster || s.series.heroArt || null;
  const preview = h("div", { class: "rs-preview" },
    h("span", { class: "rs-preview__art" }, poster ? h("img", { class: "rs-preview__img", src: poster, alt: "" }) : null, aiChip("sm")),
    h("div", { class: "rs-preview__text" },
      h("span", { class: "rs-preview__title" }, n !== null ? t("share_preview", { series: s.series.title, n }) : s.series.title),
      ep && typeof ep.title === "string" && ep.title ? h("span", { class: "rs-preview__ep" }, ep.title) : null,
      h("span", { class: "rs-preview__url" }, url)));

  const nav = sysShare();
  const system = nav ? h("button", { type: "button", class: "kit-btn kit-btn--primary rs-share", onclick: () => {
    Promise.resolve().then(() => nav.share({ title: s.series.title, url })).then(() => sheet.close(), () => {});
  } }, icon("share"), t("share_system")) : null;
  const copy = h("button", { type: "button", class: "kit-btn kit-btn--secondary rs-copylink", onclick: () => {
    copyText(url).then((ok) => { if (ok) ctx.toast(t("toast_link_copied")); });
  } }, t("share_copy"));

  sheet.body.append(...[preview, system, copy].filter(Boolean));
  root.append(sheet.el);
  sheet.open(params.opener || (root.ownerDocument || document).activeElement);
  return sheet;
}
