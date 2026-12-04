// Hash routes: #/ , #/watch/N , #/unlock/N. Pure.
import { accessFor } from "./entitlements.js";
import { seriesCatalog } from "./catalog.js";

const NUM = /^[1-9]\d{0,5}$/; // positive integer, no leading zero, max 999999

/** -> {name:"home"|"watch"|"unlock", n?, invalid}. Unknown hash -> home with invalid:true. */
export function parseHash(hash) {
  if (typeof hash !== "string") return { name: "home", invalid: true };
  let h = hash.startsWith("#") ? hash.slice(1) : hash;
  if (h === "" || h === "/") return { name: "home", invalid: false };
  if (h.length > 1 && h.endsWith("/")) h = h.slice(0, -1);
  if (h === "/terms") return { name: "terms", invalid: false };
  if (h === "/privacy") return { name: "privacy", invalid: false };
  const m = /^\/(watch|unlock)\/([^/]*)$/.exec(h);
  if (m && NUM.test(m[2])) return { name: m[1], n: Number(m[2]), invalid: false };
  return { name: "home", invalid: true };
}

export function buildHash(route) {
  if (route && (route.name === "terms" || route.name === "privacy")) return `#/${route.name}`;
  if (route && (route.name === "watch" || route.name === "unlock") && Number.isInteger(route.n) && route.n >= 1) return `#/${route.name}/${route.n}`;
  return "#/";
}

/**
 * Reconcile a parsed route with catalog + entitlements.
 * watch: unknown/soon -> home; locked -> unlock; unlock: already open -> watch (race); unknown/soon -> home.
 */
export function resolveRoute(route, catalog, entitlements, now) {
  catalog = seriesCatalog(catalog); // v3 catalog -> its first series (single-series view); a view passes through
  const home = { name: "home" };
  if (route && (route.name === "terms" || route.name === "privacy")) return { name: route.name };
  if (!route || (route.name !== "watch" && route.name !== "unlock")) return home;
  if (!catalog || !Array.isArray(catalog.episodes)) return home;
  const ep = catalog.episodes.find((e) => e.n === route.n);
  const acc = accessFor(catalog, ep, entitlements, now);
  if (acc === "soon") return home;
  return acc === "locked" ? { name: "unlock", n: route.n } : { name: "watch", n: route.n }; // monetization off: never "locked"
}

/** "back" if the app pushed history entries this session (depth > 0), else "replace-home" (never leave the app). */
export const backPlan = (depth) => (Number.isInteger(depth) && depth > 0 ? "back" : "replace-home");
