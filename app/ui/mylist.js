// My List (spec 2.17, boards My-list, D-listempty, D-liked, D-history, G-weblibrary) (W2-20).
// Screen (phone/tablet): render(#scr-mylist, ctx, route) + leave(). Desktop: the shell opens sheet "mylist" with {side: true}:
// render(#sheets, ctx, {side, name, inertEls, opener?}) builds a side sheet (dialog.js createSheet side variant) and returns a
// handle; closing it by the viewer (Close, Esc, scrim) calls ctx.back(), closing it from the shell (route change) does not.
// Data: core/library.js selectors; changes: core/deviceActions.js through ctx.store.update; Undo via the toast action.
// DOM through ui/kit.js (no innerHTML, no style= attributes). Strings: copy keys only.
import { h, icon, aiChip, segmentTabs, uid, formatTime } from "./kit.js";
import { createSheet } from "../dialog.js";
import { followingRows, likedRows, historyGroups } from "../core/library.js";
import { removeFromMyList, restoreMyList, removeLike, restoreLike, clearHistory, restoreHistory } from "../core/deviceActions.js";
import { buildHash } from "../core/router.js";

export const SEGMENTS = ["following", "liked", "history"];
const CTA_KEYS = { watch: "cta_play_ep", continue: "cta_continue_ep", again: "cta_again" };
/** Footer links of the desktop side sheet (G-weblibrary). */
const FOOTER = [["settings", "profile_settings"], ["about", "about_title"], ["terms", "me_terms"], ["privacy", "me_privacy"]];

let lastSegment = "following"; // the segment survives leaving and coming back in one session
let screen = null; // mounted screen view (phone/tablet), for leave()

/** "Episode 2 · Say Your Side" (or "Episode 2" without a title). */
export const episodeLine = (t, row) => (row.title ? t("ep_label_title", { n: row.n, title: row.title }) : t("ep_label", { n: row.n }));
/** History group heading: "Today", "Yesterday", else the date in the viewer's locale (data, not copy). */
export function groupLabel(t, g) {
  if (g.key === "today") return t("history_today");
  if (g.key === "yesterday") return t("history_yesterday");
  try { return new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(Date.parse(g.date)); } catch { return g.date; }
}

function poster(src) {
  return h("span", { class: "ml-poster" }, src ? h("img", { class: "ml-poster__img", src, alt: "", loading: "lazy", decoding: "async" }) : null, aiChip("sm"));
}
function bar(label, percent) {
  const fill = h("span", { class: "ml-bar__fill" });
  fill.style.width = `${percent}%`;
  return h("span", { class: "ml-bar", role: "progressbar", "aria-label": label, "aria-valuenow": String(percent), "aria-valuemin": "0", "aria-valuemax": "100" }, fill);
}
function empty(t, titleKey, lineKey, hTag) {
  return h("div", { class: "ml-empty" },
    h("span", { class: "ml-empty__icon", "aria-hidden": "true" }, icon("mylist")),
    h(hTag, { class: "ml-empty__title" }, t(titleKey)),
    lineKey ? h("p", { class: "ml-empty__line" }, t(lineKey)) : null,
    h("a", { class: "kit-btn kit-btn--primary ml-empty__cta", href: "#/" }, t("browse_series")));
}

/**
 * Builds the My List view (header action, tablist, 3 panels) and keeps it in sync with the store.
 * side: inside the desktop side sheet (title comes from the sheet; section headings one level lower).
 * Returns { el, destroy() }.
 */
