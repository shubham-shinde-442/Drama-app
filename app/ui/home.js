// Home > Popular (W2-10; spec 2.4, 3.4; boards Main, B-homefirst, A-skeleton, Home-many, G-webhome).
// Module interface (app shell): render(root, ctx, route) and optional leave(). ctx = {t, tm, store, catalog, now, go, back, toast, openSheet, layout}.
// Header, search link and sub-tabs belong to the shell (ui/shell.js). This screen draws: first-time tip, hero carousel + dots,
// Continue watching (only with progress), owner shelves, New releases. No catalog -> skeleton; 0 series -> "No series yet.".
// DOM through ui/kit.js only (no innerHTML, no style= attributes). Every string is a copy key or owner catalog text.
import { h, icon, aiChip, toggleButton, shelf, posterCard, skeleton } from "./kit.js";
import { heroSlides, continueWatching, ownerShelves, newReleases } from "../core/home.js";
import { allSeries, seriesCatalog } from "../core/catalog.js";
import { showMoney } from "../core/flow.js";
import { seriesView } from "../core/device.js";
import { dismissTip } from "../core/deviceActions.js";

export const TIP_ID = "swipe-up";
export const HERO_MS = 6000;
/** Cards per shelf row (kit.css --cols): "See all" only when a shelf has more than one row's worth (spec 3.4). */
export const COLS = { phone: 3, tablet: 4, desktop: 6 };

