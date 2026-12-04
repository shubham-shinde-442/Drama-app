import type { Episode, Entitlements, Catalog, CatalogV3, Monetization, Series } from "./types";
// Demo entitlements. Pure; `now` is always injected (epoch ms).
export const WEEK_MS = 7 * 24 * 3600 * 1000;

export const defaultEntitlements = (): Entitlements => ({ weeklyUntil: 0, episodes: [] });
const posInt = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1;

export const isPlayable = (ep: unknown): boolean => !!ep && typeof ep === "object" && typeof (ep as Episode).video === "string" && (ep as Episode).video !== "";
export const isFree = (ep: Episode | null | undefined, freeEpisodes: unknown): boolean => !!ep && posInt(ep.n) && Number.isInteger(freeEpisodes) && ep.n <= (freeEpisodes as number);

export function isWeeklyActive(ent: Partial<Entitlements> | null | undefined, now: number) {
  return !!ent && typeof ent.weeklyUntil === "number" && Number.isFinite(ent.weeklyUntil) && Number.isFinite(now) && now < ent.weeklyUntil;
}
const hasEpisode = (ent: Partial<Entitlements> | null | undefined, n: number) => !!ent && Array.isArray(ent.episodes) && ent.episodes.includes(n);

/** Weekly pass: expires exactly 7 days after purchase (re-buying restarts from `now`). */
export function grantWeekly(ent: Partial<Entitlements> | null | undefined, now: number): Entitlements {
  return { ...normalize(ent), weeklyUntil: now + WEEK_MS };
}
/** Coins: unlock only episode n (idempotent, sorted). */
export function grantEpisode(ent: Partial<Entitlements> | null | undefined, n: number): Entitlements {
  const e = normalize(ent);
  if (!posInt(n) || e.episodes.includes(n)) return e;
  return { ...e, episodes: [...e.episodes, n].sort((a, b) => a - b) };
}
function normalize(ent: Partial<Entitlements> | null | undefined): Entitlements {
  return {
    weeklyUntil: ent && typeof ent.weeklyUntil === "number" && Number.isFinite(ent.weeklyUntil) ? ent.weeklyUntil : 0,
    episodes: ent && Array.isArray(ent.episodes) ? ent.episodes.filter(posInt) : [],
  };
}

export type Access = "soon" | "free" | "unlocked" | "locked" | "open";
type Ent = Partial<Entitlements> | null | undefined;

/** Monetization flag: only "off" switches money off. Absent/unknown behave as "demo"; "live" is inert (same as "demo") until a PaymentProvider exists. */
// Fail-safe: ONLY the exact string "off" turns money off; anything else ("OFF", null, typos) is treated as demo.
export const moneyOn = (mode?: string | null): boolean => mode !== "off";
/** Anything that names a series: a v3 catalog (first series), a single-series view, or a series itself. */
export type SeriesRef = Pick<Catalog, "series"> | CatalogV3 | Series | null | undefined;
/** The series a call refers to: a v3 catalog -> its FIRST series; a single-series view {series, episodes} -> .series; else the value itself (a bare series). */
export const seriesOf = (x: SeriesRef | unknown): Series | null => {
  if (!x || typeof x !== "object") return null;
  const v = x as any;
  return Array.isArray(v.series) ? v.series[0] || null : v.series && typeof v.series === "object" ? v.series : v;
};
/** monetization of a series (or of the first series of a catalog / view), "demo" when absent. Only the literal "off" turns money off (moneyOn). */
export const monetizationOf = (seriesOrCatalog: SeriesRef): Monetization => seriesOf(seriesOrCatalog)?.monetization || "demo";

/** Can the viewer watch this episode now? Coming-soon episodes are never open. mode "off": every playable episode is open. */
export function isOpen(ep: Episode | null | undefined, freeEpisodes: unknown, ent: Ent, now: number, mode: Monetization = "demo"): boolean {
  if (!isPlayable(ep)) return false;
  if (!moneyOn(mode)) return true;
  return isFree(ep, freeEpisodes) || isWeeklyActive(ent, now) || hasEpisode(ent, ep!.n);
}

/** "soon" | "free" | "unlocked" | "locked" (exactly one tag per row, AC-4); mode "off" gives only "soon" | "open". */
export function episodeAccess(ep: Episode | null | undefined, freeEpisodes: unknown, ent: Ent, now: number, mode: Monetization = "demo"): Access {
  if (!isPlayable(ep)) return "soon";
  if (!moneyOn(mode)) return "open";
  if (isFree(ep, freeEpisodes)) return "free";
  return isOpen(ep, freeEpisodes, ent, now, mode) ? "unlocked" : "locked";
}

/** One-liner for call sites: the access tag of `ep` under its series' flag and freeEpisodes (series, view, or v3 catalog = first series). */
export const accessFor = (catalog: SeriesRef, ep: Episode | null | undefined, ent: Ent, now: number): Access => {
  const s = seriesOf(catalog);
  return episodeAccess(ep, s?.freeEpisodes, ent, now, monetizationOf(s));
};