export function createMyList(ctx, { side = false, scroller = null } = {}) {
  const { t, store } = ctx;
  const time = () => (typeof ctx.now === "function" ? ctx.now() : Date.now());
  const hGroup = side ? "h3" : "h2";
  let segment = SEGMENTS.includes(lastSegment) ? lastSegment : "following";
  let editing = false;
  const scrollPos = {};
  const getScroll = () => (scroller ? scroller.scrollTop || 0 : globalThis.scrollY || 0);
  const setScroll = (y) => { if (scroller) scroller.scrollTop = y; else if (typeof globalThis.scrollTo === "function") { try { globalThis.scrollTo(0, y); } catch { /* no window */ } } };

  const editBtn = h("button", { type: "button", class: "kit-btn kit-btn--secondary ml-action", onclick: () => { editing = !editing; paint(); } });
  const clearBtn = h("button", { type: "button", class: "kit-btn kit-btn--secondary ml-action", onclick: onClear }, t("history_clear"));
  const actions = h("div", { class: "ml-actions" }, editBtn, clearBtn);

  const panels = {};
  for (const id of SEGMENTS) panels[id] = h("div", { class: "ml-panel", role: "tabpanel", id: uid("ml-panel"), tabindex: "-1" });
  const tabs = segmentTabs(SEGMENTS.map((id) => ({ id, label: t("mylist_" + id), panel: panels[id].id })), segment,
    { label: t("mylist_sections_aria"), onSelect: (id) => select(id) });
  tabs.classList.add("ml-tabs");
  tabs.querySelectorAll('[role="tab"]').forEach((b, i) => panels[SEGMENTS[i]].setAttribute("aria-labelledby", b.id));

  const el = side
    ? h("div", { class: "ml ml--side" }, tabs, actions, ...SEGMENTS.map((id) => panels[id]),
      h("nav", { class: "ml-footer", "aria-label": t("footer_links_aria") },
        FOOTER.map(([name, key]) => h("a", { class: "ml-footer__link", href: buildHash({ name }) }, t(key)))))
    : h("div", { class: "ml" }, h("header", { class: "ml-head" }, h("h1", { class: "ml-head__title" }, t("mylist_title")), actions),
      tabs, ...SEGMENTS.map((id) => panels[id]));

  function select(id) {
    if (id === segment) return;
    scrollPos[segment] = getScroll();
    segment = lastSegment = id;
    if (editing) editing = false;
    paint();
    setScroll(scrollPos[id] || 0);
  }

  // ---- Following ----
  function followingPanel(rows) {
    if (!rows.length) return empty(t, "mylist_empty_title", "mylist_empty_line", side ? "h3" : "h2");
    return h("ul", { class: "ml-list" }, rows.map((r) => {
      const showProgress = r.cta && r.positionSec !== null;
      return h("li", { class: "ml-item" },
        h("div", { class: "ml-row" },
          h("a", { class: "ml-row__link", href: buildHash({ name: "series", seriesId: r.seriesId }) },
            poster(r.poster),
            h("span", { class: "ml-row__text" },
              h("span", { class: "ml-row__title" }, r.title),
              r.genre ? h("span", { class: "ml-row__meta" }, r.genre) : null,
              showProgress ? h("span", { class: "ml-row__meta" }, t("mylist_row_progress", { n: r.cta.n, total: r.total, time: formatTime(r.positionSec) })) : null,
              showProgress && r.percent !== null ? bar(t("player_progress_aria", { n: r.cta.n }), r.percent) : null),
            icon("chevron")),
          editing ? h("button", { type: "button", class: "kit-iconbtn ml-remove", "aria-label": t("mylist_remove_aria", { series: r.title }),
            onclick: () => onRemove(r.seriesId) }, icon("close")) : null),
        r.cta ? h("a", { class: "kit-btn kit-btn--primary ml-cta", href: buildHash({ name: "watch", seriesId: r.seriesId, n: r.cta.n }) },
          icon("play"), h("span", null, t(CTA_KEYS[r.cta.kind] || "cta_play_ep", { n: r.cta.n }))) : null);
    }));
  }
  function onRemove(seriesId) {
    const index = store.get().myList.indexOf(seriesId);
    if (index < 0) return;
    const at = [...panels.following.querySelectorAll(".ml-remove")].findIndex((b) => b === doc().activeElement);
    store.update((s) => removeFromMyList(s, seriesId));
    ctx.toast(t("toast_removed_mylist"), { action: { label: t("toast_undo"), onAction: () => store.update((s) => restoreMyList(s, seriesId, index)) } });
    focusAfter(".ml-remove", at < 0 ? 0 : at);
  }

  // ---- Liked ----
  function likedPanel(rows) {
    if (!rows.length) return empty(t, "liked_empty_title", null, side ? "h3" : "h2");
    return h("ul", { class: "ml-list" }, rows.map((r) => h("li", { class: "ml-item" },
      h("div", { class: "ml-row" },
        h("a", { class: "ml-row__link", href: buildHash({ name: "watch", seriesId: r.seriesId, n: r.n }) },
          poster(r.poster),
          h("span", { class: "ml-row__text" },
            h("span", { class: "ml-row__title" }, episodeLine(t, r)),
            h("span", { class: "ml-row__meta" }, r.seriesTitle))),
        h("button", { type: "button", class: "kit-iconbtn ml-unlike", "aria-label": t("liked_unlike_aria", { n: r.n }),
          onclick: () => onUnlike(r.seriesId, r.n) }, icon("heart"))))));
  }
  function onUnlike(seriesId, n) {
    const index = store.get().likes.findIndex((l) => l && l.seriesId === seriesId && l.n === n);
    if (index < 0) return;
    const at = [...panels.liked.querySelectorAll(".ml-unlike")].findIndex((b) => b === doc().activeElement);
    store.update((s) => removeLike(s, seriesId, n));
    ctx.toast(t("toast_like_removed"), { action: { label: t("toast_undo"), onAction: () => store.update((s) => restoreLike(s, seriesId, n, index)) } });
    focusAfter(".ml-unlike", at < 0 ? 0 : at);
  }

  // ---- History ----
  function historyPanel(groups) {
    if (!groups.length) return empty(t, "history_empty_title", null, side ? "h3" : "h2");
    return h("div", { class: "ml-history" }, groups.map((g) => {
      const hid = uid("ml-day");
      return h("section", { class: "ml-group", "aria-labelledby": hid },
        h(hGroup, { class: "ml-group__title", id: hid }, groupLabel(t, g)),
        h("ul", { class: "ml-list" }, g.rows.map((r) => h("li", { class: "ml-item" },
          h("a", { class: "ml-row ml-row__link", href: buildHash({ name: "watch", seriesId: r.seriesId, n: r.n }) },
            poster(r.poster),
            h("span", { class: "ml-row__text" },
              h("span", { class: "ml-row__title" }, episodeLine(t, r)),
              r.finished
                ? h("span", { class: "ml-row__meta ml-row__meta--done" }, icon("check"), h("span", null, t("history_watched")))
                : h("span", { class: "ml-row__meta" }, r.duration !== null
                  ? t("history_stopped", { series: r.seriesTitle, pos: formatTime(r.position), dur: formatTime(r.duration) })
                  : r.seriesTitle),
              !r.finished && r.percent !== null ? bar(t("history_percent_aria", { p: r.percent }), r.percent) : null))))));
    }));
  }
  function onClear() {
    const prev = store.get().history;
    if (!prev.length) return;
    store.update((s) => clearHistory(s));
    ctx.toast(t("toast_history_cleared"), { action: { label: t("toast_undo"), onAction: () => store.update((s) => restoreHistory(s, prev)) } });
    const sel = tabs.querySelector('[aria-selected="true"]'); if (sel) sel.focus();
  }

  const doc = () => el.ownerDocument || globalThis.document;
  /** After a row is removed: focus the same control on the row now at that place, else the previous one, else the tab. */
  function focusAfter(sel, i) {
    const list = [...panels[segment].querySelectorAll(sel)];
    const target = list[Math.min(i, list.length - 1)] || (editBtn.hidden ? null : editBtn) || tabs.querySelector('[aria-selected="true"]');
    if (target) target.focus();
  }

  function paint() {
    const s = store.get(), now = time();
    const following = followingRows(ctx.catalog, s, now);
    const liked = likedRows(ctx.catalog, s);
    const groups = historyGroups(ctx.catalog, s, now, -new Date(now).getTimezoneOffset());
    if (!following.length) editing = false;
    panels.following.replaceChildren(followingPanel(following));
    panels.liked.replaceChildren(likedPanel(liked));
    panels.history.replaceChildren(historyPanel(groups));
    for (const id of SEGMENTS) panels[id].hidden = id !== segment;
    tabs.select(segment);
    editBtn.textContent = t(editing ? "mylist_done" : "mylist_edit");
    editBtn.hidden = segment !== "following" || !following.length;
    clearBtn.hidden = segment !== "history" || !groups.length;
    actions.hidden = editBtn.hidden && clearBtn.hidden;
    el.classList.toggle("ml--editing", editing);
  }

  paint();
  const unsub = typeof store.subscribe === "function" ? store.subscribe(() => paint()) : null;
  return { el, tabs, panels, paint, destroy() { if (unsub) unsub(); } };
}

