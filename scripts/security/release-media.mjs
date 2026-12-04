// Which media files a catalog may ship (RT-02). Shared by build-web.mjs and check-bundle.mjs.
// Source of truth is the app's own validateCatalog: a "coming soon" row (no video) keeps no media fields,
// so its captions/poster are NOT referenced and must not be deployed (spoilers, Phase A control 2 / X-14).
import { validateCatalog, isSafePath } from "../../app/core/catalog.js";

/** -> {ok, errors, referenced:Set<string>, catalog|null}. referenced holds same-origin paths only. */
export function releasedMedia(raw) {
  const v = validateCatalog(raw);
  const referenced = new Set();
  if (!v.ok) return { ok: false, errors: v.errors, referenced, catalog: null };
  const add = (p) => { if (typeof p === "string" && isSafePath(p)) referenced.add(p); };
  for (const series of v.catalog.series) { // schema 3: every series (v1/v2 inputs are migrated to series[0])
    add(series.poster); add(series.heroArt);
    for (const ep of series.episodes) {
      if (ep.video === undefined) continue; // not released
      add(ep.video); add(ep.poster);
      if (ep.captions !== "burned") add(ep.captions);
      for (const s of ep.sources || []) add(s.src);
    }
  }
  return { ok: true, errors: [], referenced, catalog: v.catalog };
}
