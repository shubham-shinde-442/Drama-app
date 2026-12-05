// Series detail (W2-15; spec 2.11, boards Series-detail and B-detailsoon). render(root, ctx, route) + leave().
// Data from core/detail.js (seriesDetail, episodeTiles); strings only via ctx.t (copy keys); DOM via ui/kit.js (no innerHTML,
// no style= attributes). My List: store.toggleMyList; Remind me: ui/reminders.js; Report: the "report" sheet for this series.
import { h, icon, aiChip, toggleButton, tileGrid } from "./kit.js";
import { reminderToggle } from "./reminders.js";
import { seriesDetail, episodeTiles } from "../core/detail.js";
import { seriesView } from "../core/device.js";
import { releaseTime } from "../core/catalog.js";
import { buildHash } from "../core/router.js";

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const CTA_KEYS = { watch: "cta_play_ep", continue: "cta_continue_ep", again: "cta_again" };
const SEP = " · "; // visual separator only (same dot the copy strings use)

let unsub = null;

const nowOf = (ctx) => (typeof ctx.now === "function" ? ctx.now() : Date.now());
const langOf = () => (globalThis.document && document.documentElement && document.documentElement.getAttribute("lang")) || "en";

/** "20 Dec" for a catalog release date; date-only strings are calendar days (formatted in UTC so they never shift). null when invalid. */
export function formatRelease(releaseDate, locale = langOf()) {
  const at = releaseTime(releaseDate);
  if (!Number.isFinite(at)) return null;
  const opts = { day: "numeric", month: "short", ...(DATE_ONLY.test(releaseDate) ? { timeZone: "UTC" } : {}) };
  try { return new Intl.DateTimeFormat(locale, opts).format(new Date(at)); } catch { return new Intl.DateTimeFormat("en", opts).format(new Date(at)); }
}

/** Meta line: "Thriller · 6 episodes · Free" / "Thriller · Coming soon"; parts without a genre are joined from single keys. */
export function metaText(t, meta) {
  if (meta.comingSoon) return meta.genre ? t("detail_meta_soon", { genre: meta.genre }) : t("ep_title_soon");
  if (meta.genre && meta.free) return t("detail_meta", { genre: meta.genre, n: meta.total });
  return [meta.genre, t("meta_episodes", { n: meta.total }), meta.free ? t("meta_free") : null].filter(Boolean).join(SEP);
}

/** A link to the watch route that navigates through ctx.go (keeps the app's history rules). */
function watchLink(ctx, seriesId, n, attrs, ...children) {
  const route = { name: "watch", seriesId, n };
  return h("a", { ...attrs, href: buildHash(route), onclick: (ev) => { ev.preventDefault(); ctx.go(route); } }, ...children);
}

function share(ctx, d, opener) {
  const nav = globalThis.navigator;
  const url = globalThis.location && typeof location.href === "string" ? location.href.split("#")[0] + buildHash({ name: "series", seriesId: d.seriesId }) : undefined;
  const fallback = () => ctx.openSheet("share", { seriesId: d.seriesId, opener });
  if (nav && typeof nav.share === "function") {
    Promise.resolve().then(() => nav.share({ title: d.title, url })).catch((e) => { if (!e || e.name !== "AbortError") fallback(); });
  } else fallback();
}

