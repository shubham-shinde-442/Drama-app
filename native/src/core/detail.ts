// Pure series-detail, episode tile/sheet, end-card, up-next and For You feed selectors over a schema-3 catalog
// (validateCatalog output) and device state v2 (ADR-010 decision 2). No React. Port of app/core/detail.js;
// both are checked against shared/contract/detail.cases.json. Returns data (numbers, ids, status keys), never UI strings:
// the screens format with copy keys (detail_meta, detail_out, detail_next_arrives, tile_*_aria, sheet_episodes_range, end_*, upnext_*).
// Replaces seriesDetail.ts / playerUi.ts UP_NEXT_MS for the free-mode screens (those stay until later WPs retire them).
import type { AppState, CatalogV3, Episode, SeriesEntry } from "./types";
import { seriesCatalog, allSeries } from "./catalog";
import { isPlayable, moneyOn, monetizationOf } from "./entitlements";
import { targetFor } from "./episodes";
import { seriesView, type DeviceState } from "./device";

/** Episodes sheet: range tabs of this size, only when a series has more episodes than this (spec 2.13). */
export const RANGE_SIZE = 25;
/** Up-next countdown (spec 2.12 "Starts in 5 s"). playerUi.ts UP_NEXT_MS (3 s) is retired by a later WP. */
export const UP_NEXT_SEC = 5;
export const UP_NEXT_MS = UP_NEXT_SEC * 1000;

type Cat = CatalogV3 | null | undefined;
type State = DeviceState | null | undefined;
export type Cta = { n: number; kind: "watch" | "continue" | "again" } | null;
export interface NextArrives { n: number; releaseDate: string | null }
export interface DetailMeta { genre: string | null; total: number; free: boolean; comingSoon: boolean }
export interface SeriesDetail {
  seriesId: string; title: string; tagline: string | null; synopsis: string | null; aiLabel: string | null; art: string | null;
  meta: DetailMeta; cta: Cta; released: number; total: number; comingSoonOnly: boolean; nextArrives: NextArrives | null;
}
export type TileStatus = "watched" | "inprogress" | "available" | "soon" | "playing";
export interface EpisodeTile { n: number; title: string | null; status: TileStatus }
export interface EpisodeRange { from: number; to: number }
export interface EpisodeSheet { seriesId: string; total: number; released: number; tiles: EpisodeTile[]; ranges: EpisodeRange[]; selected: number | null }
export interface EndCard { seriesId: string; n: number; total: number; released: number; next: NextArrives | null; allWatched: boolean; againN: number | null }
export type UpNextPlan = "countdown" | "manual" | "none";
export interface UpNextOpts { autoplayNext?: boolean; reduceMotion?: boolean; screenReader?: boolean }
export type FeedItem = { kind: "episode"; seriesId: string; n: number } | { kind: "end"; seriesId: string; n: number };

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const str = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const view = (state: State, id: string) => seriesView(state as DeviceState, id);
const target = (catalog: Cat, id: string, state: State, now: number): Cta =>
  targetFor(seriesCatalog(catalog, id), view(state, id) as unknown as AppState, now);

/** The series entry and its episodes, or null when the id is unknown. */
function seriesOfId(catalog: Cat, seriesId: string): { s: SeriesEntry; eps: Episode[] } | null {
  const s = allSeries(catalog).find((x) => x.id === seriesId);
  return s ? { s, eps: Array.isArray(s.episodes) ? s.episodes : [] } : null;
}
const releasedCount = (eps: Episode[]) => eps.filter(isPlayable).length;
const firstSoon = (eps: Episode[], afterN = 0): NextArrives | null => {
  const e = eps.find((x) => x.n > afterN && !isPlayable(x));
  return e ? { n: e.n, releaseDate: str(e.releaseDate) ? e.releaseDate : null } : null;
};

/**
 * Series detail (spec 2.11). null for an unknown series.
 * meta parts: {genre|null, total, free (money off), comingSoon}; synopsis null when missing (element hidden);
 * cta = Home button rule {n, kind: watch|continue|again}|null; comingSoonOnly = nothing released (no Play CTA);
 * nextArrives = first unreleased episode {n, releaseDate|null} (null date -> "Date to be announced"), null when all are out.
 */
export function seriesDetail(catalog: Cat, state: State, now: number, seriesId: string): SeriesDetail | null {
  const x = seriesOfId(catalog, seriesId);
  if (!x) return null;
  const { s, eps } = x;
  const released = releasedCount(eps), total = eps.length, comingSoonOnly = released === 0;
  const genre = Array.isArray(s.genres) && str(s.genres[0]) ? s.genres[0].trim() : null;
  return {
    seriesId: s.id,
    title: s.title,
    tagline: str(s.tagline) ? s.tagline : null,
    synopsis: str(s.synopsis) ? s.synopsis : null,
    aiLabel: str(s.aiLabel) ? s.aiLabel : null,
    art: s.heroArt || s.poster || null,
    meta: { genre, total, free: !moneyOn(monetizationOf(s)), comingSoon: comingSoonOnly },
    cta: target(catalog, s.id, state, now),
    released,
    total,
    comingSoonOnly,
    nextArrives: firstSoon(eps),
  };
}

