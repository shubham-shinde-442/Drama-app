# Changelog (app)
## 2026-11-29 - free launch (uncommitted)
- `series.monetization` flag ("off" shipped), `accessFor`, catalog schema v2 (`genres`, `shelves`, optional `sources[]`), shared contract fixtures in shared/contract/ read by both test suites.
- Web: free-mode UI, `core/flow.js`, 320x256 caption/play-mark overlap fix, PNG PWA icons + apple-touch-icon, service-worker cache v4 (flow.js was missing from precache: fixed + import-walk test).
- Native: mode-aware nav/episodes/Home/Library/Profile/Legal, free-mode copy (`tm()`), accessibility audit tests (reduce motion, contrast, labels, Dynamic Type), 6 needless blur surfaces removed.
- Independent review fixes: web copy tests, neutral descriptions, stricter `sources[]` https validation, catalog parity test, no flash of demo markup.
- Low leftovers fixed: reset-button flash, RingGlow static until Reduce Motion known, a11y labels moved to copy.
- Native WP4: SeriesDetail, search/genre chips and shelves logic (hidden while there is one series).
- Tests: web 123 -> 150, native 273 -> 342.

# Changelog (2026-11-14)
- Spec, architecture, 7 ADRs, costs, design set (UX, visual+tokens, copy), accessibility design review.
- Web app rebuilt as ES modules: core logic (9 modules, node:test), player, paywall demo (7-day pass, per-episode coins), captions overlay from WebVTT with CC preference, hash routes, Terms/Privacy placeholders, PWA shell cache, strict CSP.
- Review fix round: S-1..S-9 and X-3..X-9 fixed (see FIX_NOTES.md). Tests 123/123.
- Media: caption-free ep1-3 + .vtt copied from the pipeline; label repositioned by the pipeline (re-copied).
- Dev server with Range support: docs/app/tools/serve.mjs; .claude/launch.json updated.
- QA gate (functional, accessibility, content/legal) and critic gate (product, adversarial; UX critic not run).
- Native iOS scaffold (Expo SDK 58, TypeScript) in native/: core ported, 119 jest tests, UI NOT yet run on a simulator.
