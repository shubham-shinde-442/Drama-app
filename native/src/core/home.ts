// Pure Home selectors over a schema-3 catalog (validateCatalog output). No React. Port of app/core/home.js;
// both are checked against shared/contract/home.cases.json. Rules: never an empty shelf (1 item is fine);
// badges and ranking are owner-set only (nothing computed, no counts); the app brand (catalog.app.name) is not a series title.
// State is a v2 DeviceState (core/device.ts); one series' watch state is read through seriesView.
import type { AppState, Badge, CatalogV3, Episode, SeriesEntry } from "./types";
import { releaseTime, seriesCatalog, allSeries } from "./catalog";
import { isPlayable } from "./entitlements";
import { targetFor } from "./episodes";
import { seriesView, type DeviceState, type SeriesView } from "./device";

export type Cta = { n: number; kind: "watch" | "continue" | "again" } | null;
export interface Card { seriesId: string; title: string; poster: string | null; badges: Badge[] }
export interface HeroSlide { seriesId: string; n: number | null; art: string | null; title: string; tagline: string | null; cta: Cta }
/** @deprecated Use HeroSlide. */
export type HeroItem = HeroSlide;
export interface ContinueItem extends Card { n: number; positionSec: number | null }
export interface NewItem extends Card { releaseDate: string }
export interface ComingSoonItem extends Card { n: number; episodeTitle: string | null; releaseDate: string; releaseAt: number; remind: { id: string; seriesId: string; n: number; at: number } }
export type HomeShelf =
  | { id: string; kind: "owner"; title: string; items: Card[] }
  | { id: "new"; kind: "new"; title: null; items: NewItem[] }
  | { id: "coming-soon"; kind: "comingSoon"; title: null; items: ComingSoonItem[] };
export type OwnerShelf = Extract<HomeShelf, { kind: "owner" }>;
export interface RankItem extends Card { rank: number }
export interface RankRow extends RankItem { genre: string | null; tagline: string | null }
export interface Category { genre: string; items: Card[] }
export interface ReleaseItem { seriesId: string; n: number; title: string | null; seriesTitle: string; poster: string | null; releaseDate: string | null; isNew: boolean }
export interface SoonRow { seriesId: string; seriesTitle: string; n: number; title: string | null; releaseDate: string | null; at: number | null }
export type HomeTab = "popular" | "new" | "ranking" | "categories";
export type SortKey = "newest" | "az";
export interface GridItem extends Card { genre: string | null; episodeCount: number }
export interface CategoriesView { genres: string[]; genre: string | null; sort: SortKey; items: GridItem[]; count: number; tiles: { genre: string; count: number }[] }
export interface GenreRow extends Card { tagline: string | null; episodeCount: number; newEpisode: boolean }
export interface GenreList { genre: string | null; sort: SortKey; items: GenreRow[] }
export interface HomeSections {
  app: { name: string }; tabs: HomeTab[]; hero: HeroSlide[]; continueWatching: ContinueItem[]; shelves: OwnerShelf[];
  newReleases: ReleaseItem[]; comingSoon: SoonRow[]; ranking: RankRow[]; categories: CategoriesView;
}
export type SeriesState = SeriesView;
/** A v2 DeviceState; null/undefined reads as an empty device. */
export type HomeState = DeviceState;
export interface HomeOpts { windowDays?: number; max?: number; genre?: string | null; sort?: SortKey }
type Cat = CatalogV3 | null | undefined;

export const DAY_MS = 24 * 3600 * 1000;
export const NEW_WITHIN_DAYS = 30;
export const SEARCH_MAX = 100;
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isObj = (x: unknown): x is Record<string, any> => x !== null && typeof x === "object" && !Array.isArray(x);
const own = (o: unknown, k: string) => isObj(o) && Object.prototype.hasOwnProperty.call(o, k);
const norm = (s: unknown) => (typeof s === "string" ? s.trim().replace(/\s+/g, " ").toLowerCase() : "");

