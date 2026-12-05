import type { SeriesView } from "./device";
export interface Episode {
  n: number;
  title?: string;
  /** schema v3: "YYYY-MM-DD" (UTC) or ISO date-time with offset; on an unreleased row it feeds "Coming soon" + Remind me. */
  releaseDate?: string;
  video?: string;
  poster?: string;
  captions?: string;
  durationSec?: number;
  placeholder?: boolean;
  publishedAt?: string;
  /** Reserved (schema v2), unused: alternative video sources. */
  sources?: VideoSource[];
}
export interface VideoSource { src: string; type: string }
export type Monetization = "off" | "demo" | "live";
export interface Series {
  id?: string;
  title?: string;
  tagline?: string;
  genre?: string;
  /** schema v2 */
  genres?: string[];
  shelves?: string[];
  /** Absent means "demo". "live" behaves as "demo" until a payment provider exists. */
  monetization?: Monetization;
  aiLabel?: string;
  freeEpisodes?: number;
  poster?: string;
  /** schema v3 */
  tags?: string[];
  synopsis?: string;
  heroArt?: string;
  /** Owner-set only, never computed. */
  badges?: Badge[];
  releaseDate?: string;
}
export type Badge = "new" | "hot" | "exclusive";
/** One series as the existing screens see it (seriesCatalog(): v2-shaped view of one v3 series). */
export interface Catalog { schema: 1 | 2 | 3; series: Series; episodes: Episode[] }
/** A series inside a schema-3 catalog (validateCatalog output: arrays always present). */
export interface SeriesEntry extends Omit<Series, "shelves"> { id: string; title: string; genres: string[]; tags: string[]; badges: Badge[]; aiLabel: string; freeEpisodes: number; episodes: Episode[] }
export interface CatalogShelf { id: string; title: string; seriesIds: string[] }
/** schema 3: the app brand (app.name) is separate from every series title. */
export interface CatalogV3 { schema: 3; app: { name: string }; series: SeriesEntry[]; shelves: CatalogShelf[]; featured: string[]; ranking: string[] }
export interface Entitlements { weeklyUntil: number; episodes: number[] }
export interface Settings { muted: boolean; captions: boolean }
/** Device state v2 (`r12:v2`, ADR-010 decision 1) is the live store; its one-series view is what today's screens read. */
export type { DeviceState, SeriesView } from "./device";
/** What the one-series helpers (homeView, episodes, seriesDetail, tabs/logic) read: a `seriesView(state, sid)`. A v1 AppState fits too. */
export type ViewState = Pick<SeriesView, "last" | "progress" | "entitlements" | "likes" | "myList">;
/**
 * The v1 stored shape (`r12:v1`). No longer the live store: only core/state.ts (the v1 sanitizer that migrateV1 uses) and
 * core/progress.ts still type with it. Screens use DeviceState / SeriesView.
 */
export interface AppState {
  v: 1;
  /** last episode OPENED (not necessarily played or finished) */
  last: number | null;
  progress: Record<string, number>;
  entitlements: Entitlements;
  settings: Settings;
  noticeShown: { storage: boolean };
  /** Liked episode numbers (sorted, unique). */
  likes: number[];
  /** Series is on My List. Stage 1 has a single series, so this is a boolean; it becomes a list of series ids when there are more. */
  myList: boolean;
}
export interface StorageLike {
  getItem(k: string): string | null | Promise<string | null>;
  setItem(k: string, v: string): void | Promise<void>;
  removeItem(k: string): void | Promise<void>;
}
export interface SyncStorage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}
