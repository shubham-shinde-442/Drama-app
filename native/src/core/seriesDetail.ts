// Pure view-model for the SeriesDetail screen. No React.
import type { Catalog, CatalogV3, ViewState } from "./types";
import { seriesCatalog } from "./catalog";
import { episodeRows, rowIcon, rowTag, targetFor, type EpisodeRow } from "./episodes";
import { genresOfSeries } from "./browse";

export type DetailCta = { n: number; kind: "watch" | "continue" | "again" } | null;
export interface DetailRow extends EpisodeRow { icon: ReturnType<typeof rowIcon>; tagKind: ReturnType<typeof rowTag> }
export interface SeriesDetailView { title: string; tagline: string | null; genres: string[]; poster: string | undefined; aiLabel: string | null; rows: DetailRow[]; cta: DetailCta }

export function seriesDetailView(input: Catalog | CatalogV3, state: ViewState, now: number, seriesId?: string): SeriesDetailView {
  const catalog = seriesCatalog(input, seriesId) ?? { schema: 3, series: {}, episodes: [] }; // v3 catalog -> that series (default the first)
  const s = catalog.series;
  const rows = episodeRows(catalog, state, now, -1).map((r) => ({ ...r, icon: rowIcon(r), tagKind: rowTag(r) }));
  return {
    title: s.title ?? "",
    tagline: s.tagline ? s.tagline : null,
    genres: genresOfSeries(s),
    poster: s.poster ?? catalog.episodes.find((e) => e.poster)?.poster,
    aiLabel: s.aiLabel ?? null,
    rows,
    cta: targetFor(catalog, state, now),
  };
}
