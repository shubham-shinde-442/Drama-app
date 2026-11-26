import type { Catalog } from "./types";
export interface CatalogResult { ok: boolean; catalog: Catalog | null; errors: string[]; empty: boolean }
// Catalog schema v1 validation. Returns a result object, never throws.
const str = (s: unknown): s is string => typeof s === "string" && s.trim() !== "";
const isObj = (x: unknown): x is Record<string, any> => x !== null && typeof x === "object" && !Array.isArray(x);

/** Same-origin relative path only: no scheme, no leading slash, no "..", no backslash. */
export function isSafePath(p: unknown): boolean {
  if (!str(p) || p !== p.trim()) return false;
  if (/[\u0000-\u0020\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069?#\\]/.test(p)) return false;
  if (/%(?:2e|2f|5c|[01][0-9a-f]|7f)/i.test(p)) return false;
  if (p.startsWith("/") || /^[a-z][a-z0-9+.-]*:/i.test(p)) return false;
  return !p.split("/").some((seg) => seg === ".." || seg === "." || seg === "");
}

/** -> {ok, catalog|null, errors:string[], empty:boolean}. Zero episodes is valid (empty:true). */
export function validateCatalog(raw: unknown): CatalogResult {
  const errors: string[] = [];
  const fail = () => ({ ok: false, catalog: null, errors, empty: false });
  if (!isObj(raw)) { errors.push("catalog: must be an object"); return fail(); }
  if (raw.schema !== 1) errors.push("schema: must be 1");
  const s = raw.series;
  const series: Record<string, any> = {};
  if (!isObj(s)) errors.push("series: missing");
  else {
    if (!str(s.title)) errors.push("series.title: required non-empty string");
    if (!str(s.aiLabel)) errors.push("series.aiLabel: required non-empty string");
    if (!Number.isInteger(s.freeEpisodes) || s.freeEpisodes < 0) errors.push("series.freeEpisodes: integer >= 0 required");
    if (s.poster !== undefined && !isSafePath(s.poster)) errors.push("series.poster: must be a safe relative path");
    for (const k of ["id", "title", "tagline", "genre", "aiLabel", "freeEpisodes", "poster"]) if (s[k] !== undefined) series[k] = s[k];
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
      for (const k of ["video", "poster", "captions", "durationSec", "placeholder", "publishedAt"]) if (e[k] !== undefined) out[k] = e[k];
    }
    eps.push(out);
  });
  if (errors.length) return fail();
  return { ok: true, catalog: { schema: 1, series, episodes: eps } as Catalog, errors, empty: eps.length === 0 };
}