/**
 * Watch state of one series from a v2 DeviceState: `seriesView(state, id)` ({last, progress, entitlements, likes, myList, finished}).
 * Unknown series, bad id or prototype keys -> the empty view (fail-safe: nothing unlocked by accident).
 */
export function seriesStateOf(state: HomeState | null | undefined, seriesId: string): SeriesState {
  return seriesView(state as DeviceState, seriesId);
}

/** Poster of a series: its own poster, else the first RELEASED episode's poster (never a coming-soon row's), else null. */
const posterOf = (s: SeriesEntry): string | null => s.poster || s.episodes.find((e) => isPlayable(e) && e.poster)?.poster || null;
/** The card every shelf/list uses. */
export const cardOf = (s: SeriesEntry): Card => ({ seriesId: s.id, title: s.title, poster: posterOf(s), badges: Array.isArray(s.badges) ? [...s.badges] : [] });

function ctaOf(catalog: Cat, s: SeriesEntry, state: HomeState | null | undefined, now: number): Cta {
  return targetFor(seriesCatalog(catalog, s.id), seriesStateOf(state, s.id) as unknown as AppState, now);
}
const textOrNull = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);
const firstGenre = (s: SeriesEntry): string | null => { const g = (s.genres || []).find((x) => norm(x)); return g ? g.trim() : null; };
/** true when `at` (epoch ms) is released (<= now) and less than `days` old. */
const within = (at: number, now: number, days: number) => num(at) && at <= now && now - at < days * DAY_MS;

export const HERO_MAX = 5;
/**
 * Hero slides. Exactly one series: one slide per RELEASED episode (episode order, max 5), title/tagline/CTA of the series on every
 * slide (a series with no released episode gets one series slide). Two or more: owner `featured` in order (else catalog order),
 * one slide per series, n null. No series: [].
 */
export function heroSlides(catalog: Cat, state: HomeState | null | undefined, now: number): HeroSlide[] {
  const list = allSeries(catalog);
  const slide = (s: SeriesEntry, e: Episode | null, cta: Cta): HeroSlide => ({ seriesId: s.id, n: e ? e.n : null, art: (e && e.poster) || s.heroArt || posterOf(s), title: s.title, tagline: s.tagline || null, cta });
  if (list.length === 1) {
    const s = list[0], cta = ctaOf(catalog, s, state, now);
    const eps = s.episodes.filter(isPlayable).slice(0, HERO_MAX);
    return eps.length ? eps.map((e) => slide(s, e, cta)) : [slide(s, null, cta)];
  }
  const ids = Array.isArray(catalog?.featured) && catalog!.featured.length ? catalog!.featured : list.map((s) => s.id);
  return ids.map((id) => list.find((s) => s.id === id)).filter((s): s is SeriesEntry => !!s).map((s) => slide(s, null, ctaOf(catalog, s, state, now)));
}
/** @deprecated Alias of heroSlides, kept until Wave 3. */
export const heroItems = heroSlides;

/** Latest history `at` per series id. */
function lastSeen(state: HomeState | null | undefined): Map<string, number> {
  const m = new Map<string, number>();
  for (const h of Array.isArray(state?.history) ? state!.history : []) {
    if (isObj(h) && typeof h.seriesId === "string" && num(h.at) && !((m.get(h.seriesId) ?? -Infinity) >= h.at)) m.set(h.seriesId, h.at);
  }
  return m;
}

/** Series with a resumable episode (Home button kind "continue"), most recent history `at` first, then catalog order. positionSec = saved position or null. */
export function continueWatching(catalog: Cat, state: HomeState | null | undefined, now: number): ContinueItem[] {
  const seen = lastSeen(state), out: { i: number; at: number; item: ContinueItem }[] = [];
  allSeries(catalog).forEach((s, i) => {
    const t = ctaOf(catalog, s, state, now);
    if (!t || t.kind !== "continue") return;
    const p = seriesStateOf(state, s.id).progress[t.n];
    out.push({ i, at: seen.has(s.id) ? seen.get(s.id)! : -Infinity, item: { ...cardOf(s), n: t.n, positionSec: num(p) ? p : null } });
  });
  return out.sort((a, b) => (b.at - a.at) || a.i - b.i).map((x) => x.item);
}

