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

/** Can the viewer watch this episode now? Coming-soon episodes are never open. */
export function isOpen(ep, freeEpisodes, ent, now) {
  if (!isPlayable(ep)) return false;
  return isFree(ep, freeEpisodes) || isWeeklyActive(ent, now) || hasEpisode(ent, ep.n);
}

/** "soon" | "free" | "unlocked" | "locked" (exactly one tag per row, AC-4). */
export function episodeAccess(ep, freeEpisodes, ent, now) {
  if (!isPlayable(ep)) return "soon";
  if (isFree(ep, freeEpisodes)) return "free";
  return isOpen(ep, freeEpisodes, ent, now) ? "unlocked" : "locked";
}