export function render(root, ctx, route) {
  leave();
  const t = ctx.t;
  const seriesId = route && route.seriesId;
  const state = ctx.store.get(), now = nowOf(ctx);
  const d = seriesDetail(ctx.catalog, state, now, seriesId);
  if (!d) { root.replaceChildren(); ctx.go({ name: "home" }); return; }
  const tiles = episodeTiles(ctx.catalog, state, now, seriesId);

  // ---- hero: key art (or neutral placeholder with the AI chip), Back, Share, AI disclosure, title, meta ----
  // Key art: decorative (alt=""), the h1 names the series; a missing file falls back to the placeholder block.
  const placeholder = () => h("div", { class: "dt-art__ph" }, aiChip("sm"));
  const artBox = h("div", { class: "dt-art" });
  const noArt = () => { artBox.replaceChildren(placeholder()); hero.classList.add("dt-hero--noart"); };
  const hero = h("header", { class: "dt-hero" },
    artBox,
    h("div", { class: "dt-hero__bar" },
      h("button", { type: "button", class: "kit-iconbtn dt-round", "aria-label": t("player_back_aria"), onclick: () => ctx.back() }, icon("back")),
      h("button", { type: "button", class: "kit-iconbtn dt-round", "aria-label": t("share_series_aria"), onclick: (ev) => share(ctx, d, ev.currentTarget) }, icon("share"))),
    h("div", { class: "dt-hero__info" },
      h("span", { class: "dt-chip" }, d.aiLabel || t("ai_badge_series")),
      h("h1", { class: "dt-title" }, d.title),
      h("p", { class: "dt-meta" }, metaText(t, d.meta))));
  if (d.art) artBox.append(h("img", { class: "dt-art__img", src: d.art, alt: "", decoding: "async", onerror: noArt }));
  else noArt();

  // ---- actions: CTA + My List (normal) or, coming soon only, the next-episode card holds Remind me + My List ----
  const myList = toggleButton({ label: t("mylist_toggle"), icon: "mylist", pressed: seriesView(state, d.seriesId).myList,
    onToggle: () => { ctx.store.toggleMyList(d.seriesId); sync(); } });
  myList.classList.add("dt-mylist");
  const reminder = d.nextArrives ? reminderToggle({ seriesId: d.seriesId, n: d.nextArrives.n, at: d.nextArrives.releaseDate, ctx }) : null;
  if (reminder) reminder.classList.add("dt-remind");
  const date = d.nextArrives ? formatRelease(d.nextArrives.releaseDate) : null;
  const nextCard = d.nextArrives
    ? h("div", { class: "dt-next" + (d.comingSoonOnly ? " dt-next--primary" : "") },
      h("p", { class: "dt-next__line" }, t("detail_next_arrives", { n: d.nextArrives.n }), " ",
        h("span", { class: "dt-next__date" }, date || t("new_date_tba"))),
      reminder,
      d.comingSoonOnly ? myList : null)
    : null;
  const actions = !d.comingSoonOnly
    ? h("div", { class: "dt-actions" },
      d.cta ? watchLink(ctx, d.seriesId, d.cta.n, { class: "kit-btn kit-btn--primary dt-cta" }, icon("play"),
        h("span", null, t(CTA_KEYS[d.cta.kind] || "cta_play_ep", { n: d.cta.n }))) : null,
      myList)
    : null;

  // ---- episodes: heading + "3 of 6 out", tiles (coming-soon tiles toast) ----
  const grid = tileGrid(tiles, {
    label: t("detail_episodes"),
    onTile: (tile) => { if (tile.status === "soon") ctx.toast(t("toast_soon")); else ctx.go({ name: "watch", seriesId: d.seriesId, n: tile.n }); },
  });
  const episodes = h("section", { class: "dt-eps", "aria-labelledby": "dt-eps-h" },
    h("div", { class: "dt-eps__head" },
      h("h2", { class: "dt-h2", id: "dt-eps-h" }, t("detail_episodes")),
      d.comingSoonOnly ? null : h("span", { class: "dt-eps__out" }, t("detail_out", { released: d.released, total: d.total }))),
    grid);

  const report = h("button", { type: "button", class: "kit-link dt-report", onclick: (ev) => ctx.openSheet("report", { seriesId: d.seriesId, opener: ev.currentTarget }) },
    t("report_a_problem"));

  const body = h("div", { class: "dt-body" },
    actions,
    d.comingSoonOnly ? nextCard : null,
    d.tagline ? h("p", { class: "dt-tagline" }, d.tagline) : null,
    d.synopsis ? h("p", { class: "dt-synopsis" }, d.synopsis) : null,
    episodes,
    d.comingSoonOnly ? null : nextCard,
    report);

  root.replaceChildren(h("div", { class: "dt" + (d.comingSoonOnly ? " dt--soon" : "") }, hero, body));

  function sync() {
    const s = ctx.store.get();
    myList.setPressed(seriesView(s, d.seriesId).myList);
    if (reminder) reminder.refresh();
  }
  unsub = typeof ctx.store.subscribe === "function" ? ctx.store.subscribe(sync) : null;
}

export function leave() {
  if (unsub) { try { unsub(); } catch { /* ignore */ } }
  unsub = null;
}
