// Pure My List / History / Reminders / Me selectors (ADR-010 decisions 2 and 6; spec 2.17, 2.18, 2.19, Q2, Q9) over a schema-3
// catalog (validateCatalog output) and device state v2 (sanitizeDevice output). No React. Twin of app/core/library.js.
// Pinned by shared/contract/library.cases.json. Items whose series or episode is not in the catalog are skipped (never invented).
// Released = the episode has a video (spec 3.1). Percent = round(position / duration * 100), clamped 0..100, only when duration > 0.
import type { AppState, CatalogV3, Episode, SeriesEntry } from "./types";
import { allSeries, releaseTime, seriesCatalog } from "./catalog";
import { isPlayable } from "./entitlements";
import { targetFor } from "./episodes";
import { cardOf } from "./home";
import type { Card } from "./home";
import { seriesView } from "./device";
import type { DeviceState } from "./device";

export const DAY_MS = 24 * 3600 * 1000;
/** App languages that have strings today. The Me "Language" row is hidden (null) while there is only one. */
export const APP_LANGUAGES: readonly string[] = ["en"];
const MAX_TZ_MIN = 14 * 60;
type Cat = CatalogV3 | null | undefined;
type Kind = "watch" | "continue" | "again";
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isObj = (x: unknown): x is Record<string, any> => x !== null && typeof x === "object" && !Array.isArray(x);
const arr = <T>(v: T[] | null | undefined): T[] => (Array.isArray(v) ? v : []);
const titleOf = (e: Episode): string | null => (typeof e.title === "string" && e.title.trim() ? e.title : null);
const genreOf = (s: SeriesEntry): string | null => { const g = arr(s.genres).find((x) => typeof x === "string" && x.trim()); return g ? g.trim() : null; };

export interface EpisodeRowBase { seriesId: string; n: number; title: string | null; seriesTitle: string; poster: string | null }
export interface FollowingRow extends Card { genre: string | null; total: number; released: number; cta: { n: number; kind: Kind } | null; positionSec: number | null; durationSec: number | null; percent: number | null }
export interface HistoryRow extends EpisodeRowBase { at: number; position: number; duration: number | null; finished: boolean; percent: number | null }
export interface HistoryGroup { key: string; date: string; rows: HistoryRow[] }
export interface ReminderRow extends EpisodeRowBase { releaseDate: string | null; at: number | null; released: boolean }
export interface DueReminder { id: string; seriesId: string; n: number; title: string | null; seriesTitle: string }
export interface MeValues { captions: "on" | "off"; speed: number; language: string | null; remindersCount: number }

/** id -> { s, i } for the catalog's series. */
function indexOf(catalog: Cat): Map<string, { s: SeriesEntry; i: number }> {
  const m = new Map<string, { s: SeriesEntry; i: number }>();
  allSeries(catalog).forEach((s, i) => { if (!m.has(s.id)) m.set(s.id, { s, i }); });
  return m;
}
const episodeOf = (s: SeriesEntry, n: unknown): Episode | null => arr(s.episodes).find((e) => e && e.n === n) || null;

/** round(position / duration * 100) clamped to 0..100; null without a positive duration or position. */
export function percentOf(position: unknown, duration: unknown): number | null {
  if (!num(position) || position < 0 || !num(duration) || duration <= 0) return null;
  return Math.min(100, Math.max(0, Math.round((position / duration) * 100)));
}

/** Shared episode-row fields. */
function episodeRow(s: SeriesEntry, e: Episode): EpisodeRowBase {
  return { seriesId: s.id, n: e.n, title: titleOf(e), seriesTitle: s.title, poster: e.poster || cardOf(s).poster };
}

/**
 * Following (My List), in My List order (newest first). Row = Card + { genre, total, released, cta: {n, kind}|null (Home button rule),
 * positionSec, durationSec, percent } where position/duration/percent belong to cta.n (null when unknown).
 * durationSec: catalog episode durationSec, else the latest history duration of that episode.
 */
export function followingRows(catalog: Cat, s: DeviceState, now: number): FollowingRow[] {
  const idx = indexOf(catalog), out: FollowingRow[] = [], seen = new Set<string>();
  for (const id of arr(s && s.myList)) {
    const hit = idx.get(id);
    if (!hit || seen.has(id)) continue;
    seen.add(id);
    const sr = hit.s, view = seriesView(s, id);
    // targetFor reads only last / progress / entitlements, which the series view carries.
    const cta = targetFor(seriesCatalog(catalog, id), view as unknown as AppState, now) || null;
    const p = cta ? view.progress[cta.n] : undefined;
    const positionSec = num(p) ? p : null;
    let durationSec: number | null = null;
    if (cta) {
      const e = episodeOf(sr, cta.n);
      const h = arr(s.history).find((x) => x.seriesId === id && x.n === cta.n);
      durationSec = e && num(e.durationSec) && e.durationSec > 0 ? e.durationSec : h && num(h.duration) && h.duration > 0 ? h.duration : null;
    }
    out.push({
      ...cardOf(sr), genre: genreOf(sr), total: arr(sr.episodes).length, released: arr(sr.episodes).filter(isPlayable).length,
      cta: cta ? { n: cta.n, kind: cta.kind } : null, positionSec, durationSec, percent: percentOf(positionSec, durationSec),
    });
  }
  return out;
}