/** Screen (phone/tablet) or, with route.side, the desktop side sheet. */
export function render(root, ctx, route = {}) {
  if (route && route.side) return renderSheet(root, ctx, route);
  leave();
  screen = createMyList(ctx);
  root.replaceChildren(screen.el);
  return undefined;
}

export function leave() {
  if (screen) { screen.destroy(); screen = null; }
}

function renderSheet(root, ctx, params) {
  const { t } = ctx;
  let fromShell = false, view = null;
  const sheet = createSheet({
    title: t("mylist_title"),
    closeLabel: t("library_close"),
    side: true,
    inertEls: params.inertEls || [],
    onClose: () => {
      if (view) view.destroy();
      sheet.el.remove();
      if (!fromShell && typeof ctx.back === "function") ctx.back();
    },
  });
  sheet.el.classList.add("ml-scrim");
  sheet.sheet.classList.add("ml-sheet");
  view = createMyList(ctx, { side: true, scroller: sheet.body });
  sheet.body.append(view.el);
  root.append(sheet.el);
  sheet.open(params.opener || (root.ownerDocument || document).activeElement);
  return {
    el: sheet.el, sheet: sheet.sheet, view,
    isOpen: () => sheet.isOpen(),
    /** The shell closes sheets with close(false) on every route change: no back() then. */
    close(restore = true) { fromShell = true; return sheet.close(restore); },
  };
}
