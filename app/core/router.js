// Hash routes (ADR-010 decision 3.1). Pure. Hash input is untrusted: unknown routes, bad ids and oversize input -> home, invalid:true.
// Never build HTML from route parts; ids are checked against strict patterns, the genre is decoded text only.
import { accessFor } from "./entitlements.js";
import { seriesCatalog, allSeries, isId } from "./catalog.js";

const NUM = /^[1-9]\d{0,5}$/; // positive integer, no leading zero, max 999999
export const SERIES_ID = /^[a-z0-9][a-z0-9_-]{0,39}$/; // same as core/sync.js SERIES_RE
export const MAX_HASH = 512; // characters, before decoding
export const MAX_GENRE = 60; // characters, after decoding
const BAD_GENRE = /[\u0000-\u001f\u007f/]/;

// Single-segment routes with no parameters: path -> name.
const STATIC = {
  "/new": "new", "/ranking": "ranking", "/categories": "categories", "/search": "search", "/foryou": "foryou",
  "/mylist": "mylist", "/me": "me", "/me/settings": "settings", "/me/about": "about", "/terms": "terms", "/privacy": "privacy",
};
const PATH = Object.fromEntries(Object.entries(STATIC).map(([k, v]) => [v, k]));
export const HOME_SUBTABS = ["home", "new", "ranking", "categories"];

const INVALID = () => ({ name: "home", invalid: true });
const isSeriesId = (s) => typeof s === "string" && SERIES_ID.test(s);
const isN = (n) => Number.isInteger(n) && n >= 1 && n <= 999999;

/** Decoded, lowercased genre or null (bad escape, empty, too long, control chars or "/"). */
function genreOf(seg) {
  let g;
  try { g = decodeURIComponent(seg); } catch { return null; }
  g = g.trim().toLowerCase();
  return g && g.length <= MAX_GENRE && !BAD_GENRE.test(g) ? g : null;
}
const okGenre = (g) => typeof g === "string" && g === g.trim().toLowerCase() && g !== "" && g.length <= MAX_GENRE && !BAD_GENRE.test(g);

/**
 * -> {name, invalid, ...params}. Names: home new ranking categories genre(genre) shelf(id) search foryou series(seriesId)
 * watch(seriesId, n) unlock(n) mylist me settings about terms privacy. Legacy `#/watch/N` -> {name:"watch", seriesId:null, n, legacy:true}.
 * Unknown/malformed/oversize hash -> {name:"home", invalid:true}. Never throws.
 */
export function parseHash(hash) {
  if (typeof hash !== "string" || hash.length > MAX_HASH) return INVALID();
  let h = hash.startsWith("#") ? hash.slice(1) : hash;
  if (h === "" || h === "/") return { name: "home", invalid: false };
  if (h.length > 1 && h.endsWith("/")) h = h.slice(0, -1);
  if (Object.prototype.hasOwnProperty.call(STATIC, h)) return { name: STATIC[h], invalid: false };
  const p = h.split("/");
  if (p[0] !== "" || p.length < 3 || p.length > 4) return INVALID();
  const [, kind, a, b] = p;
  if (p.length === 3) {
    if ((kind === "watch" || kind === "unlock") && NUM.test(a)) {
      return kind === "watch" ? { name: "watch", seriesId: null, n: Number(a), legacy: true, invalid: false } : { name: "unlock", n: Number(a), invalid: false };
    }
    if (kind === "series" && isSeriesId(a)) return { name: "series", seriesId: a, invalid: false };
    if (kind === "shelf" && isId(a)) return { name: "shelf", id: a, invalid: false };
    if (kind === "genre") { const g = genreOf(a); if (g) return { name: "genre", genre: g, invalid: false }; }
    return INVALID();
  }
  if (kind === "watch" && isSeriesId(a) && NUM.test(b)) return { name: "watch", seriesId: a, n: Number(b), invalid: false };
  return INVALID();
}

