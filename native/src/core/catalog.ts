import type { Catalog, CatalogShelf, CatalogV3, Episode, Series, SeriesEntry } from "./types";
export interface CatalogResult { ok: boolean; catalog: CatalogV3 | null; errors: string[]; empty: boolean }
// Catalog schema v3 validation (v1 -> v2 -> v3 migrated). Returns a result object, never throws.
// v3: { schema:3, app:{name}, series:[{id, title, ..., monetization, episodes[]}], shelves[], featured[], ranking[] }.
// Port of app/core/catalog.js (same behaviour; shared/contract/catalog.cases.json).
// The app brand (app.name) and a series title are separate things: "ROOM 12" is one series, not the app.
const str = (s: unknown): s is string => typeof s === "string" && s.trim() !== "";
const isObj = (x: unknown): x is Record<string, any> => x !== null && typeof x === "object" && !Array.isArray(x);

const MODES = ["off", "demo", "live"];
export const BADGES: readonly string[] = ["new", "hot", "exclusive"];
/** Placeholder brand used for migrated v1/v2 catalogs and the shipped catalog until the owner picks a name. */
export const APP_NAME_PLACEHOLDER = "APP NAME";
/** Size caps (a hostile or broken catalog cannot make the app allocate or render without bound). */
export const LIMITS = { series: 200, episodes: 500, shelves: 50, shelfItems: 200, featured: 20, ranking: 100, genres: 10, tags: 20, badges: 3, appName: 60, title: 120, tagline: 300, synopsis: 2000, label: 40, shelfTitle: 60 };
const ID = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;
export const isId = (s: unknown): s is string => typeof s === "string" && ID.test(s);
const within = (s: unknown, max: number): s is string => str(s) && s.length <= max;

/** Same-origin relative path only: no scheme, no leading slash, no "..", no backslash. */
export function isSafePath(p: unknown): boolean {
  if (!str(p) || p !== p.trim()) return false;
  if (/[\u0000- \u007f-\u009f‎‏‪-‮⁦-⁩?#\\]/.test(p)) return false;
  if (/%(?:2e|2f|5c|[01][0-9a-f]|7f)/i.test(p)) return false;
  if (p.startsWith("/") || /^[a-z][a-z0-9+.-]*:/i.test(p)) return false;
  return !p.split("/").some((seg) => seg === ".." || seg === "." || seg === "");
}

const SOURCE_TYPES = ["video/mp4", "application/vnd.apple.mpegurl", "application/x-mpegURL"];
/** Absolute https URL: parseable, non-empty host, no userinfo, no control chars/whitespace/backslash. */
export function isSafeHttps(u: unknown): boolean {
  if (!str(u) || u !== u.trim() || !/^https:\/\/[^/?#]/.test(u)) return false;
  if (/[\u0000- \u007f-\u009f‎‏‪-‮⁦-⁩\\]/.test(u)) return false;
  try { const p = new URL(u); return p.protocol === "https:" && p.hostname !== "" && p.username === "" && p.password === "" && !u.split("/")[2].includes("@"); } catch { return false; }
}
const isSource = (x: unknown) => isObj(x) && (isSafePath(x.src) || isSafeHttps(x.src)) && SOURCE_TYPES.includes(x.type);

const DATE = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2}))?$/;
/**
 * Release date -> epoch ms, or NaN. "YYYY-MM-DD" (UTC midnight) or a full date-time WITH an offset ("Z" or "+05:30").
 * A date-time without an offset is rejected: engines read it as local time, so web and native would disagree.
 */
export function releaseTime(s: unknown): number {
  const m = typeof s === "string" ? DATE.exec(s) : null;
  if (!m) return NaN;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  const day = new Date(Date.UTC(y, mo - 1, d));
  if (day.getUTCFullYear() !== y || day.getUTCMonth() !== mo - 1 || day.getUTCDate() !== d) return NaN; // 2026-02-30
  if (m[4] !== undefined && (+m[4] > 23 || +m[5] > 59 || (m[6] !== undefined && +m[6] > 59))) return NaN;
  const t = Date.parse(s as string);
  return Number.isFinite(t) ? t : NaN;
}
export const isReleaseDate = (s: unknown): boolean => Number.isFinite(releaseTime(s));

const slug = (s: unknown): string => (typeof s === "string" ? s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64).replace(/-+$/, "") : "");

