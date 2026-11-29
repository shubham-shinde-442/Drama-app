// Pure view-model for the SeriesDetail screen. No React.
import type { AppState, Catalog } from "./types";
import { episodeRows, rowIcon, rowTag, targetFor, type EpisodeRow } from "./episodes";
import { genresOfSeries } from "./browse";

export type DetailCta = { n: number; kind: "watch" | "continue" | "again" } | null;
export interface DetailRow extends EpisodeRow { icon: ReturnType<typeof rowIcon>; tagKind: ReturnType<typeof rowTag> }
export interface SeriesDetailView { title: string; tagline: string | null; genres: string[]; poster: string | undefined; aiLabel: string | null; rows: DetailRow[]; cta: DetailCta }

export function seriesDetailView(catalog: Catalog, state: AppState, now: number): SeriesDetailView {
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
