// Pure view-model for the Home episode list and the free-launch reset. No React.
import type { Catalog, CatalogV3, Episode, ViewState } from "./types";
import { seriesCatalog } from "./catalog";
import { accessFor, moneyOn, monetizationOf, type Access } from "./entitlements";
import { rowIcon, rowTag, targetFor } from "./episodes";

export type HomeIcon = "play" | "unlock" | "lock" | "clock";
export type HomeTag = "free" | "unlocked" | "locked" | "soon";
export interface HomeRow { n: number; access: Access; tag: HomeTag | undefined; icon: HomeIcon; soon: boolean }

/** One Home row. Demo: exactly the old decoration (free play, unlocked unlock, locked lock, soon clock + tag). Off: only "soon" is decorated (clock + Soon tag); every other row is a plain play row. */
export function homeRow(catalog: Catalog, e: Episode, state: ViewState, now: number): HomeRow {
  const access = accessFor(catalog, e, state.entitlements, now);
  const tag = rowTag({ tag: access });
  const icon: HomeIcon = rowIcon({ current: false, tag: access }) ?? (access === "unlocked" ? "unlock" : "play");
  return { n: e.n, access, tag, icon, soon: access === "soon" };
}

export const homeRows = (catalog: Catalog | CatalogV3, state: ViewState, now: number): HomeRow[] => {
  const cat = seriesCatalog(catalog); // v3 catalog -> its first series
  return cat ? cat.episodes.map((e) => homeRow(cat, e, state, now)) : [];
};

/** Hero / continue button target; follows the monetization flag (never a paywall when off). */
export const homeButtonTarget = (catalog: Catalog | CatalogV3 | null, state: ViewState, now: number) => targetFor(catalog, state, now);

/** The "demo build" footer line only exists while money is on. */
export const showDemoFooter = (catalog: Pick<Catalog, "series"> | CatalogV3 | null | undefined): boolean => moneyOn(monetizationOf(catalog));

/** Reset in free mode clears watch progress only; saved entitlements are kept (web: resetProgressOnly). */
export const resetProgressOnly = <T extends Pick<ViewState, "last" | "progress">>(state: T): T => ({ ...state, last: null, progress: {} });