/** v1 -> v2 (genres[] from genre) -> v3 (series[0], app placeholder, per-series shelves -> top-level shelves). Non-mutating; anything else is returned untouched for validateCatalog to judge. */
export function migrateCatalog(raw: unknown): unknown {
  if (!isObj(raw)) return raw;
  let c: Record<string, any> = raw;
  if (c.schema === 1) {
    const s = c.series;
    c = { ...c, schema: 2, series: isObj(s) ? { ...s, genres: s.genres !== undefined ? s.genres : str(s.genre) ? [s.genre] : [] } : s };
  }
  if (c.schema !== 2) return c;
  const s = c.series;
  if (!isObj(s)) return { schema: 3, app: { name: APP_NAME_PLACEHOLDER }, series: s, legacy: true, episodes: c.episodes };
  const { shelves: names, ...rest } = s;
  const id = s.id !== undefined ? s.id : "series-1";
  const series: Record<string, any> = { ...rest, id, episodes: c.episodes };
  if (series.poster === undefined && Array.isArray(c.episodes)) {
    const p = c.episodes.find((e: unknown) => isObj(e) && e.video !== undefined && isSafePath(e.poster)); // released rows only: never a coming-soon poster
    if (p) series.poster = p.poster;
  }
  const shelves: { id: string; title: string; seriesIds: string[] }[] = [];
  if (names !== undefined && !(Array.isArray(names) && names.every(str))) series.shelves = names; // keep it so the validator reports series.shelves
  else for (const [i, n] of ((names || []) as string[]).entries()) {
    const sid = slug(n) || `shelf-${i + 1}`;
    if (!shelves.some((x) => x.id === sid)) shelves.push({ id: sid, title: n.trim(), seriesIds: [id] });
  }
  return { schema: 3, app: { name: APP_NAME_PLACEHOLDER }, series: [series], shelves, legacy: true };
}

function checkEpisodes(list: unknown, at: string, errors: string[]): Episode[] {
  const eps: Episode[] = [];
  if (!Array.isArray(list)) { errors.push(`${at}: must be an array`); return eps; }
  if (list.length > LIMITS.episodes) { errors.push(`${at}: at most ${LIMITS.episodes} episodes`); return eps; }
  list.forEach((e, i) => {
    const ea = `${at}[${i}]`;
    if (!isObj(e)) { errors.push(`${ea}: must be an object`); return; }
    if (!Number.isInteger(e.n) || e.n !== i + 1) errors.push(`${ea}.n: must be ${i + 1} (unique integers from 1, in order)`);
    const out: Record<string, any> = { n: e.n };
    if (e.title !== undefined) out.title = e.title;
    if (e.title !== undefined && typeof e.title === "string" && e.title.length > LIMITS.title) errors.push(`${ea}.title: at most ${LIMITS.title} characters`);
    if (e.releaseDate !== undefined) { if (isReleaseDate(e.releaseDate)) out.releaseDate = e.releaseDate; else errors.push(`${ea}.releaseDate: must be YYYY-MM-DD or an ISO date-time with an offset`); }
    if (e.video !== undefined) {
      if (!isSafePath(e.video)) errors.push(`${ea}.video: must be a safe relative path`);
      if (!str(e.title)) errors.push(`${ea}.title: required for a playable episode`);
      const c = e.captions;
      if (!(c === "burned" || (isSafePath(c) && c.endsWith(".vtt")))) errors.push(`${ea}.captions: must be "burned" or a relative .vtt path`);
      if (e.poster !== undefined && !isSafePath(e.poster)) errors.push(`${ea}.poster: must be a safe relative path`);
      if (e.durationSec !== undefined && !(typeof e.durationSec === "number" && Number.isFinite(e.durationSec) && e.durationSec > 0)) errors.push(`${ea}.durationSec: must be a positive number`);
      if (e.sources !== undefined && !(Array.isArray(e.sources) && e.sources.every(isSource))) errors.push(`${ea}.sources: must be an array of {src, type} (safe path or https URL; type video/mp4, application/vnd.apple.mpegurl or application/x-mpegURL)`);
      for (const k of ["video", "poster", "captions", "durationSec", "placeholder", "publishedAt", "sources"]) if (e[k] !== undefined) out[k] = e[k];
    }
    eps.push(out as Episode);
  });
  return eps;
}

const strList = (v: unknown, max: number, maxLen: number) => Array.isArray(v) && v.length <= max && v.every((x) => within(x, maxLen));

