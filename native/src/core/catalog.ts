import type { Catalog } from "./types";
export interface CatalogResult { ok: boolean; catalog: Catalog | null; errors: string[]; empty: boolean }
// Catalog schema v1/v2 validation (v1 is migrated to v2). Returns a result object, never throws.
const str = (s: unknown): s is string => typeof s === "string" && s.trim() !== "";
const isObj = (x: unknown): x is Record<string, any> => x !== null && typeof x === "object" && !Array.isArray(x);

const MODES = ["off", "demo", "live"];

/** Same-origin relative path only: no scheme, no leading slash, no "..", no backslash. */
export function isSafePath(p: unknown): boolean {
  if (!str(p) || p !== p.trim()) return false;
  if (/[\u0000-\u0020\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069?#\\]/.test(p)) return false;
  if (/%(?:2e|2f|5c|[01][0-9a-f]|7f)/i.test(p)) return false;
  if (p.startsWith("/") || /^[a-z][a-z0-9+.-]*:/i.test(p)) return false;
  return !p.split("/").some((seg) => seg === ".." || seg === "." || seg === "");
}

const SOURCE_TYPES = ["video/mp4", "application/vnd.apple.mpegurl", "application/x-mpegURL"];
/** Absolute https URL: parseable, non-empty host, no userinfo, no control chars/whitespace/backslash. */
export function isSafeHttps(u: unknown) {
  if (!str(u) || u !== u.trim() || !/^https:\/\/[^/?#]/.test(u)) return false;
  if (/[\u0000-\u0020\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069\\]/.test(u)) return false;
  try { const p = new URL(u); return p.protocol === "https:" && p.hostname !== "" && p.username === "" && p.password === "" && !u.split("/")[2].includes("@"); } catch { return false; }
}
const isSource = (x: unknown) => isObj(x) && (isSafePath(x.src) || isSafeHttps(x.src)) && SOURCE_TYPES.includes(x.type);

/** v1 -> v2 (non-mutating): genres[] derived from series.genre. Anything else is returned untouched for validateCatalog to judge. */
export function migrateCatalog(raw: unknown): unknown {
  if (!isObj(raw) || raw.schema !== 1) return raw;
  const s = raw.series;
  const series = isObj(s) ? { ...s, genres: s.genres !== undefined ? s.genres : str(s.genre) ? [s.genre] : [] } : s;
  return { ...raw, schema: 2, series };
}

/** -> {ok, catalog|null, errors:string[], empty:boolean}. Zero episodes is valid (empty:true). */
export function validateCatalog(input: unknown): CatalogResult {
  const raw: any = migrateCatalog(input);
  const errors: string[] = [];
  const fail = () => ({ ok: false, catalog: null, errors, empty: false });
  if (!isObj(raw)) { errors.push("catalog: must be an object"); return fail(); }
  if (raw.schema !== 2) errors.push("schema: must be 1 or 2");
  const s = raw.series;
  const series: Record<string, any> = {};
  if (!isObj(s)) errors.push("series: missing");
  else {
    if (!str(s.title)) errors.push("series.title: required non-empty string");
    if (!str(s.aiLabel)) errors.push("series.aiLabel: required non-empty string");
    if (!Number.isInteger(s.freeEpisodes) || s.freeEpisodes < 0) errors.push("series.freeEpisodes: integer >= 0 required");
    if (s.poster !== undefined && !isSafePath(s.poster)) errors.push("series.poster: must be a safe relative path");
    if (s.monetization !== undefined && !MODES.includes(s.monetization)) errors.push('series.monetization: must be "off", "demo" or "live"');
    for (const k of ["genres", "shelves"]) if (s[k] !== undefined && !(Array.isArray(s[k]) && s[k].every(str))) errors.push(`series.${k}: must be an array of non-empty strings`);
    series.genres = Array.isArray(s.genres) ? [...s.genres] : [];
    series.shelves = Array.isArray(s.shelves) ? [...s.shelves] : [];
    for (const k of ["id", "title", "tagline", "genre", "aiLabel", "freeEpisodes", "poster", "monetization"]) if (s[k] !== undefined) series[k] = s[k];
  }
  const eps: Record<string, any>[] = [];
  if (!Array.isArray(raw.episodes)) errors.push("episodes: must be an array");
  else raw.episodes.forEach((e, i) => {
    const at = `episodes[${i}]`;
    if (!isObj(e)) { errors.push(`${at}: must be an object`); return; }
    if (!Number.isInteger(e.n) || e.n !== i + 1) errors.push(`${at}.n: must be ${i + 1} (unique integers from 1, in order)`);
    const out: Record<string, any> = { n: e.n };
    if (e.title !== undefined) out.title = e.title;
    const playable = e.video !== undefined;
    if (playable) {
      if (!isSafePath(e.video)) errors.push(`${at}.video: must be a safe relative path`);
      if (!str(e.title)) errors.push(`${at}.title: required for a playable episode`);
      const c = e.captions;
      if (!(c === "burned" || (isSafePath(c) && c.endsWith(".vtt")))) errors.push(`${at}.captions: must be "burned" or a relative .vtt path`);
      if (e.poster !== undefined && !isSafePath(e.poster)) errors.push(`${at}.poster: must be a safe relative path`);
      if (e.durationSec !== undefined && !(typeof e.durationSec === "number" && Number.isFinite(e.durationSec) && e.durationSec > 0)) errors.push(`${at}.durationSec: must be a positive number`);
      if (e.sources !== undefined && !(Array.isArray(e.sources) && e.sources.every(isSource))) errors.push(`${at}.sources: must be an array of {src, type} (safe path or https URL; type video/mp4, application/vnd.apple.mpegurl or application/x-mpegURL)`);
      for (const k of ["video", "poster", "captions", "durationSec", "placeholder", "publishedAt", "sources"]) if (e[k] !== undefined) out[k] = e[k];
    }
    eps.push(out);
  });
  if (errors.length) return fail();
  return { ok: true, catalog: { schema: 2, series, episodes: eps } as Catalog, errors, empty: eps.length === 0 };
}