const BRACKET = /\[[A-Z]/; // spec 3.3: a slot token is never shown; the element is hidden instead
const real = (s) => (typeof s === "string" && s.trim() && !BRACKET.test(s) ? s : null);
const reduceMotion = () => { try { return !!(globalThis.matchMedia && globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch { return false; } };

/** Hero CTA text (spec 2.4, 3 rules from homeTargetFor): watch -> "Play Episode N", continue -> "Continue Episode N", again -> "Watch again from Episode 1". */
export function ctaText(t, cta) {
  if (!cta) return null;
  if (cta.kind === "continue") return t("cta_continue_ep", { n: cta.n });
  if (cta.kind === "again") return t("cta_again");
  return t("cta_play_ep", { n: cta.n });
}
/** The tip shows after A-firstrun closed and until dismissed (B-homefirst); a dismissed tip never returns. */
export const tipVisible = (state) => !!(state && state.firstRunDone && !(state.tipsDismissed || []).includes(TIP_ID));

let live = null; // {stop()} of the screen currently drawn

export function leave() { if (live) { live.stop(); live = null; } }

export function render(root, ctx, route) { // eslint-disable-line no-unused-vars
  leave();
  const { t, store } = ctx, catalog = ctx.catalog;
  root.classList.add("home");
  if (!catalog) { root.replaceChildren(skeletonView()); return; }
  const list = allSeries(catalog);
  if (!list.length) { root.replaceChildren(h("p", { class: "home-empty" }, t("home_empty_series"))); return; }

  const now = ctx.now(), state = store.get();
  const tipSlot = h("div", { class: "home-tipslot" });
  const hero = heroView(ctx, heroSlides(catalog, state, now));
  const contSlot = h("div", { class: "home-contslot" });
  const cols = COLS[ctx.layout && ctx.layout()] || COLS.phone;
  const owner = ownerShelves(catalog).map((sh) => shelf({
    title: sh.title, seeAll: sh.items.length > cols ? { href: `#/shelf/${sh.id}` } : null,
    cards: sh.items.map((c) => posterCard({ ...c, href: `#/series/${c.seriesId}` }, { tag: tagOf(c.badges) })),
  }));
  const rel = newReleases(catalog, now);
  const fresh = shelf({
    title: t("shelf_new_releases"), seeAll: rel.length > cols ? { href: "#/new" } : null,
    cards: rel.map((e) => posterCard({ title: e.title ? t("ep_short", { n: e.n, title: e.title }) : t("ep_short_n", { n: e.n }), poster: e.poster,
      href: `#/watch/${e.seriesId}/${e.n}` }, { tag: e.isNew ? "new" : undefined })),
  });
  root.replaceChildren(tipSlot, hero ? hero.el : null, contSlot, ...owner.filter(Boolean), fresh);

  let paintedKey = null;
  const paint = () => {
    const s = store.get(), cont = continueWatching(ctx.catalog, s, ctx.now());
    const key = JSON.stringify([tipVisible(s), cont.map((c) => [c.seriesId, c.n])]);
    if (hero) hero.paint(s);
    if (key === paintedKey) return;
    paintedKey = key;
    tipSlot.replaceChildren(tipVisible(s) ? tipView(ctx, () => hero && hero.focusCta()) : "");
    contSlot.replaceChildren(shelf({
      title: t("shelf_continue"),
      cards: cont.map((c) => posterCard({ ...c, href: `#/watch/${c.seriesId}/${c.n}` })),
    }) || "");
  };
  paint();
  const unsub = store.subscribe(paint);
  live = { stop() { unsub(); if (hero) hero.stop(); } };
}

const tagOf = (badges) => (badges.includes("hot") ? "hot" : badges.includes("new") ? "new" : undefined);

function skeletonView() {
  return h("div", { class: "home-skel", "aria-busy": "true" }, skeleton("hero", { announce: true }), skeleton("shelf"), skeleton("shelf"));
}

function tipView(ctx, after) {
  const { t, store } = ctx;
  const close = h("button", { type: "button", class: "kit-iconbtn home-tip__close", "aria-label": t("home_tip_dismiss_aria") }, icon("close"));
  close.addEventListener("click", () => { store.update((s) => dismissTip(s, TIP_ID)); after(); });
  return h("div", { class: "home-tip", role: "note" }, h("p", { class: "home-tip__text" }, t("home_tip_swipe")), close);
}

/** Hero carousel: one panel repainted per slide (cross-fade), dots below. Auto-advance every 6 s unless Reduce Motion, or while focus/hover is inside; stops for good after a touch, swipe or dot tap. */
function heroView(ctx, slides) {
  if (!slides.length) return null;
  const { t, tm, store } = ctx;
  const total = slides.length;
  let i = 0, timer = 0, held = false, stopped = reduceMotion() || total < 2;

  const backdrop = h("img", { class: "home-hero__backdrop", alt: "", "aria-hidden": "true", decoding: "async" });
  const art = h("img", { class: "home-hero__img", alt: "", decoding: "async" });
  const artBox = h("div", { class: "home-hero__art" }, art);
  const title = h("h1", { class: "home-hero__title" });
  const tagline = h("p", { class: "home-hero__tagline" });
  const genre = h("span", { class: "home-hero__genre" });
  const free = h("span", { class: "home-hero__free" });
  const meta = h("p", { class: "home-hero__meta" }, genre, free);
  const cta = h("button", { type: "button", class: "kit-btn kit-btn--primary home-hero__cta" }, icon("play"), h("span", { class: "home-hero__ctatext" }));
  const listBtn = toggleButton({ label: t("mylist_toggle"), icon: "plus", onToggle: () => {
    const sid = slides[i].seriesId;
    store.toggleMyList(sid);
    ctx.toast(t(seriesView(store.get(), sid).myList ? "player_rail_added" : "player_rail_removed"), { replace: true });
  } });
  listBtn.classList.add("home-hero__list");
  const body = h("div", { class: "home-hero__body" }, aiChip("lg"), title, tagline, meta, h("div", { class: "home-hero__actions" }, cta, listBtn));
  const panel = h("div", { class: "home-hero__panel" }, backdrop, artBox, body);
  const dots = total > 1 ? slides.map((s, j) => {
    const b = h("button", { type: "button", class: "home-dot" }, h("span", { class: "home-dot__mark", "aria-hidden": "true" }));
    b.addEventListener("click", () => { stop(); show(j); });
    return b;
  }) : [];
  const section = h("section", { class: "home-hero" }, panel,
    dots.length ? h("div", { class: "home-dots", role: "group", "aria-label": t("hero_dots_aria") }, dots) : null);

  cta.addEventListener("click", () => { const c = slides[i].cta; if (c) ctx.go({ name: "watch", seriesId: slides[i].seriesId, n: c.n }); });

  function paint(state) {
    const s = slides[i];
    const view = seriesView(state || store.get(), s.seriesId);
    listBtn.setPressed(view.myList);
    // the CTA follows live progress (homeTargetFor via heroSlides), not the value captured at first render
    const fresh = heroSlides(ctx.catalog, state || store.get(), ctx.now()).find((x) => x.seriesId === s.seriesId);
    if (fresh) s.cta = fresh.cta;
    const label = ctaText(t, s.cta);
    cta.hidden = !label;
    cta.querySelector(".home-hero__ctatext").textContent = label || "";
  }
  function show(j) {
    i = ((j % total) + total) % total;
    const s = slides[i], ser = allSeries(ctx.catalog).find((x) => x.id === s.seriesId) || {};
    section.setAttribute("aria-label", t("hero_region_aria", { i: i + 1, total }));
    for (const img of [art, backdrop]) { if (s.art) img.setAttribute("src", s.art); else img.removeAttribute("src"); img.hidden = !s.art; }
    // no owner alt field in the catalog yet: name the episode ("Episode 1 · Too Late") or the series (Needs-manager: descriptive alt)
    const et = s.n !== null ? epTitle(ser, s.n) : null;
    art.setAttribute("alt", s.n === null ? s.title : et ? t("ep_label_title", { n: s.n, title: et }) : t("tile_aria", { n: s.n }));
    title.textContent = s.title;
    const tag = real(s.tagline); tagline.textContent = tag || ""; tagline.hidden = !tag;
    const g = real((ser.genres || [])[0]); genre.textContent = g || ""; genre.hidden = !g;
    const isFree = !showMoney(seriesCatalog(ctx.catalog, s.seriesId)); free.textContent = isFree ? tm("meta_free") : ""; free.hidden = !isFree;
    meta.hidden = !g && !isFree;
    dots.forEach((b, k) => {
      const on = k === i, n = slides[k].n;
      b.setAttribute("aria-label", n !== null ? t(on ? "hero_dot_current_aria" : "hero_dot_aria", { i: k + 1, n }) : slides[k].title);
      if (on) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
    });
    panel.classList.remove("home-hero__panel--in"); void panel.offsetWidth; panel.classList.add("home-hero__panel--in");
    paint();
  }
  function tick() { timer = 0; if (stopped || held) return; show(i + 1); arm(); }
  function arm() { clearTimeout(timer); timer = 0; if (!stopped && !held) timer = setTimeout(tick, HERO_MS); }
  function stop() { stopped = true; clearTimeout(timer); timer = 0; }
  const hold = (on) => { held = on; arm(); };
  section.addEventListener("focusin", () => hold(true));
  section.addEventListener("focusout", (ev) => { if (!ev.relatedTarget || !section.contains(ev.relatedTarget)) hold(false); });
  section.addEventListener("mouseenter", () => hold(true));
  section.addEventListener("mouseleave", () => { if (!section.contains(globalThis.document && document.activeElement)) hold(false); });
  // touch: a swipe changes slide; any touch ends auto-advance (spec 2.4 "pauses on touch")
  let x0 = null;
  section.addEventListener("pointerdown", (ev) => { if (ev.pointerType === "mouse") return; stop(); x0 = ev.clientX; });
  section.addEventListener("pointerup", (ev) => {
    if (x0 === null || total < 2) { x0 = null; return; }
    const dx = ev.clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) show(i + (dx < 0 ? 1 : -1));
  });

  show(0); arm();
  return {
    el: section, paint,
    focusCta() { (cta.hidden ? listBtn : cta).focus(); },
    stop,
  };
}

const epTitle = (ser, n) => { const e = (ser.episodes || []).find((x) => x.n === n); return e ? real(e.title) : null; };
