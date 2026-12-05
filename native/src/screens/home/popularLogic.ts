// Home > Popular (W2-30 N-HOME): PURE decisions for screens/home/Popular.tsx. No React, no react-native.
// Spec 2.4 (states loading / first-time / returning / many-series / empty), 3.4 (one series vs many), A-skeleton, B-homefirst.
// Data comes from core/home.ts homeSections; this file only turns it into what the screen draws and says.
import { homeSections, type ContinueItem, type Cta, type HeroSlide, type OwnerShelf, type ReleaseItem } from "../../core/home";
import { allSeries } from "../../core/catalog";
import type { Badge, CatalogV3, DeviceState } from "../../core/types";
import { t } from "../../data/copy";
import type { CornerTag } from "../../components/dc/logic";

/** Id of the B-homefirst tip in DeviceState.tipsDismissed (must match the web W2-10 id). */
export const TIP_SWIPE = "swipe-up";
/** Hero auto-advance interval (spec 2.4). */
export const HERO_INTERVAL_MS = 6000;
/** After a touch on the hero, wait this long before auto-advance resumes. */
export const HERO_RESUME_MS = 6000;

export type PopularMode = "loading" | "empty" | "content";
/** Popular's state: no catalog yet -> loading (A-skeleton); 0 series -> empty ("No series yet."); else content. */
export function popularMode(catalog: CatalogV3 | null | undefined): PopularMode {
  if (!catalog || !Array.isArray(catalog.series)) return "loading";
  return allSeries(catalog).length ? "content" : "empty";
}

/** A card the screen draws in a Shelf, plus where a tap goes. */
export type CardTarget = { kind: "player"; seriesId: string; n: number } | { kind: "series"; seriesId: string };
export interface PopularCard { id: string; title: string; poster: string | null; tag: CornerTag | null; target: CardTarget }
export type SeeAll = { kind: "shelf"; id: string } | { kind: "homeSub"; sub: "new" } | null;
export interface PopularShelf { id: string; title: string; cards: PopularCard[]; seeAll: SeeAll }
export interface HeroView {
  seriesId: string; n: number | null; art: string | null; title: string; tagline: string | null;
  /** Meta pieces drawn with a dot between them ("Thriller", "Free"). */
  meta: string[];
  /** Primary CTA text, or null when the series has nothing to play (button hidden). */
  ctaLabel: string | null; ctaN: number | null;
}
export interface PopularView {
  mode: PopularMode;
  /** B-homefirst: no Continue shelf (nothing resumable). */
  firstTime: boolean;
  showTip: boolean;
  hero: HeroView[];
  shelves: PopularShelf[];
}

/** Corner tag from owner badges only (nothing computed): Hot first, then New; "exclusive" has no tag on free mode. */
export function badgeTag(badges: readonly Badge[] | null | undefined): CornerTag | null {
  const b = Array.isArray(badges) ? badges : [];
  if (b.includes("hot")) return "hot";
  if (b.includes("new")) return "new";
  return null;
}

/** Hero CTA text (spec 2.4, 3 rules): no progress -> "Play Episode 1", progress on N -> "Continue Episode N", finished -> "Watch again from Episode 1". */
export function heroCtaLabel(cta: Cta): string | null {
  if (!cta || !Number.isFinite(cta.n)) return null;
  if (cta.kind === "continue") return t("cta_continue_ep", { n: cta.n });
  if (cta.kind === "again") return t("home_cta_again_n", { n: cta.n });
  return t("cta_play_ep", { n: cta.n });
}

/** Hero meta pieces: first genre (if any) and "Free" when the series is free to watch (monetization off). */
export function heroMeta(genre: string | null | undefined, free: boolean): string[] {
  const out: string[] = [];
  if (typeof genre === "string" && genre.trim()) out.push(genre.trim());
  if (free) out.push(t("meta_free"));
  return out;
}

/** Region name "Featured, slide 1 of 3" (i is 0-based). */
export const heroRegionLabel = (i: number, total: number): string => t("hero_region_aria", { i: i + 1, total });
/**
 * Dot name: "Slide 2, episode 2" / "Slide 1, episode 1, current" (one series, n set). Several series (n null): the region-style
 * name "Featured, slide 2 of 3" (no per-series dot key yet), the current one is marked by accessibilityState.selected.
 */
export function heroDotLabel(i: number, n: number | null, current: boolean, total: number): string {
  if (n === null || !Number.isFinite(n)) return heroRegionLabel(i, total);
  return t(current ? "hero_dot_current_aria" : "hero_dot_aria", { i: i + 1, n });
}

