// Up next + caught-up (W2-17; spec 2.12 C-upnext / C-endcard), mounted into #playerOverlay by app.js onEnded:
// render(root, ctx, {name, seriesId, n}) returns true when it takes over the end of episode n, false to let the old flow run
// (money-on paywall, unknown series). Decisions come from core/detail.js (upNextPlan, endCard) and core/flow.js (nextActionFor);
// strings only via ctx.t (copy keys); DOM via ui/kit.js (no innerHTML, no style= attributes). Remind me: ui/reminders.js.
// Contract only: the overlay never calls into the player. Playing an episode = ctx.go(watch route); Cancel just removes the
// card, so the ended video stays on its last frame (paused).
import { h, icon, aiChip, uid } from "./kit.js";
import { reminderToggle } from "./reminders.js";
import { upNextPlan, endCard, UP_NEXT_SEC } from "../core/detail.js";
import { nextActionFor } from "../core/flow.js";
import { seriesCatalog, allSeries, releaseTime } from "../core/catalog.js";
import { seriesView } from "../core/device.js";

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
let current = null; // { root, timer, onNav, onKey, prevFocus }

const nowOf = (ctx) => (typeof ctx.now === "function" ? ctx.now() : Date.now());
const langOf = () => (globalThis.document && document.documentElement && document.documentElement.getAttribute("lang")) || "en";
/** Reduce Motion (system setting): no countdown, no auto-play. */
const reduceMotion = () => {
  try { return typeof globalThis.matchMedia === "function" && globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches === true; } catch { return false; }
};

/** "20 Dec" for a catalog release date (date-only strings in UTC so they never shift a day); null when missing or invalid. */
export function formatRelease(releaseDate, locale = langOf()) {
  if (typeof releaseDate !== "string") return null;
  const at = releaseTime(releaseDate);
  if (!Number.isFinite(at)) return null;
  const opts = { day: "numeric", month: "short", ...(DATE_ONLY.test(releaseDate) ? { timeZone: "UTC" } : {}) };
  try { return new Intl.DateTimeFormat(locale, opts).format(new Date(at)); } catch { return new Intl.DateTimeFormat("en", opts).format(new Date(at)); }
}

/**
 * What the overlay shows after episode n: {kind: "upnext", plan, next} | {kind: "end", card} | null (old flow runs).
 * opts: {reduceMotion, screenReader} (autoplayNext comes from the stored settings).
 */
export function endPlan(catalog, state, now, seriesId, n, opts = {}) {
  const view = seriesCatalog(catalog, seriesId), series = allSeries(catalog).find((s) => s.id === seriesId);
  if (!view || !series) return null;
  const sv = seriesView(state, seriesId);
  const action = nextActionFor({ catalog: view, currentN: n, entitlements: sv.entitlements, now });
  if (action.type === "paywall") return null; // money on: the old flow opens the paywall
  const settings = state && state.settings ? state.settings : {};
  const plan = upNextPlan(action, { autoplayNext: settings.autoplayNext !== false, reduceMotion: !!opts.reduceMotion, screenReader: !!opts.screenReader });
  if (plan !== "none") {
    const ep = view.episodes.find((e) => e.n === action.n);
    return { kind: "upnext", plan, next: { n: action.n, title: ep && typeof ep.title === "string" && ep.title.trim() ? ep.title : null, poster: (ep && ep.poster) || null } };
  }
  const card = endCard(catalog, state, now, seriesId, n);
  return card ? { kind: "end", card, seriesTitle: typeof series.title === "string" ? series.title : "" } : null;
}

/** Remove the overlay (timers, listeners) and hide the root. Safe to call when nothing is shown. */
export function leave() {
  const c = current;
  if (!c) return;
  current = null;
  if (c.timer) clearInterval(c.timer);
  if (typeof globalThis.removeEventListener === "function") {
    globalThis.removeEventListener("popstate", c.onNav);
    globalThis.removeEventListener("hashchange", c.onNav);
  }
  c.root.replaceChildren();
  c.root.hidden = true;
}

function mount(root, layer, focusEl, onEsc) {
  leave();
  const prevFocus = globalThis.document ? document.activeElement : null;
  const onNav = () => leave(); // any navigation away (Back, links) closes the card
  current = { root, timer: null, onNav, prevFocus };
  if (typeof globalThis.addEventListener === "function") {
    globalThis.addEventListener("popstate", onNav);
    globalThis.addEventListener("hashchange", onNav);
  }
  layer.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") { ev.preventDefault(); onEsc(); }
    ev.stopPropagation(); // keys inside the card never reach the player's shortcuts
  });
  root.replaceChildren(layer);
  root.hidden = false;
  if (focusEl) focusEl.focus();
}

function goWatch(ctx, seriesId, n) { leave(); ctx.go({ name: "watch", seriesId, n }); }

