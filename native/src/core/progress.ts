// Progress saving rules, resume rule, next-episode decision, home button target. Pure.
import type { AppState, Catalog, CatalogV3, Entitlements, Episode } from "./types";
import { seriesCatalog } from "./catalog";
export type NextAction = { type: "play" | "paywall" | "soon"; n: number } | { type: "end"; n: null };
export interface HomeTarget { n: number; kind: "watch" | "continue" | "again" }
import { isOpen, isPlayable } from "./entitlements";

export const SAVE_INTERVAL_MS = 5000;
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const posInt = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1;

/** Throttle: true at most once per 5 s; `force` for pause / visibilitychange hidden / pagehide. */
export function shouldSave({ lastSavedAt, now, force = false }: { lastSavedAt?: unknown; now?: unknown; force?: boolean }) {
  if (force) return true;
  if (!num(now)) return false;
  if (!num(lastSavedAt) || lastSavedAt <= 0) return true;
  if (now < lastSavedAt) return true; // clock went backwards
  return now - lastSavedAt >= SAVE_INTERVAL_MS;
}

/** Seconds to seek to on open, or 0. Resume only if 3 <= t <= duration - 3 (AC-16). */
export function resumeTime(saved: unknown, duration: unknown, { minStart = 3, endGuard = 3 } = {}): number {
  if (!num(saved) || !num(duration) || duration <= 0) return 0;
  if (saved < minStart || saved > duration - endGuard) return 0;
  return saved;
}

export function recordProgress(progress: unknown, n: unknown, t: unknown, duration?: unknown): Record<string, number> {
  const base: Record<string, number> = progress && typeof progress === "object" && !Array.isArray(progress) ? (progress as Record<string, number>) : {};
  if (!posInt(n) || !num(t) || t < 0) return { ...base };
  const v = num(duration) && duration > 0 ? Math.min(t, duration) : t;
  return { ...base, [n]: v };
}
export function clearProgress(progress: unknown, n: unknown): Record<string, number> {
  const out: Record<string, number> = { ...(progress && typeof progress === "object" && !Array.isArray(progress) ? (progress as object) : {}) };
  delete out[n as string];
  return out;
}
export const MIN_SAVE_SEC = 3;
/** Real watching: progress and `last` are recorded together, and only once >= 3 s were watched (S-1, AC-16). */
export function recordPlayed(state: AppState, n: unknown, t: unknown, duration?: unknown): AppState {
  if (!posInt(n) || !num(t) || t < MIN_SAVE_SEC) return state;
  return { ...state, last: n, progress: recordProgress(state.progress, n, t, duration) };
}
/** AC-17: ended -> progress removed, last = that episode. */
export const markEnded = (state: AppState, n: unknown): AppState => (posInt(n) ? { ...state, progress: clearProgress(state.progress, n), last: n } : state);

/**
 * What happens when episode currentN ends or Next is pressed.
 * -> {type:"play",n} | {type:"paywall",n} | {type:"soon",n} | {type:"end",n:null}
 */
export function nextAction({ catalog, currentN, entitlements, now }: { catalog: Catalog | CatalogV3 | null; currentN: number; entitlements: Entitlements; now: number }): NextAction {
  catalog = seriesCatalog(catalog); // v3 catalog -> its first series (single-series view); a view passes through
  const eps: Episode[] = catalog && Array.isArray(catalog.episodes) ? catalog.episodes : [];
  const i = eps.findIndex((e) => e.n === currentN);
  const end: NextAction = { type: "end", n: null };
  if (i < 0 || i + 1 >= eps.length) return end;
  const nx: Episode = eps[i + 1];
  if (!isPlayable(nx)) return { type: "soon", n: nx.n };
  return isOpen(nx, catalog!.series.freeEpisodes, entitlements, now) ? { type: "play", n: nx.n } : { type: "paywall", n: nx.n };
}

/**
 * Home primary button (AC-2, AC-3). -> {n, kind:"watch"|"continue"|"again"} or null if nothing is watchable.
 * watch = "Watch episode N", continue = "Continue episode N", again = "Watch episode N again".
 */
export function homeTarget({ catalog, state, now }: { catalog: Catalog | CatalogV3 | null; state: AppState; now: number }): HomeTarget | null {
  catalog = seriesCatalog(catalog); // v3 catalog -> its first series (single-series view); a view passes through
  const eps: Episode[] = catalog && Array.isArray(catalog.episodes) ? catalog.episodes : [];
  const free = catalog && catalog.series && catalog.series.freeEpisodes;
  const open = (e: Episode) => isOpen(e, free, state.entitlements, now);
  const firstOpen = eps.find(open);
  if (!firstOpen) return null;
  const last = eps.find((e: Episode) => e.n === state.last);
  if (last && open(last)) {
    if (num(state.progress && state.progress[last.n])) return { n: last.n, kind: "continue" };
    const after = eps.find((e) => e.n > last.n && open(e));
    return after ? { n: after.n, kind: "continue" } : { n: firstOpen.n, kind: "again" };
  }
  return { n: firstOpen.n, kind: "watch" };
}