function checkSeries(s: unknown, at: string, epAt: string, errors: string[], requirePoster: boolean): SeriesEntry | null {
  if (!isObj(s)) { errors.push(`${at}: missing`); return null; }
  const out: Record<string, any> = {};
  if (!isId(s.id)) errors.push(`${at}.id: required, lowercase letters, digits and "-" (max 64)`);
  if (!str(s.title)) errors.push(`${at}.title: required non-empty string`);
  else if (s.title.length > LIMITS.title) errors.push(`${at}.title: at most ${LIMITS.title} characters`);
  if (!str(s.aiLabel)) errors.push(`${at}.aiLabel: required non-empty string`);
  if (!Number.isInteger(s.freeEpisodes) || s.freeEpisodes < 0) errors.push(`${at}.freeEpisodes: integer >= 0 required`);
  for (const k of ["poster", "heroArt"]) if (s[k] !== undefined && !isSafePath(s[k])) errors.push(`${at}.${k}: must be a safe relative path`);
  if (requirePoster && s.poster === undefined) errors.push(`${at}.poster: required (a safe relative path)`);
  if (s.monetization !== undefined && !MODES.includes(s.monetization)) errors.push(`${at}.monetization: must be "off", "demo" or "live"`);
  if (s.tagline !== undefined && !within(s.tagline, LIMITS.tagline)) errors.push(`${at}.tagline: non-empty string, at most ${LIMITS.tagline} characters`);
  if (s.synopsis !== undefined && !within(s.synopsis, LIMITS.synopsis)) errors.push(`${at}.synopsis: non-empty string, at most ${LIMITS.synopsis} characters`);
  if (s.genre !== undefined && !within(s.genre, LIMITS.label)) errors.push(`${at}.genre: non-empty string, at most ${LIMITS.label} characters`);
  if (s.genres !== undefined && !strList(s.genres, LIMITS.genres, LIMITS.label)) errors.push(`${at}.genres: must be an array of non-empty strings (max ${LIMITS.genres}, ${LIMITS.label} chars each)`);
  if (s.tags !== undefined && !strList(s.tags, LIMITS.tags, LIMITS.label)) errors.push(`${at}.tags: must be an array of non-empty strings (max ${LIMITS.tags}, ${LIMITS.label} chars each)`);
  if (s.shelves !== undefined) errors.push(`${at}.shelves: must be an array of non-empty strings`); // only a broken v2 input still carries it
  if (s.badges !== undefined && !(Array.isArray(s.badges) && s.badges.length <= LIMITS.badges && s.badges.every((b: unknown) => BADGES.includes(b as string)) && new Set(s.badges).size === s.badges.length)) errors.push(`${at}.badges: must be unique values from "new", "hot", "exclusive" (owner-set)`);
  if (s.releaseDate !== undefined && !isReleaseDate(s.releaseDate)) errors.push(`${at}.releaseDate: must be YYYY-MM-DD or an ISO date-time with an offset`);
  out.genres = Array.isArray(s.genres) ? [...s.genres] : [];
  out.tags = Array.isArray(s.tags) ? [...s.tags] : [];
  out.badges = Array.isArray(s.badges) ? [...s.badges] : [];
  for (const k of ["id", "title", "tagline", "synopsis", "genre", "aiLabel", "freeEpisodes", "poster", "heroArt", "releaseDate", "monetization"]) if (s[k] !== undefined) out[k] = s[k];
  out.episodes = checkEpisodes(s.episodes, epAt, errors);
  return out as SeriesEntry;
}

/** List of known series ids: unique, all known, capped. */
function checkIdList(v: unknown, at: string, max: number, known: Set<string>, errors: string[]): string[] {
  if (v === undefined) return [];
  if (!Array.isArray(v) || v.length > max) { errors.push(`${at}: must be an array of series ids (max ${max})`); return []; }
  if (new Set(v).size !== v.length) errors.push(`${at}: duplicate series id`);
  for (const id of v) if (!known.has(id)) errors.push(`${at}: unknown series id ${JSON.stringify(String(id)).slice(0, 80)}`);
  return [...v] as string[];
}