/** Route -> hash. Anything not valid -> "#/". `watch` without a seriesId builds the legacy `#/watch/N` (today's app.js). */
export function buildHash(route) {
  if (!route || typeof route !== "object") return "#/";
  const { name } = route;
  if (typeof name === "string" && Object.prototype.hasOwnProperty.call(PATH, name)) return `#${PATH[name]}`;
  if (name === "watch" && isN(route.n)) return isSeriesId(route.seriesId) ? `#/watch/${route.seriesId}/${route.n}` : (route.seriesId == null ? `#/watch/${route.n}` : "#/");
  if (name === "unlock" && isN(route.n)) return `#/unlock/${route.n}`;
  if (name === "series" && isSeriesId(route.seriesId)) return `#/series/${route.seriesId}`;
  if (name === "shelf" && isId(route.id)) return `#/shelf/${route.id}`;
  if (name === "genre" && okGenre(route.genre)) return `#/genre/${encodeURIComponent(route.genre)}`;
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

/** Single-series view of series `sid`, only when that series is really in the catalog (a passed-through view must match too). */
function viewFor(catalog, sid) {
  const v = seriesCatalog(catalog, sid);
  return v && v.series && v.series.id === sid ? v : null;
}

/**
 * ADR-010 3.1 reconcile for the new screens. The route is canonicalised first (buildHash/parseHash), so a hand-built route is
 * checked like a hash. Legacy `#/watch/N` -> the first series. `#/ranking` without ranking (opts.hasRanking falsy) -> home.
 * series: unknown -> home. watch: unknown series -> home; unknown or coming-soon episode -> that series' detail;
 * locked (money on) -> unlock. shelf: unknown in the catalog -> home. Result has no `invalid` flag.
 */
export function resolveRoute2(route, catalog, entitlements, now, opts = {}) {
  const home = { name: "home" };
  const r = parseHash(buildHash(route));
  if (r.invalid) return home;
  const out = { ...r }; delete out.invalid; delete out.legacy;
  switch (r.name) {
    case "ranking": return opts && opts.hasRanking ? out : home;
    case "shelf": return catalog && Array.isArray(catalog.shelves) && catalog.shelves.some((sh) => sh && sh.id === r.id) ? out : home;
    case "series": return viewFor(catalog, r.seriesId) ? out : home;
    case "unlock": {
      const v = resolveRoute(r, catalog, entitlements, now);
      const first = allSeries(catalog)[0];
      const sid = first && isSeriesId(first.id) ? first.id : null;
      return v.name === "home" ? home : v.name === "watch" && sid ? { name: "watch", seriesId: sid, n: v.n } : v;
    }
    case "watch": {
      let sid = r.seriesId;
      if (sid === null) { const first = allSeries(catalog)[0] || (seriesCatalog(catalog) || {}).series; sid = first && isSeriesId(first.id) ? first.id : null; }
      if (sid === null) return home;
      const view = viewFor(catalog, sid);
      if (!view || !Array.isArray(view.episodes)) return home;
      const ep = view.episodes.find((e) => e && e.n === r.n);
      const acc = ep ? accessFor(view, ep, entitlements, now) : "soon";
      if (acc === "soon") return { name: "series", seriesId: sid };
      return acc === "locked" ? { name: "unlock", seriesId: sid, n: r.n } : { name: "watch", seriesId: sid, n: r.n };
    }
    default: return out;
  }
}

/**
 * ADR-010 3.1 history table -> "push" | "replace". replace: first navigation (no `from`), a legacy redirect, between Home
 * sub-tabs, episode-to-episode inside one series' Player, the same hash again, and re-tapping the active tab (opts.retap).
 * Everything else (tab switch, opening a screen) pushes.
 */
export function historyMode(from, to, opts = {}) {
  if (!to || typeof to !== "object") return "replace";
  if (!from || typeof from !== "object" || to.legacy || (opts && opts.retap)) return "replace";
  if (HOME_SUBTABS.includes(from.name) && HOME_SUBTABS.includes(to.name)) return "replace";
  if (from.name === "watch" && to.name === "watch" && (from.seriesId ?? null) === (to.seriesId ?? null)) return "replace";
  if (buildHash(from) === buildHash(to)) return "replace";
  return "push";
}

/** "back" if the app pushed history entries this session (depth > 0), else "replace-home" (never leave the app). */
export const backPlan = (depth) => (Number.isInteger(depth) && depth > 0 ? "back" : "replace-home");