/** Owner shelves only, in catalog order; a shelf with no known series is dropped. */
export function ownerShelves(catalog: Cat): OwnerShelf[] {
  const byId = new Map(allSeries(catalog).map((s) => [s.id, s]));
  const out: OwnerShelf[] = [];
  for (const sh of Array.isArray(catalog?.shelves) ? catalog!.shelves : []) {
    const items = (sh.seriesIds || []).filter((id) => byId.has(id)).map((id) => cardOf(byId.get(id)!));
    if (items.length) out.push({ id: sh.id, kind: "owner", title: sh.title, items });
  }
  return out;
}

/**
 * Released episodes of every series, newest first: episode releaseDate, then series releaseDate, then highest n (undated last).
 * isNew = the episode's own releaseDate is <= now and less than `windowDays` old (no date -> false). At most `max` items.
 */
export function newReleases(catalog: Cat, now: number, { windowDays = NEW_WITHIN_DAYS, max = 20 }: { windowDays?: number; max?: number } = {}): ReleaseItem[] {
  const rows: { i: number; at: number; sAt: number; item: ReleaseItem }[] = [];
  allSeries(catalog).forEach((s, i) => {
    const sAt = releaseTime(s.releaseDate);
    for (const e of s.episodes) {
      if (!isPlayable(e)) continue;
      const at = releaseTime(e.releaseDate);
      rows.push({ i, at: num(at) ? at : -Infinity, sAt: num(sAt) ? sAt : -Infinity, item: {
        seriesId: s.id, n: e.n, title: textOrNull(e.title), seriesTitle: s.title, poster: e.poster || posterOf(s),
        releaseDate: e.releaseDate === undefined ? null : e.releaseDate, isNew: within(at, now, windowDays),
      } });
    }
  });
  const cmp = (a: number, b: number) => (a === b ? 0 : b > a ? 1 : -1);
  rows.sort((a, b) => cmp(a.at, b.at) || cmp(a.sAt, b.sAt) || b.item.n - a.item.n || a.i - b.i);
  return rows.slice(0, Math.max(0, max)).map((x) => x.item);
}

/** One row per unreleased episode (no video): series in catalog order, episode order inside. releaseDate/at null when missing. `now` is unused (kept for one selector signature). */
export function comingSoon(catalog: Cat, now?: number): SoonRow[] {
  void now;
  const out: SoonRow[] = [];
  for (const s of allSeries(catalog)) for (const e of s.episodes) {
    if (isPlayable(e)) continue;
    const at = releaseTime(e.releaseDate);
    out.push({ seriesId: s.id, seriesTitle: s.title, n: e.n, title: textOrNull(e.title), releaseDate: num(at) ? (e.releaseDate as string) : null, at: num(at) ? at : null });
  }
  return out;
}

/** Home sub-tabs: "ranking" only when the owner ranking resolves to at least one series (Q4). */
export function homeTabs(catalog: Cat): HomeTab[] {
  return ranking(catalog).length ? ["popular", "new", "ranking", "categories"] : ["popular", "new", "categories"];
}

/** Ranking tab rows: owner order, plus first genre and tagline. */
export function rankingRows(catalog: Cat): RankRow[] {
  const byId = new Map(allSeries(catalog).map((s) => [s.id, s]));
  return ranking(catalog).map((r) => { const s = byId.get(r.seriesId)!; return { ...r, genre: firstGenre(s), tagline: s.tagline || null }; });
}

