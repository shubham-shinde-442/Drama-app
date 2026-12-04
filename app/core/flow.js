// Access-aware flow decisions (next episode, home button, reset). Pure. Every access decision goes through accessFor,
// so monetization "off" never produces a paywall or a locked state. In "demo"/"live" the results equal progress.js.
import { accessFor, moneyOn, monetizationOf } from "./entitlements.js";
import { seriesCatalog } from "./catalog.js";

const num = (v) => typeof v === "number" && Number.isFinite(v);

/** Watchable now? (not "soon", not "locked"). */
export const isOpenFor = (catalog, ep, ent, now) => { const a = accessFor(catalog, ep, ent, now); return a !== "soon" && a !== "locked"; };

/** Same contract as progress.nextAction: {type:"play"|"paywall"|"soon"|"end", n}. "paywall" never occurs when money is off. */
export function nextActionFor({ catalog, currentN, entitlements, now }) {
  catalog = seriesCatalog(catalog); // v3 catalog -> its first series (single-series view); a view passes through
  const eps = catalog && Array.isArray(catalog.episodes) ? catalog.episodes : [];
  const i = eps.findIndex((e) => e.n === currentN);
  if (i < 0 || i + 1 >= eps.length) return { type: "end", n: null };
  const nx = eps[i + 1], a = accessFor(catalog, nx, entitlements, now);
  if (a === "soon") return { type: "soon", n: nx.n };
  return a === "locked" ? { type: "paywall", n: nx.n } : { type: "play", n: nx.n };
}

/** Last playable episode: nothing after it can be played now (next is "soon" or there is no next). Hides Next so it never leads to a dead end. */
export const isLastPlayable = ({ catalog, currentN, entitlements, now }) => { const t = nextActionFor({ catalog, currentN, entitlements, now }).type; return t === "end" || t === "soon"; };

/** Same contract as progress.homeTarget. */
export function homeTargetFor({ catalog, state, now }) {
  catalog = seriesCatalog(catalog); // v3 catalog -> its first series (single-series view); a view passes through
  const eps = catalog && Array.isArray(catalog.episodes) ? catalog.episodes : [];
  const open = (e) => isOpenFor(catalog, e, state.entitlements, now);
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

/** Is money (paywall, coins, passes, tags) visible for this catalog? */
export const showMoney = (catalog) => moneyOn(monetizationOf(catalog));

/** Reset in free mode: progress only. Saved entitlements are kept so flipping back to "demo" restores them. */
export const resetProgressOnly = (state) => ({ ...state, last: null, progress: {} });
