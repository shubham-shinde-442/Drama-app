// Rows for the in-player Episodes sheet and the Library "My List" target. Pure.
import type { Catalog, CatalogV3, Entitlements, Episode, ViewState } from "./types";
import { seriesCatalog } from "./catalog";
import { accessFor, moneyOn, monetizationOf, type Access } from "./entitlements";
import { nextAction, type NextAction } from "./progress";

export type RowAction = "switch" | "paywall" | "soon" | "none"; // none = the episode already playing; "paywall" never occurs when monetization is "off"
export interface EpisodeRow { n: number; title: string; durationSec: number | null; tag: Access; current: boolean; action: RowAction }

export function episodeRows(catalog: Catalog | CatalogV3 | null, state: ViewState, now: number, currentN: number): EpisodeRow[] {
  catalog = seriesCatalog(catalog); // v3 catalog -> its first series (single-series view); a view passes through
  if (!catalog || !Array.isArray(catalog.episodes)) return [];
  return catalog.episodes.map((e) => {
    const tag = accessFor(catalog, e, state.entitlements, now);
    const current = e.n === currentN;
    const action: RowAction = current ? "none" : tag === "soon" ? "soon" : tag === "locked" ? "paywall" : "switch";
    return { n: e.n, title: e.title ?? "", durationSec: typeof e.durationSec === "number" && e.durationSec > 0 ? e.durationSec : null, tag, current, action };
  });
}

/** Row decoration per access tag. "open" (monetization off) shows no tag and no icon: nothing is free, locked or unlocked. */
export const rowIcon = (r: Pick<EpisodeRow, "current" | "tag">): "play" | "lock" | "clock" | undefined => (r.current ? "play" : r.tag === "locked" ? "lock" : r.tag === "soon" ? "clock" : undefined);
export const rowTag = (r: Pick<EpisodeRow, "tag">) => (r.tag === "open" ? undefined : r.tag);

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
/** Watchable now: free / unlocked (demo) or open (off). */
const watchable = (a: Access) => a === "free" || a === "unlocked" || a === "open";

/**
 * What happens when episode currentN ends or Next is pressed, honouring the monetization flag.
 * "off": same as nextAction but a next playable episode is always "play" (never "paywall"). "demo"/"live": exactly nextAction.
 */
export function nextActionFor({ catalog, currentN, entitlements, now }: { catalog: Catalog | CatalogV3 | null; currentN: number; entitlements: Entitlements; now: number }): NextAction {
  const a = nextAction({ catalog, currentN, entitlements, now });
  return a.type === "paywall" && !moneyOn(monetizationOf(catalog)) ? { type: "play", n: a.n } : a;
}

/** Last playable episode: nothing after it can be played now (next is "soon" or there is none). The Player hides Next there so it never leads to a dead end. */
export const isLastPlayable = (args: { catalog: Catalog | CatalogV3 | null; currentN: number; entitlements: Entitlements; now: number }): boolean => {
  const t = nextActionFor(args).type;
  return t === "end" || t === "soon";
};

/**
 * Home primary button target (AC-2, AC-3), decided through accessFor so it follows the monetization flag.
 * watch = first open episode, continue = last opened (or the next open one after it), again = nothing left after the last.
 */
export function targetFor(catalog: Catalog | CatalogV3 | null, state: ViewState, now: number): { n: number; kind: "watch" | "continue" | "again" } | null {
  catalog = seriesCatalog(catalog); // v3 catalog -> its first series (single-series view); a view passes through
  const eps: Episode[] = catalog && Array.isArray(catalog.episodes) ? catalog.episodes : [];
  const open = (e: Episode) => watchable(accessFor(catalog, e, state.entitlements, now));
  const firstOpen = eps.find(open);
  if (!firstOpen) return null;
  const last = eps.find((e) => e.n === state.last);
  if (last && open(last)) {
    if (num(state.progress && state.progress[last.n])) return { n: last.n, kind: "continue" };
    const after = eps.find((e) => e.n > last.n && open(e));
    return after ? { n: after.n, kind: "continue" } : { n: firstOpen.n, kind: "again" };
  }
  return { n: firstOpen.n, kind: "watch" };
}

/** The episode the My List series card opens: same rule as the Home button (continue, else first open). */
export function myListItem(catalog: Catalog | CatalogV3 | null, state: ViewState, now: number): { n: number; kind: "watch" | "continue" | "again" } | null {
  if (!state.myList) return null;
  return targetFor(catalog, state, now);
}
