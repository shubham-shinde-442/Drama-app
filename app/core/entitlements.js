// Demo entitlements. Pure; `now` is always injected (epoch ms).
export const WEEK_MS = 7 * 24 * 3600 * 1000;

export const defaultEntitlements = () => ({ weeklyUntil: 0, episodes: [] });
const posInt = (n) => Number.isInteger(n) && n >= 1;

export const isPlayable = (ep) => !!ep && typeof ep === "object" && typeof ep.video === "string" && ep.video !== "";
export const isFree = (ep, freeEpisodes) => !!ep && posInt(ep.n) && Number.isInteger(freeEpisodes) && ep.n <= freeEpisodes;

export function isWeeklyActive(ent, now) {
  return !!ent && typeof ent.weeklyUntil === "number" && Number.isFinite(ent.weeklyUntil) && Number.isFinite(now) && now < ent.weeklyUntil;
}
const hasEpisode = (ent, n) => !!ent && Array.isArray(ent.episodes) && ent.episodes.includes(n);

/** Weekly pass: expires exactly 7 days after purchase (re-buying restarts from `now`). */
export function grantWeekly(ent, now) {
  return { ...normalize(ent), weeklyUntil: now + WEEK_MS };
}
/** Coins: unlock only episode n (idempotent, sorted). */
export function grantEpisode(ent, n) {
  const e = normalize(ent);
  if (!posInt(n) || e.episodes.includes(n)) return e;
  return { ...e, episodes: [...e.episodes, n].sort((a, b) => a - b) };
}
function normalize(ent) {
  return {
    weeklyUntil: ent && typeof ent.weeklyUntil === "number" && Number.isFinite(ent.weeklyUntil) ? ent.weeklyUntil : 0,
    episodes: ent && Array.isArray(ent.episodes) ? ent.episodes.filter(posInt) : [],
  };
}

/** Monetization flag: only "off" switches money off. Absent/unknown behave as "demo"; "live" is inert (same as "demo") until a PaymentProvider exists. */
// Fail-safe: ONLY the exact string "off" turns money off; anything else ("OFF", null, typos) is treated as demo.
export const moneyOn = (mode) => mode !== "off";
/** The series a call refers to: a v3 catalog -> its FIRST series; a single-series view {series, episodes} -> .series; else the value itself (a bare series). */
export const seriesOf = (x) => (!x || typeof x !== "object" ? null : Array.isArray(x.series) ? x.series[0] || null : x.series && typeof x.series === "object" ? x.series : x);
/** monetization of a series (or of the first series of a catalog / view), "demo" when absent. Only the literal "off" turns money off (moneyOn). */
export const monetizationOf = (seriesOrCatalog) => { const s = seriesOf(seriesOrCatalog); return (s && s.monetization) || "demo"; };

/** Can the viewer watch this episode now? Coming-soon episodes are never open. mode "off": every playable episode is open. */
export function isOpen(ep, freeEpisodes, ent, now, mode = "demo") {
  if (!isPlayable(ep)) return false;
  if (!moneyOn(mode)) return true;
  return isFree(ep, freeEpisodes) || isWeeklyActive(ent, now) || hasEpisode(ent, ep.n);
}

/** "soon" | "free" | "unlocked" | "locked" (exactly one tag per row, AC-4); mode "off" gives only "soon" | "open". */
export function episodeAccess(ep, freeEpisodes, ent, now, mode = "demo") {
  if (!isPlayable(ep)) return "soon";
  if (!moneyOn(mode)) return "open";
  if (isFree(ep, freeEpisodes)) return "free";
  return isOpen(ep, freeEpisodes, ent, now, mode) ? "unlocked" : "locked";
}

/** One-liner for call sites: the access tag of `ep` under its series' flag and freeEpisodes (series, view, or v3 catalog = first series). */
export const accessFor = (catalog, ep, ent, now) => {
  const s = seriesOf(catalog);
  return episodeAccess(ep, s && s.freeEpisodes, ent, now, monetizationOf(s));
};
