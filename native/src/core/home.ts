// Pure Home selectors over a schema-3 catalog (validateCatalog output). No React. Port of app/core/home.js;
// both are checked against shared/contract/home.cases.json. Rules: never an empty shelf (1 item is fine);
// badges and ranking are owner-set only (nothing computed, no counts); the app brand (catalog.app.name) is not a series title.
import type { AppState, Badge, CatalogV3, Entitlements, Episode, SeriesEntry } from "./types";
import { releaseTime, seriesCatalog, allSeries } from "./catalog";
import { isPlayable } from "./entitlements";
import { targetFor } from "./episodes";

export type Cta = { n: number; kind: "watch" | "continue" | "again" } | null;
export interface Card { seriesId: string; title: string; poster: string | null; badges: Badge[] }
export interface HeroItem extends Card { tagline: string | null; art: string | null; cta: Cta }
export interface ContinueItem extends Card { n: number; positionSec: number | null }
export interface NewItem extends Card { releaseDate: string }
export interface ComingSoonItem extends Card { n: number; episodeTitle: string | null; releaseDate: string; releaseAt: number; remind: { id: string; seriesId: string; n: number; at: number } }
export type HomeShelf =
  | { id: string; kind: "owner"; title: string; items: Card[] }
  | { id: "new"; kind: "new"; title: null; items: NewItem[] }
  | { id: "coming-soon"; kind: "comingSoon"; title: null; items: ComingSoonItem[] };
export interface RankItem extends Card { rank: number }
export interface Category { genre: string; items: Card[] }
export interface HomeSections { app: { name: string }; hero: HeroItem[]; continueWatching: ContinueItem[]; shelves: HomeShelf[]; ranking: RankItem[]; categories: Category[] }
export interface SeriesState { last: number | null; progress: Record<string, number>; entitlements: Entitlements }
/** AppState plus the optional, read-only per-series map (not written by the store yet). */
export type HomeState = Partial<Pick<AppState, "last" | "progress" | "entitlements">> & { series?: Record<string, Partial<SeriesState>> };
type Cat = CatalogV3 | null | undefined;

export const DAY_MS = 24 * 3600 * 1000;
export const NEW_WITHIN_DAYS = 30;
export const SEARCH_MAX = 100;
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isObj = (x: unknown): x is Record<string, any> => x !== null && typeof x === "object" && !Array.isArray(x);
const own = (o: unknown, k: string) => isObj(o) && Object.prototype.hasOwnProperty.call(o, k);
const norm = (s: unknown) => (typeof s === "string" ? s.trim().replace(/\s+/g, " ").toLowerCase() : "");

/**
 * Watch state of one series. AppState v1 holds a single series' progress/entitlements: it belongs to the FIRST series.
 * An optional read-only `state.series[id] = {last, progress, entitlements}` (not written by the store yet) wins when present.
 * Other series get no progress and no entitlements (fail-safe: nothing unlocked by accident).
 */
export function seriesStateOf(state: HomeState | null | undefined, seriesId: string, index: number): SeriesState {
  const m = state && own(state.series, seriesId) ? state.series![seriesId] : null;
  if (isObj(m)) return { last: num(m.last) ? m.last : null, progress: isObj(m.progress) ? m.progress : {}, entitlements: isObj(m.entitlements) ? m.entitlements : { weeklyUntil: 0, episodes: [] } };
  if (index === 0 && state) return { last: state.last ?? null, progress: isObj(state.progress) ? (state.progress as Record<string, number>) : {}, entitlements: state.entitlements || { weeklyUntil: 0, episodes: [] } };
  return { last: null, progress: {}, entitlements: { weeklyUntil: 0, episodes: [] } };
}

/** Poster of a series: its own poster, else the first RELEASED episode's poster (never a coming-soon row's), else null. */
const posterOf = (s: SeriesEntry): string | null => s.poster || s.episodes.find((e) => isPlayable(e) && e.poster)?.poster || null;
/** The card every shelf/list uses. */
export const cardOf = (s: SeriesEntry): Card => ({ seriesId: s.id, title: s.title, poster: posterOf(s), badges: Array.isArray(s.badges) ? [...s.badges] : [] });

function ctaOf(catalog: Cat, s: SeriesEntry, i: number, state: HomeState | null | undefined, now: number): Cta {
  const st = seriesStateOf(state, s.id, i);
  return targetFor(seriesCatalog(catalog, s.id), st as AppState, now);
}

/** Hero: owner `featured` in order, else every series in catalog order. */
export function heroItems(catalog: Cat, state: HomeState | null | undefined, now: number): HeroItem[] {
  const list = allSeries(catalog);
  const ids = Array.isArray(catalog?.featured) && catalog!.featured.length ? catalog!.featured : list.map((s) => s.id);
  return ids.map((id) => list.findIndex((s) => s.id === id)).filter((i) => i >= 0).map((i) => {
    const s = list[i];
    return { ...cardOf(s), tagline: s.tagline || null, art: s.heroArt || posterOf(s), cta: ctaOf(catalog, s, i, state, now) };
  });
}

