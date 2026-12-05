// Free-mode navigation (ADR-010 decision 3.2, spec 1.1-1.3): 4 tabs, a screen stack per tab, one sheet layer,
// and (money-on only) a paywall layer. Pure: (state, event, context) -> { state, effects }. No React here.
// Replaces core/nav.ts once the shell swaps over (W2-06). Unknown or invalid events return the SAME state object.
import type { Catalog, CatalogV3, Entitlements } from "./types";
import { seriesCatalog } from "./catalog";
import { accessFor, defaultEntitlements, moneyOn, monetizationOf } from "./entitlements";
import { nextActionFor } from "./episodes";
import { accountsEnabled } from "./accounts";

export type Tab = "home" | "foryou" | "mylist" | "me";
export const TABS: readonly Tab[] = ["home", "foryou", "mylist", "me"];
export type HomeSub = "popular" | "new" | "ranking" | "categories";
export const HOME_SUBS: readonly HomeSub[] = ["popular", "new", "ranking", "categories"];

export type Screen =
  | { name: "root" }
  | { name: "genre"; genre: string }
  | { name: "shelf"; id: string }
  | { name: "search" }
  | { name: "series"; seriesId: string }
  | { name: "watch"; seriesId: string; n: number }
  | { name: "settings" }
  | { name: "about" }
  | { name: "terms" }
  | { name: "privacy" }
  | { name: "auth"; mode: "login" | "signup" }; // unreachable while accounts are off

export type Sheet =
  | { kind: "episodes"; seriesId: string; currentN?: number }
  | { kind: "report"; seriesId?: string; n?: number; reason?: string }
  | { kind: "share"; seriesId: string; n?: number }
  | { kind: "playback" }
  | { kind: "reset" }
  | { kind: "firstrun" };

/**
 * Money-on only. `tab` + `depth` pin the paywall to the stack level it was opened on: it is visible only while that tab's
 * stack has exactly that depth, so a legal page pushed from it hides it and Back reveals it again (NQ-17).
 * from "player": closing pops the player (AC-28); from "home": closing stays on whatever is showing.
 */
export type Paywall = { seriesId: string; n: number; from: "home" | "player"; tab: Tab; depth: number };

export interface NavState {
  tab: Tab;
  stacks: Record<Tab, Screen[]>;
  homeSub: HomeSub;
  sheet: Sheet | null;
  paywall: Paywall | null;
  /** episode whose row/tile gets screen-reader focus when the previous screen shows again */
  restore: { seriesId: string; n: number } | null;
}

export type NavEvent =
  | { type: "tab"; tab: Tab }
  | { type: "homeSub"; sub: HomeSub }
  | { type: "push"; screen: Screen }
  | { type: "open"; seriesId: string; n: number }
  | { type: "ended"; seriesId: string; n: number }
  | { type: "back" }
  | { type: "sheet"; sheet: Sheet | null } // null closes
  | { type: "closePaywall" } // money-on only
  | { type: "unlock"; kind: "week" | "coins" }; // money-on only

export type NavEffect =
  | { type: "announce"; key: string; vars?: Record<string, number> }
  | { type: "scrollTop"; tab: Tab }
  | { type: "grantWeekly"; seriesId: string }
  | { type: "grantEpisode"; seriesId: string; n: number };

export interface NavContext {
  /** v3 catalog (many series) or a single-series view */
  catalog: Catalog | CatalogV3;
  now: number;
  /** Entitlements of one series; the shell passes `(id) => seriesView(device, id).entitlements`. Default: none. */
  entitlementsFor?: (seriesId: string) => Entitlements;
  /** accounts flag; defaults to accountsEnabled(). When false auth screens are unreachable. */
  accounts?: boolean;
}
export interface NavResult { state: NavState; effects: NavEffect[]; /** only for "back": false = let the OS handle it */ handled?: boolean }

/** Max screens in one tab stack, root included. Older pushed screens are dropped (the root is never dropped). */
export const MAX_STACK = 10;

const ROOT: Screen = { name: "root" };
export const initialNav = (): NavState => ({
  tab: "home",
  stacks: { home: [ROOT], foryou: [ROOT], mylist: [ROOT], me: [ROOT] },
  homeSub: "popular",
  sheet: null,
  paywall: null,
  restore: null,
});

const done = (state: NavState, effects: NavEffect[] = []): NavResult => ({ state, effects });
const str = (v: unknown): v is string => typeof v === "string" && v !== "";
const posInt = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 1;
const optPosInt = (v: unknown) => v === undefined || posInt(v);
const isTab = (t: unknown): t is Tab => TABS.includes(t as Tab);

