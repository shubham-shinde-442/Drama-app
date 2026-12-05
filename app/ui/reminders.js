// Web reminders (W2-04; ADR-010 decision 6; spec 2.5, 2.11, 2.12 caught-up, Q2, Q9): the "Remind me" toggle and the
// on-start "Episode {n} is out" toasts. State goes through the pure deviceActions via ctx.store.update; nothing leaves the device.
// With a release date, turning a reminder on also downloads a calendar file (core/ics.js). Strings only via ctx.t (copy keys).
import { h, icon, toggleButton } from "./kit.js";
import { buildIcs, icsFileName } from "../core/ics.js";
import { allSeries, releaseTime } from "../core/catalog.js";
import { dueReminders } from "../core/library.js";
import { setReminder, removeReminder, takeDueReminders } from "../core/deviceActions.js";

const nowOf = (ctx) => (typeof ctx.now === "function" ? ctx.now() : Number.isSafeInteger(ctx.now) ? ctx.now : Date.now());
const tOf = (ctx) => (typeof ctx.t === "function" ? ctx.t : (k) => k);
const hasReminder = (s, seriesId, n) => !!(s && Array.isArray(s.reminders) && s.reminders.some((r) => r && r.seriesId === seriesId && r.n === n));

/** Catalog lookup -> { series, episode } (either may be null). */
function find(catalog, seriesId, n) {
  const series = allSeries(catalog).find((s) => s.id === seriesId) || null;
  const episode = series && Array.isArray(series.episodes) ? series.episodes.find((e) => e && e.n === n) || null : null;
  return { series, episode };
}

/**
 * Default download: Blob + object URL + a temporary <a download> clicked once (a navigation, not a fetch; no innerHTML).
 * Belief, not browser-verified: CSP default-src 'none' does not block it (manager checks Chrome, Safari, Firefox).
 */
export function downloadFile(name, text, type = "text/calendar;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h("a", { href: url, download: name, hidden: true });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000); // Safari needs the URL alive while the download starts
}

/**
 * The reminder's calendar file, or null when there is no valid release date (no date -> no file, spec Q2).
 * at: the catalog releaseDate string ("YYYY-MM-DD" or ISO with offset); else the episode's own releaseDate is used.
 */
export function reminderIcs({ seriesId, n, at, ctx }) {
  const t = tOf(ctx);
  const { series, episode } = find(ctx.catalog, seriesId, n);
  const releaseDate = typeof at === "string" ? at : episode && episode.releaseDate;
  const seriesTitle = series && typeof series.title === "string" ? series.title : "";
  const appName = ctx.catalog && ctx.catalog.app && typeof ctx.catalog.app.name === "string" ? ctx.catalog.app.name : t("app_name");
  const text = buildIcs({
    seriesId, seriesTitle, n, episodeTitle: episode && episode.title, releaseDate, appName, now: nowOf(ctx),
    summary: [seriesTitle, t("ep_label", { n })].filter(Boolean).join(" · "),
  });
  return text ? { name: icsFileName(seriesId, n), text } : null;
}

/**
 * Remind me toggle (spec 2.5): off "Remind me" / aria "Remind me about episode {n}", on "Reminder set" + check icon /
 * aria "Reminder set for episode {n}", aria-pressed. Persists via setReminder/removeReminder. Turning on downloads the
 * .ics only when a release date exists, then toasts "Reminder set". `download(name, text)` is injectable (tests).
 * at: catalog releaseDate string, epoch ms, or null. Returns the button; button.refresh() re-reads the store.
 */
export function reminderToggle({ seriesId, n, at = null, ctx, download = downloadFile }) {
  const t = tOf(ctx);
  const store = ctx.store;
  const atMs = typeof at === "string" ? (Number.isFinite(releaseTime(at)) ? releaseTime(at) : null)
    : Number.isSafeInteger(at) && at >= 0 ? at : null;
  let b;
  const paint = (on) => {
    b.setPressed(on);
    b.setAttribute("aria-label", t(on ? "remind_set_aria" : "remind_me_aria", { n }));
    b.replaceChildren(...[on ? icon("check") : icon("bell"), h("span", { class: "kit-toggle__label" }, t(on ? "remind_set" : "remind_me"))]);
  };
  const onToggle = (on) => {
    if (on) {
      const next = store.update((s) => setReminder(s, seriesId, n, atMs, nowOf(ctx)));
      if (!hasReminder(next, seriesId, n)) { paint(false); return; } // refused (invalid or MAX_REMINDERS): stay off
      paint(true);
      const file = reminderIcs({ seriesId, n, at, ctx });
      if (file) { try { download(file.name, file.text); } catch { /* blocked download: toast-only, state kept */ } }
      if (typeof ctx.toast === "function") ctx.toast(t("remind_set"));
    } else {
      const next = store.update((s) => removeReminder(s, seriesId, n));
      paint(hasReminder(next, seriesId, n));
    }
  };
  b = toggleButton({ label: null, pressed: false, onToggle });
  b.classList.add("reminder-toggle");
  b.refresh = () => paint(hasReminder(store.get(), seriesId, n));
  b.refresh();
  return b;
}

/**
 * On app start (decision 6): one "Episode {n} is out" toast per reminder whose episode is now released, then those
 * reminders are cleared (takeDueReminders) so each shows once. Returns the due rows.
 */
export function announceDue(ctx) {
  const t = tOf(ctx);
  const rows = dueReminders(ctx.catalog, ctx.store.get());
  if (!rows.length) return rows;
  for (const r of rows) if (typeof ctx.toast === "function") ctx.toast(t("toast_episode_out", { n: r.n }));
  ctx.store.update((s) => takeDueReminders(s, rows));
  return rows;
}