/** Series with a resumable episode (Home button kind "continue"), in catalog order. positionSec = saved position or null. */
export function continueWatching(catalog: Cat, state: HomeState | null | undefined, now: number): ContinueItem[] {
  const out: ContinueItem[] = [];
  allSeries(catalog).forEach((s, i) => {
    const t = ctaOf(catalog, s, i, state, now);
    if (!t || t.kind !== "continue") return;
    const p = seriesStateOf(state, s.id, i).progress[t.n];
    out.push({ ...cardOf(s), n: t.n, positionSec: num(p) ? p : null });
  });
  return out;
}

/** Next dated, unreleased episode of a series (earliest future releaseDate), or null. */
function nextUpcoming(s: SeriesEntry, now: number): { e: Episode; at: number } | null {
  let best: { e: Episode; at: number } | null = null;
  for (const e of s.episodes) {
    if (isPlayable(e) || e.releaseDate === undefined) continue;
    const at = releaseTime(e.releaseDate);
    if (num(at) && at > now && (!best || at < best.at)) best = { e, at };
  }
  return best;
}

/**
 * Shelves, never empty: owner shelves (in order), then derived "new" (series releaseDate within `newWithinDays`, newest first),
 * then "comingSoon" (one card per series: its next dated episode, soonest first, with remind data). Derived shelves have title null (UI copy).
 */
export function shelves(catalog: Cat, now: number, { newWithinDays = NEW_WITHIN_DAYS }: { newWithinDays?: number } = {}): HomeShelf[] {
  const list = allSeries(catalog), byId = new Map(list.map((s) => [s.id, s]));
  const out: HomeShelf[] = [];
  for (const sh of Array.isArray(catalog?.shelves) ? catalog!.shelves : []) {
    const items = (sh.seriesIds || []).filter((id) => byId.has(id)).map((id) => cardOf(byId.get(id)!));
    if (items.length) out.push({ id: sh.id, kind: "owner", title: sh.title, items });
  }
  const fresh = list.map((s, i) => ({ s, i, at: releaseTime(s.releaseDate) }))
    .filter((x) => num(x.at) && x.at <= now && now - x.at < newWithinDays * DAY_MS)
    .sort((a, b) => b.at - a.at || a.i - b.i);
  if (fresh.length) out.push({ id: "new", kind: "new", title: null, items: fresh.map((x) => ({ ...cardOf(x.s), releaseDate: x.s.releaseDate as string })) });
  const soon = list.map((s, i) => ({ s, i, u: nextUpcoming(s, now) })).filter((x): x is { s: SeriesEntry; i: number; u: { e: Episode; at: number } } => !!x.u).sort((a, b) => a.u.at - b.u.at || a.i - b.i);
  if (soon.length) out.push({ id: "coming-soon", kind: "comingSoon", title: null, items: soon.map(({ s, u }) => ({
    ...cardOf(s), n: u.e.n, episodeTitle: typeof u.e.title === "string" && u.e.title.trim() ? u.e.title : null,
    releaseDate: u.e.releaseDate as string, releaseAt: u.at, remind: { id: `${s.id}:${u.e.n}`, seriesId: s.id, n: u.e.n, at: u.at },
  })) });
  return out;
}

/** Owner-ordered ranking only (catalog.ranking); no counts, nothing computed. [] when the owner set none. */
export function ranking(catalog: Cat): RankItem[] {
  const byId = new Map(allSeries(catalog).map((s) => [s.id, s]));
  const ids = Array.isArray(catalog?.ranking) ? catalog!.ranking : [];
  return ids.filter((id) => byId.has(id)).map((id, i) => ({ rank: i + 1, ...cardOf(byId.get(id)!) }));
}

/** Genre -> series, genres in first-seen order (case-insensitive merge, first spelling kept, trimmed). */
export function categories(catalog: Cat): Category[] {
  const out: Category[] = [], idx = new Map<string, number>();
  for (const s of allSeries(catalog)) {
    const seen = new Set<string>();
    for (const g of s.genres || []) {
      const k = norm(g); if (!k || seen.has(k)) continue; seen.add(k);
      if (!idx.has(k)) { idx.set(k, out.length); out.push({ genre: g.trim(), items: [] }); }
      out[idx.get(k)!].items.push(cardOf(s));
    }
  }
  return out;
}

/** Search title, tags and genres (case-insensitive, trimmed, whitespace collapsed). Blank query -> []. Title-prefix, then title, then tag/genre matches; catalog order within each. */
export function search(catalog: Cat, query: unknown): Card[] {
  const q = norm(query).slice(0, SEARCH_MAX);
  if (!q) return [];
  const rank = (s: SeriesEntry) => {
    const t = norm(s.title);
    if (t.startsWith(q)) return 0;
    if (t.includes(q)) return 1;
    return [...(s.tags || []), ...(s.genres || [])].some((x) => norm(x).includes(q)) ? 2 : -1;
  };
  return allSeries(catalog).map((s, i) => ({ s, i, r: rank(s) })).filter((x) => x.r >= 0).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => cardOf(x.s));
}

/** Everything the Home screen needs, in one pure call. `now` is epoch ms (injected). */
export function homeSections(catalog: Cat, state: HomeState | null | undefined, now: number, opts: { newWithinDays?: number } = {}): HomeSections {
  return {
    app: { name: catalog && catalog.app ? catalog.app.name : "" },
    hero: heroItems(catalog, state, now),
    continueWatching: continueWatching(catalog, state, now),
    shelves: shelves(catalog, now, opts),
    ranking: ranking(catalog),
    categories: categories(catalog),
  };
}