export const topOf = (s: NavState): Screen => { const st = s.stacks[s.tab]; return st[st.length - 1] ?? ROOT; };
/** The paywall is showing (it can be hidden under a legal page pushed from it, or on another tab). */
export const paywallVisible = (s: NavState): boolean => !!s.paywall && s.paywall.tab === s.tab && s.stacks[s.tab].length === s.paywall.depth;
/** Spec 1.1: tab bar on tab roots and Search only; never under the paywall. Sheets over Home keep it; a sheet over the player has no tab bar anyway. */
export const showTabBar = (s: NavState): boolean => { const t = topOf(s).name; return (t === "root" || t === "search") && !paywallVisible(s); };

function validScreen(x: unknown, accounts: boolean): x is Screen {
  if (!x || typeof x !== "object") return false;
  const v = x as Record<string, unknown>;
  switch (v.name) {
    case "genre": return str(v.genre);
    case "shelf": return str(v.id);
    case "series": return str(v.seriesId);
    case "watch": return str(v.seriesId) && posInt(v.n);
    case "auth": return accounts && (v.mode === "login" || v.mode === "signup");
    case "search": case "settings": case "about": case "terms": case "privacy": return true;
    default: return false; // "root" is reached with tab / back, never pushed
  }
}
function validSheet(x: unknown): x is Sheet {
  if (!x || typeof x !== "object") return false;
  const v = x as Record<string, unknown>;
  switch (v.kind) {
    case "episodes": return str(v.seriesId) && optPosInt(v.currentN);
    case "report": return (v.seriesId === undefined || str(v.seriesId)) && optPosInt(v.n) && (v.reason === undefined || typeof v.reason === "string");
    case "share": return str(v.seriesId) && optPosInt(v.n);
    case "playback": case "reset": case "firstrun": return true;
    default: return false;
  }
}
const sameScreen = (a: Screen, b: Screen) => JSON.stringify(a) === JSON.stringify(b);

/** Push on the current tab (no duplicate of the top), capped at MAX_STACK by dropping the oldest pushed screen. */
function pushOn(s: NavState, screen: Screen): NavState {
  const st = s.stacks[s.tab];
  if (sameScreen(st[st.length - 1], screen)) return s.sheet ? { ...s, sheet: null } : s;
  let next = [...st, screen];
  if (next.length > MAX_STACK) next = [next[0], ...next.slice(next.length - MAX_STACK + 1)];
  return { ...s, sheet: null, stacks: { ...s.stacks, [s.tab]: next } };
}
/** Episode to episode: replace the player on top (ADR-003); push when the top is not a player. */
function watch(s: NavState, seriesId: string, n: number): NavState {
  const st = s.stacks[s.tab];
  const screen: Screen = { name: "watch", seriesId, n };
  const base = { ...s, restore: { seriesId, n } };
  if (st[st.length - 1].name !== "watch") return pushOn(base, screen);
  return { ...base, sheet: null, stacks: { ...s.stacks, [s.tab]: [...st.slice(0, -1), screen] } };
}
const pop = (s: NavState): NavState => ({ ...s, stacks: { ...s.stacks, [s.tab]: s.stacks[s.tab].slice(0, -1) } });

/** A paywall whose stack level was popped away (Back, re-tap) is gone for good. Same object when nothing changes. */
function dropOrphanPaywall(r: NavResult): NavResult {
  const p = r.state.paywall;
  if (!p || r.state.stacks[p.tab].length >= p.depth) return r;
  return { ...r, state: { ...r.state, paywall: null } };
}

export function navReduce2(s: NavState, e: NavEvent, ctx: NavContext): NavResult {
  return dropOrphanPaywall(reduce(s, e, ctx));
}

