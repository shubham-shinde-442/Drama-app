// Pure Search selectors (ADR-010 decision 2, spec 2.9) over a schema-3 catalog (validateCatalog output). No React.
// Twin of app/core/search.js. Pinned by shared/contract/search.cases.json.
// Rules: case-insensitive, trimmed, whitespace collapsed, max SEARCH_MAX chars. Episodes: RELEASED only (an unreleased title such as
// "Coming soon" never matches), title-prefix first, then title-contains, catalog/episode order inside. Series: title-prefix, title,
// then tag/genre (same ranking as home `search()`). `match` = [start, end) of the first occurrence in the ORIGINAL title.
import type { CatalogV3, Episode, SeriesEntry } from "./types";
import { allSeries, releaseTime } from "./catalog";
import { isPlayable } from "./entitlements";
import { cardOf } from "./home";
import type { Card } from "./home";

export const SEARCH_MAX = 100;
export const NEW_WINDOW_DAYS = 30;
const DAY_MS = 24 * 3600 * 1000;
const WS = /\s/;
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const norm = (s: unknown) => (typeof s === "string" ? s.trim().replace(/\s+/g, " ").toLowerCase() : "");

export interface EpisodeHit { seriesId: string; n: number; title: string; seriesTitle: string; genre: string | null; poster: string | null; match: [number, number]; isNew: boolean }
export interface SearchResult { q: string; episodes: EpisodeHit[]; series: Card[]; total: number }

/** Query -> trimmed, whitespace-collapsed, lowercased, max SEARCH_MAX chars. Non-string -> "". */
export function normQuery(q: unknown): string {
  if (typeof q !== "string") return "";
  return q.slice(0, SEARCH_MAX * 4).trim().replace(/\s+/g, " ").toLowerCase().slice(0, SEARCH_MAX).trim();
}

/** Normalised text plus, for every normalised char, the index of the original char it came from. */
function normMap(s: string): { text: string; at: number[] } {
  let text = "";
  const at: number[] = [];
  let pendingSpace = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (WS.test(ch)) { if (text) pendingSpace = true; continue; }
    if (pendingSpace) { text += " "; at.push(i - 1); pendingSpace = false; }
    const low = ch.toLowerCase();
    for (let j = 0; j < low.length; j++) { text += low[j]; at.push(i); }
  }
  return { text, at };
}

const titleOf = (e: Episode): string | null => (typeof e.title === "string" && e.title.trim() ? e.title : null);
const firstGenre = (s: SeriesEntry): string | undefined => (Array.isArray(s.genres) ? s.genres.find((g) => typeof g === "string" && g.trim()) : undefined);

function isNewEpisode(e: Episode, now: number | undefined, windowDays: number): boolean {
  if (!num(now)) return false;
  const at = releaseTime(e.releaseDate);
  return num(at) && at <= now && now - at < windowDays * DAY_MS;
}

/**
 * -> { q, episodes: [{seriesId, n, title, seriesTitle, genre, poster, match:[start,end], isNew}], series: [Card], total }.
 * `now` (epoch ms, optional) only drives `isNew` (episode releaseDate within `windowDays` and not in the future); without it isNew is false.
 */
export function searchAll(catalog: CatalogV3 | null | undefined, query: unknown, now?: number, { windowDays = NEW_WINDOW_DAYS }: { windowDays?: number } = {}): SearchResult {
  const q = normQuery(query);
  if (!q) return { q, episodes: [], series: [], total: 0 };
  const list = allSeries(catalog);
  const eps: { r: number; si: number; ei: number; item: EpisodeHit }[] = [];
  list.forEach((s, si) => {
    const card = cardOf(s);
    const genre = firstGenre(s);
    (Array.isArray(s.episodes) ? s.episodes : []).forEach((e, ei) => {
      const title = isPlayable(e) ? titleOf(e) : null;
      if (!title) return;
      const m = normMap(title);
      const i = m.text.indexOf(q);
      if (i < 0) return;
      eps.push({ r: i === 0 ? 0 : 1, si, ei, item: {
        seriesId: s.id, n: e.n, title, seriesTitle: s.title, genre: genre ? genre.trim() : null, poster: e.poster || card.poster,
        match: [m.at[i], m.at[i + q.length - 1] + 1], isNew: isNewEpisode(e, now, windowDays),
      } });
    });
  });
  eps.sort((a, b) => a.r - b.r || a.si - b.si || a.ei - b.ei);
  const rank = (s: SeriesEntry) => {
    const t = norm(s.title);
    if (t.startsWith(q)) return 0;
    if (t.includes(q)) return 1;
    return [...(s.tags || []), ...(s.genres || [])].some((x) => norm(x).includes(q)) ? 2 : -1;
  };
  const series = list.map((s, i) => ({ s, i, r: rank(s) })).filter((x) => x.r >= 0).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => cardOf(x.s));
  const episodes = eps.map((x) => x.item);
  return { q, episodes, series, total: episodes.length + series.length };
}