/** Liked episodes, newest like first. Unknown or unreleased episodes are skipped (a row opens the Player). */
export function likedRows(catalog: Cat, s: DeviceState): EpisodeRowBase[] {
  const idx = indexOf(catalog), out: EpisodeRowBase[] = [];
  for (const l of arr(s && s.likes)) {
    const hit = isObj(l) ? idx.get(l.seriesId) : undefined;
    const e = hit ? episodeOf(hit.s, l.n) : null;
    if (hit && e && isPlayable(e)) out.push(episodeRow(hit.s, e));
  }
  return out;
}

/** Day index (days since 1970-01-01 in the shifted clock) -> "YYYY-MM-DD". */
const isoDay = (dayIndex: number) => new Date(dayIndex * DAY_MS).toISOString().slice(0, 10);

/**
 * History grouped by the viewer's local day, newest first. `tzOffsetMin` = minutes EAST of UTC (local = UTC + offset; the caller
 * passes `-new Date().getTimezoneOffset()`); invalid -> 0, clamped to +-14 h. Group = { key: "today"|"yesterday"|"YYYY-MM-DD",
 * date: "YYYY-MM-DD", rows }. Row = { seriesId, n, title, seriesTitle, poster, at, position, duration, finished, percent }.
 * Entries with a time after `now` are labelled by their date. Unknown series/episodes are skipped.
 */
export function historyGroups(catalog: Cat, s: DeviceState, now: number, tzOffsetMin: number): HistoryGroup[] {
  const off = (num(tzOffsetMin) ? Math.min(MAX_TZ_MIN, Math.max(-MAX_TZ_MIN, Math.round(tzOffsetMin))) : 0) * 60000;
  const idx = indexOf(catalog);
  const rows: { i: number; row: HistoryRow }[] = [];
  arr(s && s.history).forEach((h, i) => {
    const hit = isObj(h) ? idx.get(h.seriesId) : undefined;
    const e = hit ? episodeOf(hit.s, h.n) : null;
    if (!hit || !e || !num(h.at)) return;
    const duration = num(h.duration) ? h.duration : null;
    rows.push({ i, row: { ...episodeRow(hit.s, e), at: h.at, position: h.position, duration, finished: h.finished === true, percent: percentOf(h.position, duration) } });
  });
  rows.sort((a, b) => b.row.at - a.row.at || a.i - b.i);
  const today = num(now) ? Math.floor((now + off) / DAY_MS) : null;
  const groups: HistoryGroup[] = [];
  for (const { row } of rows) {
    const d = Math.floor((row.at + off) / DAY_MS);
    const date = isoDay(d);
    const key = today === null ? date : d === today ? "today" : d === today - 1 ? "yesterday" : date;
    const last = groups[groups.length - 1];
    if (last && last.date === date) last.rows.push(row);
    else groups.push({ key, date, rows: [row] });
  }
  return groups;
}

/**
 * Reminders (D-settings "Reminders" section, Q9), in stored order (newest first). Row = { seriesId, n, title, seriesTitle, poster,
 * releaseDate: catalog string|null, at: catalog release ms, else the stored at, else null, released }. Unknown episodes are skipped.
 */
export function reminderRows(catalog: Cat, s: DeviceState): ReminderRow[] {
  const idx = indexOf(catalog), out: ReminderRow[] = [];
  for (const r of arr(s && s.reminders)) {
    const hit = isObj(r) ? idx.get(r.seriesId) : undefined;
    const e = hit ? episodeOf(hit.s, r.n) : null;
    if (!hit || !e) continue;
    const t = releaseTime(e.releaseDate);
    out.push({
      ...episodeRow(hit.s, e), releaseDate: num(t) ? (e.releaseDate as string) : null,
      at: num(t) ? t : num(r.at) ? r.at : null, released: isPlayable(e),
    });
  }
  return out;
}

/** Reminders whose episode is now released (has a video): -> [{ id: "seriesId:n", seriesId, n, title, seriesTitle }]. */
export function dueReminders(catalog: Cat, s: DeviceState): DueReminder[] {
  return reminderRows(catalog, s).filter((r) => r.released)
    .map((r) => ({ id: `${r.seriesId}:${r.n}`, seriesId: r.seriesId, n: r.n, title: r.title, seriesTitle: r.seriesTitle }));
}

/** Me row values (spec 2.18): captions "on"|"off", speed (number; UI formats "1.0x"), language (captionLang, null = hide the row), remindersCount. */
export function meValues(catalog: Cat, s: DeviceState): MeValues {
  const st: Record<string, any> = isObj(s) && isObj(s.settings) ? s.settings : {};
  return {
    captions: st.captions === false ? "off" : "on",
    speed: num(st.speed) ? st.speed : 1,
    language: APP_LANGUAGES.length > 1 && typeof st.captionLang === "string" ? st.captionLang : null,
    remindersCount: reminderRows(catalog, s).length,
  };
}
