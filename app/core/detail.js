// Pure series-detail, episode tile/sheet, end-card, up-next and For You feed selectors over a schema-3 catalog
// (validateCatalog output) and device state v2 (ADR-010 decision 2). No DOM. Mirrors native/src/core/detail.ts;
// both are checked against shared/contract/detail.cases.json. Returns data (numbers, ids, status keys), never UI strings:
// the screens format with copy keys (detail_meta, detail_out, detail_next_arrives, tile_*_aria, sheet_episodes_range, end_*, upnext_*).
// NOTE: not imported by app.js yet; add "core/detail.js" to app/sw.js SHELL when it is.
import { seriesCatalog, allSeries } from "./catalog.js";
import { isPlayable, moneyOn, monetizationOf } from "./entitlements.js";
import { homeTargetFor } from "./flow.js";
import { seriesView } from "./device.js";

/** Episodes sheet: range tabs of this size, only when a series has more episodes than this (spec 2.13). */
export const RANGE_SIZE = 25;
/** Up-next countdown (spec 2.12 "Starts in 5 s"). The old native playerUi UP_NEXT_MS (3 s) is retired by a later WP. */
export const UP_NEXT_SEC = 5;
export const UP_NEXT_MS = UP_NEXT_SEC * 1000;

const num = (v) => typeof v === "number" && Number.isFinite(v);
const str = (v) => typeof v === "string" && v.trim() !== "";

const target = (catalog, id, state, now) => homeTargetFor({ catalog: seriesCatalog(catalog, id), state: seriesView(state, id), now });

/** The series entry and its episodes, or null when the id is unknown. */
function seriesOfId(catalog, seriesId) {
  const s = allSeries(catalog).find((x) => x.id === seriesId);
  return s ? { s, eps: Array.isArray(s.episodes) ? s.episodes : [] } : null;
}
const releasedCount = (eps) => eps.filter(isPlayable).length;
const firstSoon = (eps, afterN = 0) => {
  const e = eps.find((x) => x.n > afterN && !isPlayable(x));
  return e ? { n: e.n, releaseDate: str(e.releaseDate) ? e.releaseDate : null } : null;
};

/**
 * Series detail (spec 2.11). null for an unknown series.
 * meta parts: {genre|null, total, free (money off), comingSoon}; synopsis null when missing (element hidden);
 * cta = Home button rule {n, kind: watch|continue|again}|null; comingSoonOnly = nothing released (no Play CTA);
 * nextArrives = first unreleased episode {n, releaseDate|null} (null date -> "Date to be announced"), null when all are out.
 */
export function seriesDetail(catalog, state, now, seriesId) {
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
export function episodeTiles(catalog, state, now, seriesId, playingN = null) {
  const x = seriesOfId(catalog, seriesId);
  if (!x) return [];
  const v = seriesView(state, x.s.id), done = new Set(v.finished);
  return x.eps.map((e) => {
    const open = isPlayable(e);
    const status = !open ? "soon" : e.n === playingN ? "playing" : num(v.progress[e.n]) ? "inprogress" : done.has(e.n) ? "watched" : "available";
    return { n: e.n, title: open && str(e.title) ? e.title : null, status };
  });
}

/** Range tabs [{from, to}] of RANGE_SIZE, only when total > RANGE_SIZE (else []). */
export function episodeRanges(total) {
  const out = [];
  if (!Number.isInteger(total) || total <= RANGE_SIZE) return out;
  for (let from = 1; from <= total; from += RANGE_SIZE) out.push({ from, to: Math.min(from + RANGE_SIZE - 1, total) });
  return out;
}

/**
 * Episodes sheet (spec 2.13): {seriesId, total, released, tiles (all, currentN = playing), ranges, selected}.
 * selected = index of the range holding currentN (0 when currentN is outside every range), null when there are no ranges.
 */
export function episodeSheet(catalog, state, now, seriesId, currentN = null) {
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
export function endCard(catalog, state, now, seriesId, currentN) {
  const x = seriesOfId(catalog, seriesId);
  if (!x) return null;
  const { eps } = x;
  const i = eps.findIndex((e) => e.n === currentN);
  if (i < 0) return null;
  const after = eps[i + 1];
  if (after && isPlayable(after)) return null;
  const done = new Set([...seriesView(state, x.s.id).finished, currentN]);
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
 * What the player does at the end of an episode (spec 2.12 C-upnext). next = flow nextActionFor result ({type, n}) or null.
 * "none": nothing playable next. "manual": card with Play next + Cancel (Reduce Motion, screen reader, or setting off).
 * "countdown": UP_NEXT_SEC countdown then auto-play. Missing options: autoplay on, reduce motion and screen reader off.
 */
export function upNextPlan(next, opts = {}) {
  if (!next || typeof next !== "object" || next.type !== "play" || !Number.isInteger(next.n) || next.n < 1) return "none";
  const o = opts && typeof opts === "object" ? opts : {};
  return o.autoplayNext === false || o.reduceMotion === true || o.screenReader === true ? "manual" : "countdown";
}

/**
 * For You feed (spec 2.10). One series: its released episodes in order [{kind:"episode", seriesId, n}], then
 * {kind:"end", seriesId, n: last released n} (end card; the UI loops past it to the first item). Nothing released -> [].
 * Two or more series: one item per series in catalog order, its next episode to watch (Home button rule); series with nothing playable are skipped.
 */
export function feedItems(catalog, state, now) {
  const list = allSeries(catalog);
  if (list.length === 1) {
    const s = list[0], open = (s.episodes || []).filter(isPlayable);
    if (!open.length) return [];
    return [...open.map((e) => ({ kind: "episode", seriesId: s.id, n: e.n })), { kind: "end", seriesId: s.id, n: open[open.length - 1].n }];
  }
  const out = [];
  for (const s of list) {
    const t = target(catalog, s.id, state, now);
    if (t) out.push({ kind: "episode", seriesId: s.id, n: t.n });
  }
  return out;
}