/** -> {ok, catalog|null, errors:string[], empty:boolean}. Zero episodes is valid (empty:true). catalog is always schema 3. */
export function validateCatalog(input: unknown): CatalogResult {
  const raw: any = migrateCatalog(input);
  const errors: string[] = [];
  const fail = (): CatalogResult => ({ ok: false, catalog: null, errors, empty: false });
  if (!isObj(raw)) { errors.push("catalog: must be an object"); return fail(); }
  if (raw.schema !== 3) { errors.push("schema: must be 1, 2 or 3"); return fail(); }
  const legacy = raw.legacy === true && input !== raw; // migrated v1/v2: keep the old error paths ("series.title", "episodes[0].video")
  if (!isObj(raw.app) || !within(raw.app.name, LIMITS.appName)) errors.push(`app.name: required non-empty string (max ${LIMITS.appName} characters)`);
  const series: SeriesEntry[] = [];
  if (legacy) {
    const s = checkSeries(raw.series && raw.series[0] !== undefined ? raw.series[0] : raw.series, "series", "episodes", errors, false);
    if (s) series.push(s);
    else if (!Array.isArray(raw.episodes)) errors.push("episodes: must be an array");
  } else if (!Array.isArray(raw.series) || raw.series.length === 0) errors.push("series: must be a non-empty array");
  else if (raw.series.length > LIMITS.series) errors.push(`series: at most ${LIMITS.series}`);
  else raw.series.forEach((s: unknown, i: number) => { const o = checkSeries(s, `series[${i}]`, `series[${i}].episodes`, errors, true); if (o) series.push(o); });
  const known = new Set<string>();
  for (const s of series) { if (known.has(s.id)) errors.push(`series: duplicate id ${JSON.stringify(s.id)}`); known.add(s.id); }
  const shelves: CatalogShelf[] = [];
  if (raw.shelves !== undefined) {
    if (!Array.isArray(raw.shelves) || raw.shelves.length > LIMITS.shelves) errors.push(`shelves: must be an array (max ${LIMITS.shelves})`);
    else {
      const ids = new Set<string>();
      raw.shelves.forEach((sh: unknown, i: number) => {
        const at = `shelves[${i}]`;
        if (!isObj(sh)) { errors.push(`${at}: must be an object`); return; }
        if (!isId(sh.id)) errors.push(`${at}.id: required, lowercase letters, digits and "-"`);
        else if (ids.has(sh.id)) errors.push(`${at}.id: duplicate shelf id`);
        ids.add(sh.id);
        if (!within(sh.title, LIMITS.shelfTitle)) errors.push(`${at}.title: required non-empty string (max ${LIMITS.shelfTitle} characters)`);
        const list = sh.seriesIds === undefined ? (errors.push(`${at}.seriesIds: required`), []) : checkIdList(sh.seriesIds, `${at}.seriesIds`, LIMITS.shelfItems, known, errors);
        shelves.push({ id: sh.id, title: sh.title, seriesIds: list });
      });
    }
  }
  const featured = checkIdList(raw.featured, "featured", LIMITS.featured, known, errors);
  const ranking = checkIdList(raw.ranking, "ranking", LIMITS.ranking, known, errors);
  if (errors.length) return fail();
  const catalog: CatalogV3 = { schema: 3, app: { name: raw.app.name }, series, shelves, featured, ranking };
  return { ok: true, catalog, errors, empty: series.every((s) => s.episodes.length === 0) };
}

const views = new WeakMap<object, Map<string, Catalog>>();
/**
 * One series as the existing screens see it: { schema, series: <series without episodes>, episodes }.
 * Accepts a v3 catalog (series `id`, default the first series), an already single-series catalog (returned as is),
 * or a bare v3 series. Unknown id / no series -> null. The view adds `genre` (genres[0]) and `shelves` (titles of owner shelves holding it)
 * so v2-era code keeps behaving identically. Views are cached per catalog object (pure: same input, same output).
 */
export function seriesCatalog(x: CatalogV3 | Catalog | SeriesEntry | null | undefined, id?: string | null): Catalog | null;
export function seriesCatalog(x: unknown, id?: string | null): Catalog | null;
export function seriesCatalog(x: unknown, id?: string | null): Catalog | null {
  if (!isObj(x)) return null;
  if (Array.isArray(x.series)) {
    const s = id === undefined || id === null ? x.series[0] : x.series.find((y: unknown) => isObj(y) && y.id === id);
    if (!isObj(s)) return null;
    let m = views.get(x); if (!m) { m = new Map(); views.set(x, m); }
    if (!m.has(s.id)) m.set(s.id, viewOf(s, x));
    return m.get(s.id)!;
  }
  if (isObj(x.series)) return x as Catalog;
  if (Array.isArray(x.episodes)) return viewOf(x, null);
  return x as unknown as Catalog;
}
function viewOf(s: Record<string, any>, cat: Record<string, any> | null): Catalog {
  const { episodes, ...meta } = s;
  if (meta.genre === undefined && Array.isArray(meta.genres) && meta.genres.length) meta.genre = meta.genres[0];
  meta.shelves = cat && Array.isArray(cat.shelves) ? cat.shelves.filter((sh: CatalogShelf) => Array.isArray(sh.seriesIds) && sh.seriesIds.includes(s.id)).map((sh: CatalogShelf) => sh.title) : [];
  return { schema: 3, series: meta as Series, episodes: Array.isArray(episodes) ? episodes : [] };
}
/** All series of a v3 catalog ([] otherwise). */
export const allSeries = (c: unknown): SeriesEntry[] => (isObj(c) && Array.isArray(c.series) ? (c.series.filter(isObj) as SeriesEntry[]) : []);
