// Pure browse view-model: series list, search + genre filter, Home shelves. No React.
// Takes a single-series view or a schema-3 catalog; only seriesList() knows the difference.
import type { Catalog, CatalogV3, Series } from "./types";
import { allSeries, seriesCatalog } from "./catalog";

/** All series in the catalog (one today). */
export const seriesList = (catalog: Catalog | CatalogV3 | null | undefined): Series[] => {
  if (catalog && Array.isArray(catalog.series)) return allSeries(catalog).map((s) => seriesCatalog(catalog, s.id)!.series); // v3: every series
  return catalog && catalog.series && typeof catalog.series === "object" ? [catalog.series as Series] : [];
};

const norm = (s: unknown) => (typeof s === "string" ? s.trim().toLowerCase() : "");
/** Genres of one series (genres[], else the v1 `genre`), trimmed, no blanks, no duplicates (case-insensitive). */
export function genresOfSeries(s: Series): string[] {
  const raw = Array.isArray(s.genres) && s.genres.length ? s.genres : s.genre ? [s.genre] : [];
  const seen = new Set<string>(); const out: string[] = [];
  for (const g of raw) { const k = norm(g); if (k && !seen.has(k)) { seen.add(k); out.push(g.trim()); } }
  return out;
}
/** Distinct genres across the catalog, in first-seen order. */
export function genresOf(catalog: Catalog | CatalogV3 | null | undefined): string[] {
  const seen = new Set<string>(); const out: string[] = [];
  for (const s of seriesList(catalog)) for (const g of genresOfSeries(s)) { const k = norm(g); if (!seen.has(k)) { seen.add(k); out.push(g); } }
  return out;
}

/** Case-insensitive, trimmed. Empty query = all; genre null/blank = any genre. Matches title, tagline, genres. */
export function filterSeries(catalog: Catalog | CatalogV3 | null | undefined, query: string, genre: string | null = null): Series[] {
  const q = norm(query), g = norm(genre);
  return seriesList(catalog).filter((s) => {
    const gs = genresOfSeries(s).map(norm);
    if (g && !gs.includes(g)) return false;
    if (!q) return true;
    return [s.title, s.tagline, ...gs].some((x) => norm(x).includes(q));
  });
}

/** Genre chips only help when there is something to choose between. */
export const showGenreChips = (catalog: Catalog | CatalogV3 | null | undefined): boolean => genresOf(catalog).length > 1;
/** Search is useful only when there is more than one series to find (with one series Home already shows it). */
export const showSearch = (catalog: Catalog | CatalogV3 | null | undefined): boolean => seriesList(catalog).length > 1;

export interface Shelf { key: string; /** null = the default shelf (UI supplies the heading) */ name: string | null; series: Series[] }
/** Ordered named shelves from series.shelves[] (first-seen order, blanks ignored). No shelves anywhere = one default shelf with every series. */
export function shelvesFor(catalog: Catalog | CatalogV3 | null | undefined): Shelf[] {
  const list = seriesList(catalog);
  if (!list.length) return [];
  const names: string[] = []; const by = new Map<string, Series[]>();
  for (const s of list) for (const raw of Array.isArray(s.shelves) ? s.shelves : []) {
    const k = norm(raw); if (!k) continue;
    if (!by.has(k)) { by.set(k, []); names.push(raw.trim()); }
    const arr = by.get(k)!; if (!arr.includes(s)) arr.push(s);
  }
  if (!names.length) return [{ key: "all", name: null, series: list }];
  return names.map((n) => ({ key: norm(n), name: n, series: by.get(norm(n))! }));
}
/** Extra shelves render only when there is more than one. */
export const showShelves = (catalog: Catalog | CatalogV3 | null | undefined): boolean => shelvesFor(catalog).length > 1;
