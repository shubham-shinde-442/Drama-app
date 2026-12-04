// Navigation state machine for the app shell. Pure: (state, event, context) -> { state, effects }.
// Root.tsx holds the state in useReducer-style and runs the effects (announce, grant). Tested in __tests__/nav.test.ts.
import type { Catalog, CatalogV3, Entitlements } from "./types";
import { seriesCatalog } from "./catalog";
import { accessFor, moneyOn, monetizationOf } from "./entitlements";
import { nextActionFor } from "./episodes";
import { accountsEnabled } from "./accounts";

export type Screen = { name: "home" } | { name: "series" } | { name: "watch"; n: number } | { name: "end" } | { name: "terms" | "privacy" } | { name: "settings" } | { name: "auth"; mode: "login" | "signup" };
export type Tab = "home" | "library" | "profile";
/** from "player": closing returns Home (AC-28). from "home": the paywall was opened over whatever is showing (Home, or the player via the Episodes sheet), so closing stays there. */
export type PaywallState = { n: number; from: "home" | "player" } | null;
export interface NavState {
  screen: Screen;
  paywall: PaywallState;
  /** episode whose row/button gets screen-reader focus when Home shows again */
  restoreN: number | null;
  tab: Tab;
  /** where Terms / Privacy go back to (screen and the paywall that was open) */
  back: { screen: Screen; paywall: PaywallState } | null;
}
export type NavEvent =
  | { type: "open"; n: number }
  | { type: "ended"; n: number }
  | { type: "closePaywall" }
  | { type: "unlock"; kind: "week" | "coins" }
  | { type: "legal"; kind: "terms" | "privacy" }
  | { type: "legalBack" }
  | { type: "home" }
  | { type: "series" } // open the series detail (Home hero or a search result)
  | { type: "tab"; tab: Tab }
  | { type: "again" }
  | { type: "settings" }
  | { type: "auth"; mode: "login" | "signup" }
  | { type: "back" }; // hardware back
export type NavEffect = { type: "announce"; key: string; vars?: Record<string, number> } | { type: "grantWeekly" } | { type: "grantEpisode"; n: number };
export interface NavContext { /** a single-series view, or a v3 catalog (= its first series) */ catalog: Catalog | CatalogV3; entitlements: Entitlements; now: number; /** accounts flag; defaults to accountsEnabled(). When false the auth screen is unreachable. */ accounts?: boolean }
export interface NavResult { state: NavState; effects: NavEffect[]; /** only for "back": false = let the OS handle it */ handled?: boolean }

export const initialNav = (): NavState => ({ screen: { name: "home" }, paywall: null, restoreN: null, tab: "home", back: null });
const done = (state: NavState, effects: NavEffect[] = []): NavResult => ({ state, effects });
const isLegal = (s: Screen) => s.name === "terms" || s.name === "privacy";

export function navReduce(s: NavState, e: NavEvent, ctx: NavContext): NavResult {
  const cat = seriesCatalog(ctx.catalog)!; // v3 catalog -> its first series; a view passes through
  // Free launch: with monetization "off" there is no paywall, so paywall/unlock events are ignored (entitlements are never touched).
  if (!moneyOn(monetizationOf(cat)) && (e.type === "closePaywall" || e.type === "unlock")) return done(s);
  // Accounts deferred (ADR 009): with the flag off, auth events are inert and an auth screen can never be shown.
  if (e.type === "auth" && !(ctx.accounts ?? accountsEnabled())) return done(s);
  switch (e.type) {
    case "open": {
      const ep = cat.episodes.find((x) => x.n === e.n);
      if (!ep) return done(s);
      const acc = accessFor(cat, ep, ctx.entitlements, ctx.now);
      if (acc === "soon") return done(s, [{ type: "announce", key: "toast_soon" }]);
      if (acc === "locked") return done({ ...s, restoreN: e.n, paywall: { n: e.n, from: "home" } });
      return done({ ...s, restoreN: e.n, screen: { name: "watch", n: e.n } });
    }
    case "ended": {
      const a = nextActionFor({ catalog: cat, currentN: e.n, entitlements: ctx.entitlements, now: ctx.now });
      if (a.type === "play") return done({ ...s, restoreN: a.n, screen: { name: "watch", n: a.n } }, [{ type: "announce", key: "toast_episode_changed", vars: { n: a.n } }]);
      if (a.type === "paywall") return done({ ...s, restoreN: a.n, paywall: { n: a.n, from: "player" } });
      // UX finding 2: after the last playable episode (next is "soon" or none) show the end screen, which says more is coming; Home would list inert "Soon" rows.
      if (a.type === "soon") return done({ ...s, screen: { name: "end" } }, [{ type: "announce", key: "toast_more_soon" }]);
      return done({ ...s, screen: { name: "end" } }, [{ type: "announce", key: "toast_end_of_series" }]);
    }
    case "closePaywall":
      if (!s.paywall) return done(s);
      return done({ ...s, paywall: null, screen: s.paywall.from === "player" ? { name: "home" } : s.screen }); // AC-28
    case "unlock": {
      if (!s.paywall) return done(s);
      const n = s.paywall.n;
      return done(
        { ...s, paywall: null, restoreN: n, screen: { name: "watch", n } }, // AC-32: land in the requested episode
        [e.kind === "week" ? { type: "grantWeekly" } : { type: "grantEpisode", n }, { type: "announce", key: e.kind === "week" ? "toast_unlocked_week" : "toast_unlocked_coins", vars: { n } }],
      );
    }
    case "legal":
      // Keep the first return target when going Terms -> Privacy.
      return done({ ...s, back: isLegal(s.screen) ? s.back : { screen: s.screen, paywall: s.paywall }, paywall: null, screen: { name: e.kind } });
    case "legalBack":
      return done(s.back ? { ...s, screen: s.back.screen, paywall: s.back.paywall, back: null } : { ...s, screen: { name: "home" }, back: null });
    case "series": return done({ ...s, screen: { name: "series" } });
    case "home": return done({ ...s, screen: { name: "home" } });
    case "tab": return done({ ...s, tab: e.tab });
    case "again": return done({ ...s, screen: { name: "watch", n: 1 } });
    case "settings": return done({ ...s, screen: { name: "settings" } });
    case "auth": return done({ ...s, screen: { name: "auth", mode: e.mode } });
    case "back":
      if (s.paywall) return { ...navReduce(s, { type: "closePaywall" }, ctx), handled: true };
      if (isLegal(s.screen)) return { ...navReduce(s, { type: "legalBack" }, ctx), handled: true };
      if (s.screen.name !== "home") return { state: { ...s, screen: { name: "home" } }, effects: [], handled: true };
      return { state: s, effects: [], handled: false };
  }
}