function renderUpNext(root, ctx, seriesId, { plan, next }) {
  const t = ctx.t;
  const countdown = plan === "countdown";
  const hId = uid("upnext-h");
  let left = UP_NEXT_SEC;
  const play = () => goWatch(ctx, seriesId, next.n);
  const cancel = () => {
    const prev = current && current.prevFocus;
    leave();
    if (prev && prev.isConnected && typeof prev.focus === "function") prev.focus();
  };
  const secs = h("span", { class: "upnext__secs" }, String(left));
  const ring = countdown ? h("span", { class: "upnext__ring", "aria-hidden": "true" }, secs) : null;
  // Visible timer updates every second but is aria-hidden; the status below is written once (announced once, spec 2.12).
  const timerText = countdown ? h("span", { class: "upnext__timer", role: "timer", "aria-hidden": "true" }, t("upnext_starts", { s: left })) : null;
  const status = countdown ? h("span", { class: "sr-only", role: "status" }, t("upnext_starts", { s: UP_NEXT_SEC })) : null;
  const playBtn = h("button", { type: "button", class: "upnext__play", onclick: play },
    icon("play"), h("span", null, t(countdown ? "upnext_play_now" : "upnext_play_next")));
  const cancelBtn = h("button", { type: "button", class: "upnext__cancel", onclick: cancel }, t("upnext_cancel"));
  const card = h("section", { class: "upnext__card", "aria-labelledby": hId },
    h("div", { class: "upnext__row" },
      next.poster ? h("img", { class: "upnext__thumb", src: next.poster, alt: "" }) : null,
      h("div", { class: "upnext__text" },
        h("span", { class: "upnext__label" }, t("upnext_label")),
        h("h2", { id: hId, class: "upnext__title" }, next.title ? t("ep_label_title", { n: next.n, title: next.title }) : t("ep_label", { n: next.n })),
        timerText, status),
      ring),
    h("div", { class: "upnext__actions" }, playBtn, cancelBtn));
  const layer = h("div", { class: "upnext" }, h("div", { class: "upnext__scrim", "aria-hidden": "true" }), aiChip("lg"), card);
  mount(root, layer, playBtn, cancel);
  if (countdown) {
    const setP = (v) => { if (ring && ring.style && typeof ring.style.setProperty === "function") ring.style.setProperty("--upnext-p", String(v)); };
    setP(1);
    current.timer = setInterval(() => {
      left -= 1;
      if (left <= 0) { play(); return; }
      secs.textContent = String(left);
      timerText.textContent = t("upnext_starts", { s: left });
      setP(left / UP_NEXT_SEC);
    }, 1000);
  }
  return true;
}

function renderEnd(root, ctx, { card, seriesTitle }) {
  const t = ctx.t;
  const hId = uid("end-h");
  const home = () => { leave(); ctx.go({ name: "home" }); };
  const back = h("button", { type: "button", class: "endcard__back", "aria-label": t("end_back_home_aria"), onclick: home }, icon("back"));
  const eyebrow = card.allWatched || !seriesTitle
    ? t("player_ep_of", { n: card.n, total: card.total })
    : t("end_eyebrow", { series: seriesTitle, n: card.n, total: card.total });
  const h1 = h("h1", { id: hId, class: "endcard__title", tabindex: "-1" }, t("end_caught_up"));
  let nextLine = null, remind = null;
  if (card.next && !card.allWatched) {
    const date = formatRelease(card.next.releaseDate);
    // "Episode 4 · 20 Dec": the copy line with the date set apart (emphasised) as on the board.
    const [before, after = ""] = t("end_next_line", { n: card.next.n, date: "\u0000" }).split("\u0000");
    nextLine = h("p", { class: "endcard__next" }, before,
      date ? h("time", { class: "endcard__date", datetime: card.next.releaseDate }, date)
        : h("span", { class: "endcard__date endcard__date--tba" }, t("new_date_tba")), after);
    remind = reminderToggle({ seriesId: card.seriesId, n: card.next.n, at: card.next.releaseDate, ctx });
    remind.classList.add("endcard__remind");
  }
  const again = card.againN !== null
    ? h("button", { type: "button", class: "endcard__again", onclick: () => goWatch(ctx, card.seriesId, card.againN) }, icon("play"), h("span", null, t("end_watch_again")))
    : null;
  const section = h("section", { class: "endcard__body", "aria-labelledby": hId },
    h("span", { class: "endcard__eyebrow" }, eyebrow), h1, nextLine, remind, again);
  const layer = h("div", { class: "endcard" }, h("div", { class: "endcard__scrim", "aria-hidden": "true" }), back, section, aiChip("lg"));
  mount(root, layer, h1, home);
  return true;
}

/** Overlay entry (app.js onEnded). Returns true when it took over, false to let the old flow run. */
export function render(root, ctx, route = {}) {
  if (!root || !ctx || !route) return false;
  const plan = endPlan(ctx.catalog, ctx.store.get(), nowOf(ctx), route.seriesId, route.n,
    { reduceMotion: reduceMotion(), screenReader: typeof ctx.screenReader === "function" && ctx.screenReader() === true });
  if (!plan) return false;
  return plan.kind === "upnext" ? renderUpNext(root, ctx, route.seriesId, plan) : renderEnd(root, ctx, plan);
}