export const SORTS: SortKey[] = ["newest", "az"];
/** Sorted copy of series: "newest" = series releaseDate desc (undated after, catalog order), "az" = title, base sensitivity. */
function sortSeries(list: SeriesEntry[], sort: SortKey): SeriesEntry[] {
  const rows = list.map((s, i) => ({ s, i, at: releaseTime(s.releaseDate) }));
  if (sort === "az") rows.sort((a, b) => a.s.title.localeCompare(b.s.title, undefined, { sensitivity: "base" }) || a.i - b.i);
  else rows.sort((a, b) => (num(b.at) ? b.at : -Infinity) - (num(a.at) ? a.at : -Infinity) || a.i - b.i);
  return rows.map((x) => x.s);
}
/** Canonical genre spelling (as categories() keeps it) for any casing/spacing, else null. */
function genreOf(catalog: Cat, genre: unknown): string | null {
  const k = norm(genre);
  const c = k ? categories(catalog).find((x) => norm(x.genre) === k) : null;
  return c ? c.genre : null;
}
const hasGenre = (s: SeriesEntry, k: string) => (s.genres || []).some((g) => norm(g) === k);
const sortOf = (v: unknown): SortKey => (SORTS.includes(v as SortKey) ? (v as SortKey) : "newest");

/**
 * Categories tab. genres = chips after "All" (categories() merge rules); genre = the resolved selection (unknown -> null = All);
 * items = grid (card + first genre + episode count), count = items.length; tiles = "Browse by genre" (genre + series count).
 */
export function categoriesView(catalog: Cat, { genre = null, sort = "newest" }: { genre?: string | null; sort?: SortKey } = {}): CategoriesView {
  const cats = categories(catalog), g = genreOf(catalog, genre), so = sortOf(sort);
  const list = allSeries(catalog).filter((s) => g === null || hasGenre(s, norm(g)));
  const items = sortSeries(list, so).map((s) => ({ ...cardOf(s), genre: firstGenre(s), episodeCount: s.episodes.length }));
  return { genres: cats.map((c) => c.genre), genre: g, sort: so, items, count: items.length, tiles: cats.map((c) => ({ genre: c.genre, count: c.items.length })) };
}

/** B-genre list: series of one genre, sorted; newEpisode = a released episode dated within `windowDays` (<= now). Unknown genre -> genre null, no items. */
export function genreList(catalog: Cat, genre: unknown, now: number, { sort = "newest", windowDays = NEW_WITHIN_DAYS }: { sort?: SortKey; windowDays?: number } = {}): GenreList {
  const g = genreOf(catalog, genre), so = sortOf(sort);
  if (g === null) return { genre: null, sort: so, items: [] };
  const items = sortSeries(allSeries(catalog).filter((s) => hasGenre(s, norm(g))), so).map((s) => ({
    ...cardOf(s), tagline: s.tagline || null, episodeCount: s.episodes.length,
    newEpisode: s.episodes.some((e) => isPlayable(e) && within(releaseTime(e.releaseDate), now, windowDays)),
  }));
  return { genre: g, sort: so, items };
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
 * @deprecated Pre-free-mode shelf mix; homeSections now uses ownerShelves + newReleases + comingSoon. Kept until Wave 3.
 */
export function shelves(catalog: Cat, now: number, { newWithinDays = NEW_WITHIN_DAYS }: { newWithinDays?: number } = {}): HomeShelf[] {
  const list = allSeries(catalog);
  const out: HomeShelf[] = ownerShelves(catalog);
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

/**
 * Everything the Home screen needs, in one pure call. `now` is epoch ms (injected).
 * opts: windowDays/max (newReleases), genre/sort (categories).
 */
export function homeSections(catalog: Cat, state: HomeState | null | undefined, now: number, opts: HomeOpts = {}): HomeSections {
  const { windowDays, max, genre, sort } = opts || {};
  return {
    app: { name: catalog && catalog.app ? catalog.app.name : "" },
    tabs: homeTabs(catalog),
    hero: heroSlides(catalog, state, now),
    continueWatching: continueWatching(catalog, state, now),
    shelves: ownerShelves(catalog),
    newReleases: newReleases(catalog, now, { windowDays, max }),
    comingSoon: comingSoon(catalog, now),
    ranking: rankingRows(catalog),
    categories: categoriesView(catalog, { genre, sort }),
  };
}