/**
 * One tile per catalog episode, in order: {n, title|null (released only), status}.
 * status: playing (released and n === playingN) > soon (not released) > inprogress (saved position) > watched (finished) > available.
 */
export function episodeTiles(catalog: Cat, state: State, now: number, seriesId: string, playingN: number | null = null): EpisodeTile[] {
  const x = seriesOfId(catalog, seriesId);
  if (!x) return [];
  const v = view(state, x.s.id), done = new Set(v.finished);
  return x.eps.map((e) => {
    const open = isPlayable(e);
    const status: TileStatus = !open ? "soon" : e.n === playingN ? "playing" : num(v.progress[e.n]) ? "inprogress" : done.has(e.n) ? "watched" : "available";
    return { n: e.n, title: open && str(e.title) ? e.title : null, status };
  });
}

/** Range tabs [{from, to}] of RANGE_SIZE, only when total > RANGE_SIZE (else []). */
export function episodeRanges(total: number): EpisodeRange[] {
  const out: EpisodeRange[] = [];
  if (!Number.isInteger(total) || total <= RANGE_SIZE) return out;
  for (let from = 1; from <= total; from += RANGE_SIZE) out.push({ from, to: Math.min(from + RANGE_SIZE - 1, total) });
  return out;
}

/**
 * Episodes sheet (spec 2.13): {seriesId, total, released, tiles (all, currentN = playing), ranges, selected}.
 * selected = index of the range holding currentN (0 when currentN is outside every range), null when there are no ranges.
 */
export function episodeSheet(catalog: Cat, state: State, now: number, seriesId: string, currentN: number | null = null): EpisodeSheet | null {
  const x = seriesOfId(catalog, seriesId);
  if (!x) return null;
  const total = x.eps.length, ranges = episodeRanges(total);
  const i = num(currentN) ? ranges.findIndex((r) => currentN >= r.from && currentN <= r.to) : -1;
  return {
    seriesId: x.s.id, total, released: releasedCount(x.eps),
    tiles: episodeTiles(catalog, state, now, seriesId, currentN),
    ranges, selected: ranges.length ? Math.max(i, 0) : null,
  };
}

/**
 * Caught-up end card (spec 2.12 C-endcard) after episode currentN. null when it is not a caught-up moment
 * (unknown series/episode, or the next episode is playable: that is up-next).
 * next = the following unreleased episode {n, releaseDate|null} (Remind me), null when currentN is the last episode.
 * allWatched = every episode is out and finished (currentN counts as finished). againN = "Watch again from Episode N".
 */
export function endCard(catalog: Cat, state: State, now: number, seriesId: string, currentN: number): EndCard | null {
  const x = seriesOfId(catalog, seriesId);
  if (!x) return null;
  const { eps } = x;
  const i = eps.findIndex((e) => e.n === currentN);
  if (i < 0) return null;
  const after = eps[i + 1];
  if (after && isPlayable(after)) return null;
  const done = new Set([...view(state, x.s.id).finished, currentN]);
  const released = releasedCount(eps), total = eps.length;
  const first = eps.find(isPlayable);
  return {
    seriesId: x.s.id, n: currentN, total, released,
    next: after ? { n: after.n, releaseDate: str(after.releaseDate) ? after.releaseDate : null } : null,
    allWatched: released === total && eps.every((e) => done.has(e.n)),
    againN: first ? first.n : null,
  };
}

/**
 * What the player does at the end of an episode (spec 2.12 C-upnext). next = nextActionFor result ({type, n}) or null.
 * "none": nothing playable next. "manual": card with Play next + Cancel (Reduce Motion, screen reader, or setting off).
 * "countdown": UP_NEXT_SEC countdown then auto-play. Missing options: autoplay on, reduce motion and screen reader off.
 */
export function upNextPlan(next: { type?: string; n?: number | null } | null | undefined, opts: UpNextOpts | null = {}): UpNextPlan {
  if (!next || typeof next !== "object" || next.type !== "play" || !Number.isInteger(next.n) || (next.n as number) < 1) return "none";
  const o: UpNextOpts = opts && typeof opts === "object" ? opts : {};
  return o.autoplayNext === false || o.reduceMotion === true || o.screenReader === true ? "manual" : "countdown";
}

/**
 * For You feed (spec 2.10). One series: its released episodes in order [{kind:"episode", seriesId, n}], then
 * {kind:"end", seriesId, n: last released n} (end card; the UI loops past it to the first item). Nothing released -> [].
 * Two or more series: one item per series in catalog order, its next episode to watch (Home button rule); series with nothing playable are skipped.
 */
export function feedItems(catalog: Cat, state: State, now: number): FeedItem[] {
  const list = allSeries(catalog);
  if (list.length === 1) {
    const s = list[0], open = (s.episodes || []).filter(isPlayable);
    if (!open.length) return [];
    return [...open.map((e): FeedItem => ({ kind: "episode", seriesId: s.id, n: e.n })), { kind: "end", seriesId: s.id, n: open[open.length - 1].n }];
  }
  const out: FeedItem[] = [];
  for (const s of list) {
    const t = target(catalog, s.id, state, now);
    if (t) out.push({ kind: "episode", seriesId: s.id, n: t.n });
  }
  return out;
}
