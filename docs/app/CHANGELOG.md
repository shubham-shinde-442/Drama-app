# Changelog (app, 2026-11-14)
- Spec, architecture, 7 ADRs, costs, design set (UX, visual+tokens, copy), accessibility design review.
- Web app rebuilt as ES modules: core logic (9 modules, node:test), player, paywall demo (7-day pass, per-episode coins), captions overlay from WebVTT with CC preference, hash routes, Terms/Privacy placeholders, PWA shell cache, strict CSP.
- Review fix round: S-1..S-9 and X-3..X-9 fixed (see FIX_NOTES.md). Tests 123/123.
- Media: caption-free ep1-3 + .vtt copied from the pipeline; label repositioned by the pipeline (re-copied).
- Dev server with Range support: docs/app/tools/serve.mjs; .claude/launch.json updated.
- QA gate (functional, accessibility, content/legal) and critic gate (product, adversarial; UX critic not run).
- Native iOS scaffold (Expo SDK 58, TypeScript) in native/: core ported, 119 jest tests, UI NOT yet run on a simulator.
