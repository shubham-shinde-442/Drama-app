// Rows for the in-player Episodes sheet and the Library "My List" target. Pure.
import type { AppState, Catalog } from "./types";
import { episodeAccess } from "./entitlements";
import { homeTarget } from "./progress";

export type RowAction = "switch" | "paywall" | "soon" | "none"; // none = the episode already playing
export interface EpisodeRow { n: number; title: string; durationSec: number | null; tag: "free" | "unlocked" | "locked" | "soon"; current: boolean; action: RowAction }

export function episodeRows(catalog: Catalog | null, state: AppState, now: number, currentN: number): EpisodeRow[] {
  if (!catalog || !Array.isArray(catalog.episodes)) return [];
  return catalog.episodes.map((e) => {
    const tag = episodeAccess(e, catalog.series?.freeEpisodes, state.entitlements, now);
    const current = e.n === currentN;
    const action: RowAction = current ? "none" : tag === "soon" ? "soon" : tag === "locked" ? "paywall" : "switch";
    return { n: e.n, title: e.title ?? "", durationSec: typeof e.durationSec === "number" && e.durationSec > 0 ? e.durationSec : null, tag, current, action };
  });
}

/** The episode the My List series card opens: same rule as the Home button (continue, else first open). */
export function myListItem(catalog: Catalog | null, state: AppState, now: number): { n: number; kind: "watch" | "continue" | "again" } | null {
  if (!state.myList) return null;
  return homeTarget({ catalog, state, now });
}