/** Next slide index (wraps). 0 when there are no slides. */
export const nextSlide = (i: number, total: number): number => (total > 0 && Number.isFinite(i) ? (Math.max(0, Math.floor(i)) + 1) % total : 0);
/** Clamp a slide index into range (a catalog change can shrink the hero). */
export const clampSlide = (i: number, total: number): number => (total > 0 && Number.isFinite(i) ? Math.min(total - 1, Math.max(0, Math.floor(i))) : 0);
/** Slide index for a horizontal paging offset. */
export const slideAt = (offsetX: number, pageWidth: number, total: number): number =>
  pageWidth > 0 && Number.isFinite(offsetX) ? clampSlide(Math.round(offsetX / pageWidth), total) : 0;

/** Auto-advance runs only with 2+ slides, Reduce Motion off, no screen reader, and not paused (touch/focus inside the hero). */
export function heroAutoAdvance(o: { total: number; reduceMotion: boolean; screenReader: boolean; paused: boolean; motionKnown?: boolean }): boolean {
  return o.total > 1 && !o.reduceMotion && !o.screenReader && !o.paused && o.motionKnown !== false;
}

/** The tip shows only after first run is done and its sheet is closed, and never again once dismissed. */
export function showTip(state: DeviceState | null | undefined, firstRunSheetOpen: boolean): boolean {
  if (!state || firstRunSheetOpen || state.firstRunDone !== true) return false;
  return !(Array.isArray(state.tipsDismissed) && state.tipsDismissed.includes(TIP_SWIPE));
}

/** "See all" only when the shelf has more cards than fit one row (spec 3.4 / Home-many). */
export const overflows = (count: number, columns: number): boolean => count > Math.max(1, columns);

/** "EP 3 · The Key" or "EP 3" when the episode has no title. */
export const releaseTitle = (r: Pick<ReleaseItem, "n" | "title">): string => (r.title ? t("ep_short", { n: r.n, title: r.title }) : t("ep_short_n", { n: r.n }));

export const continueCards = (items: readonly ContinueItem[]): PopularCard[] =>
  items.map((x) => ({ id: `continue:${x.seriesId}`, title: x.title, poster: x.poster, tag: null, target: { kind: "player", seriesId: x.seriesId, n: x.n } }));
export const ownerCards = (sh: OwnerShelf): PopularCard[] =>
  sh.items.map((x) => ({ id: `${sh.id}:${x.seriesId}`, title: x.title, poster: x.poster, tag: badgeTag(x.badges), target: { kind: "series", seriesId: x.seriesId } }));
export const releaseCards = (items: readonly ReleaseItem[]): PopularCard[] =>
  items.map((x) => ({ id: `release:${x.seriesId}:${x.n}`, title: releaseTitle(x), poster: x.poster, tag: x.isNew ? "new" : null, target: { kind: "player", seriesId: x.seriesId, n: x.n } }));

const firstGenreOf = (catalog: CatalogV3, id: string): { genre: string | null; free: boolean } => {
  const s = allSeries(catalog).find((x) => x.id === id);
  const g = s ? (s.genres || []).find((x) => typeof x === "string" && x.trim()) : undefined;
  return { genre: g ? g.trim() : null, free: !!s && s.monetization === "off" };
};
export function heroView(catalog: CatalogV3, slides: readonly HeroSlide[]): HeroView[] {
  return slides.map((s) => {
    const { genre, free } = firstGenreOf(catalog, s.seriesId);
    return { seriesId: s.seriesId, n: s.n, art: s.art, title: s.title, tagline: s.tagline, meta: heroMeta(genre, free), ctaLabel: heroCtaLabel(s.cta), ctaN: s.cta ? s.cta.n : null };
  });
}

/**
 * Everything Popular draws, in order: Continue watching (only with something resumable), owner shelves (catalog order),
 * New releases. Empty shelves never appear. `columns` = cards per row (decides "See all").
 */
export function popularView(catalog: CatalogV3 | null | undefined, state: DeviceState | null | undefined, now: number, o: { firstRunSheetOpen?: boolean; columns?: number } = {}): PopularView {
  const mode = popularMode(catalog);
  if (mode !== "content") return { mode, firstTime: false, showTip: false, hero: [], shelves: [] };
  const cat = catalog as CatalogV3;
  const cols = o.columns ?? 3;
  const h = homeSections(cat, state, now);
  const shelves: PopularShelf[] = [];
  const cont = continueCards(h.continueWatching);
  if (cont.length) shelves.push({ id: "continue", title: t("shelf_continue"), cards: cont, seeAll: null });
  for (const sh of h.shelves) {
    const cards = ownerCards(sh);
    if (cards.length) shelves.push({ id: `owner:${sh.id}`, title: sh.title, cards, seeAll: overflows(cards.length, cols) ? { kind: "shelf", id: sh.id } : null });
  }
  const rel = releaseCards(h.newReleases);
  if (rel.length) shelves.push({ id: "new", title: t("shelf_new_releases"), cards: rel, seeAll: overflows(rel.length, cols) ? { kind: "homeSub", sub: "new" } : null });
  return { mode, firstTime: cont.length === 0, showTip: showTip(state, !!o.firstRunSheetOpen), hero: heroView(cat, h.hero), shelves };
}