function reduce(s: NavState, e: NavEvent, ctx: NavContext): NavResult {
  if (!e || typeof e !== "object") return done(s);
  const accounts = ctx.accounts ?? accountsEnabled();
  const ent = (id: string) => ctx.entitlementsFor?.(id) ?? defaultEntitlements();
  switch (e.type) {
    case "tab": {
      if (!isTab(e.tab)) return done(s);
      if (e.tab !== s.tab) return done({ ...s, tab: e.tab, sheet: null });
      // Re-tap the active tab: pop to its root, keep the Home sub-tab, scroll to top (spec 1.1).
      const st = s.stacks[s.tab];
      const next = st.length > 1 || s.sheet ? { ...s, sheet: null, stacks: { ...s.stacks, [s.tab]: [st[0]] } } : s;
      return done(next, [{ type: "scrollTop", tab: s.tab }]);
    }
    case "homeSub": {
      if (!HOME_SUBS.includes(e.sub)) return done(s);
      if (s.tab === "home" && s.homeSub === e.sub) return done(s);
      return done({ ...s, tab: "home", homeSub: e.sub }); // replace, not a stack entry (spec 1.2)
    }
    case "push":
      return validScreen(e.screen, accounts) ? done(pushOn(s, e.screen)) : done(s);
    case "open": {
      if (!str(e.seriesId) || !posInt(e.n)) return done(s);
      const view = seriesCatalog(ctx.catalog, e.seriesId);
      const ep = view?.episodes.find((x) => x.n === e.n);
      if (!view || !ep) return done(s);
      const acc = accessFor(view, ep, ent(e.seriesId), ctx.now);
      if (acc === "soon") return done(s, [{ type: "announce", key: "toast_soon" }]);
      if (acc === "locked") { // never with money off: accessFor gives only "open" | "soon" there
        return done({ ...s, sheet: null, restore: { seriesId: e.seriesId, n: e.n }, paywall: { seriesId: e.seriesId, n: e.n, from: "home", tab: s.tab, depth: s.stacks[s.tab].length } });
      }
      return done(watch(s, e.seriesId, e.n));
    }
    case "ended": {
      if (!str(e.seriesId) || !posInt(e.n)) return done(s);
      const view = seriesCatalog(ctx.catalog, e.seriesId);
      if (!view) return done(s);
      const a = nextActionFor({ catalog: view, currentN: e.n, entitlements: ent(e.seriesId), now: ctx.now });
      if (a.type === "play") return done(watch(s, e.seriesId, a.n), [{ type: "announce", key: "toast_episode_changed", vars: { n: a.n } }]);
      if (a.type === "paywall") {
        return done({ ...s, restore: { seriesId: e.seriesId, n: a.n }, paywall: { seriesId: e.seriesId, n: a.n, from: "player", tab: s.tab, depth: s.stacks[s.tab].length } });
      }
      // Caught up: the player shows its caught-up state (C-endcard) in place; navigation does not move.
      return done(s, [{ type: "announce", key: a.type === "soon" ? "toast_more_soon" : "toast_end_of_series" }]);
    }
    case "sheet": {
      if (e.sheet === null) return done(s.sheet ? { ...s, sheet: null } : s);
      if (!validSheet(e.sheet)) return done(s);
      return done({ ...s, sheet: e.sheet });
    }
    case "closePaywall": {
      const p = s.paywall;
      if (!p || !moneyOn(monetizationOf(seriesCatalog(ctx.catalog, p.seriesId)))) return done(s);
      const cleared = { ...s, paywall: null };
      // AC-28: from the player, closing leaves the player.
      if (p.from === "player" && p.tab === s.tab && topOf(s).name === "watch" && s.stacks[s.tab].length > 1) return done(pop(cleared));
      return done(cleared);
    }
    case "unlock": {
      const p = s.paywall;
      if (!p || (e.kind !== "week" && e.kind !== "coins") || !moneyOn(monetizationOf(seriesCatalog(ctx.catalog, p.seriesId)))) return done(s);
      const landed = watch({ ...s, paywall: null }, p.seriesId, p.n); // AC-32: land in the requested episode
      return done(landed, [
        e.kind === "week" ? { type: "grantWeekly", seriesId: p.seriesId } : { type: "grantEpisode", seriesId: p.seriesId, n: p.n },
        { type: "announce", key: e.kind === "week" ? "toast_unlocked_week" : "toast_unlocked_coins", vars: { n: p.n } },
      ]);
    }
    case "back": {
      // Order: sheet -> paywall -> pushed screen -> Home tab -> unhandled (the OS leaves the app).
      if (s.sheet) return { state: { ...s, sheet: null }, effects: [], handled: true };
      if (paywallVisible(s)) {
        const r = reduce(s, { type: "closePaywall" }, ctx);
        // A stale paywall (money now off) must never trap Back.
        return { state: r.state === s ? { ...s, paywall: null } : r.state, effects: r.effects, handled: true };
      }
      if (s.stacks[s.tab].length > 1) return { state: pop(s), effects: [], handled: true };
      if (s.tab !== "home") return { state: { ...s, tab: "home" }, effects: [], handled: true };
      return { state: s, effects: [], handled: false };
    }
    default:
      return done(s);
  }
}
