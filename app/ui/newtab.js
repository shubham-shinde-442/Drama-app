// Home > New (W2-11; spec 2.5, board New.dc.html): "Coming soon" rows (one per unreleased episode, episode order, date or
// "Date to be announced", Remind me toggle from ui/reminders.js) and "New releases" (released episodes newest first, poster +
// AI chip + "EP 3 · The Key" + series, "New" tag by the 30-day rule). An empty section is not rendered; both empty ->
// "No series yet.". Header, sub-tabs and tab bar belong to the shell. Strings only via ctx.tm/ctx.t (copy keys); no innerHTML.
import { h, aiChip, tagEl, tagText } from "./kit.js";
import { reminderToggle } from "./reminders.js";
import { newReleases, comingSoon } from "../core/home.js";
import { buildHash } from "../core/router.js";

const nowOf = (ctx) => (typeof ctx.now === "function" ? ctx.now() : Number.isSafeInteger(ctx.now) ? ctx.now : Date.now());
const trOf = (ctx) => (typeof ctx.tm === "function" ? ctx.tm : typeof ctx.t === "function" ? ctx.t : (k) => k);
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Short release date for a coming-soon row ("Dec 20"; year added when it is not the current year). A date-only catalog value
 * is a calendar day, so it is formatted in UTC (no off-by-one in western time zones). Returns "" when it cannot format.
 */
export function formatRelease(releaseDate, at, now, lang) {
  if (!Number.isFinite(at)) return "";
  const tz = typeof releaseDate === "string" && DATE_ONLY.test(releaseDate) ? "UTC" : undefined;
  const sameYear = new Date(at).getUTCFullYear() === new Date(now).getUTCFullYear();
  const opts = { month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }), ...(tz ? { timeZone: tz } : {}) };
  try { return new Intl.DateTimeFormat(lang || undefined, opts).format(new Date(at)); } catch { return ""; }
}

const langOf = () => {
  const d = typeof document !== "undefined" && document.documentElement;
  return (d && d.getAttribute && d.getAttribute("lang")) || undefined;
};

function soonRow(row, ctx, tr, now) {
  const date = row.at !== null ? formatRelease(row.releaseDate, row.at, now, langOf()) : "";
  const when = date
    ? h("time", { class: "newtab-soon__date", datetime: row.releaseDate }, date)
    : h("span", { class: "newtab-soon__date newtab-soon__date--tba" }, tr("new_date_tba"));
  return h("li", { class: "newtab-soon__item" },
    when,
    h("div", { class: "newtab-soon__card" },
      h("span", { class: "newtab-soon__series" }, row.seriesTitle),
      h("span", { class: "newtab-soon__ep" }, tr("ep_short_n", { n: row.n })),
      h("span", { class: "newtab-soon__tag" }, tr("new_coming_soon"))),
    reminderToggle({ seriesId: row.seriesId, n: row.n, at: row.releaseDate, ctx }));
}

function releaseCard(item, tr) {
  const label = item.title ? tr("ep_short", { n: item.n, title: item.title }) : tr("ep_short_n", { n: item.n });
  const tag = item.isNew ? "new" : null;
  const name = [label, item.seriesTitle, tag ? tagText(tag) : ""].filter(Boolean).join(", ");
  return h("li", { class: "newtab-rel__item" },
    h("a", { class: "newtab-rel__card", href: buildHash({ name: "watch", seriesId: item.seriesId, n: item.n }), "aria-label": name },
      h("span", { class: "newtab-rel__art" },
        item.poster ? h("img", { class: "newtab-rel__img", src: item.poster, alt: "", loading: "lazy", decoding: "async" }) : null,
        tag ? tagEl(tag) : null,
        aiChip("sm")),
      h("span", { class: "newtab-rel__title", "aria-hidden": "true" }, label),
      h("span", { class: "newtab-rel__series", "aria-hidden": "true" }, item.seriesTitle)));
}

function section(id, title, list) {
  return h("section", { class: "newtab__section", "aria-labelledby": id },
    h("h2", { id, class: "newtab__h" }, title), list);
}

/** Screen entry (shell): fills root with the New sub-tab content for the current catalog, device state and clock. */
export function render(root, ctx) {
  const tr = trOf(ctx), now = nowOf(ctx), catalog = ctx.catalog;
  const soon = comingSoon(catalog, now), rel = newReleases(catalog, now);
  const parts = [];
  if (soon.length) parts.push(section("newtab-soon-h", tr("new_coming_soon"), h("ul", { class: "newtab-soon" }, soon.map((r) => soonRow(r, ctx, tr, now)))));
  if (rel.length) parts.push(section("newtab-rel-h", tr("shelf_new_releases"), h("ul", { class: "newtab-rel" }, rel.map((x) => releaseCard(x, tr)))));
  if (!parts.length) parts.push(h("p", { class: "newtab__empty" }, tr("home_empty_series")));
  root.replaceChildren(h("div", { class: "newtab" }, ...parts));
}

export function leave() {}
