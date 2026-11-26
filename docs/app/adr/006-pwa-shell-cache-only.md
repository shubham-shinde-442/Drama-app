# ADR-006: PWA with app-shell caching only; videos are not precached
Status: Proposed (2026-11-14)
## Context
Offline-friendly basics are in Stage 1 scope. Episodes are 4 to 8.5 MB placeholders (`ls app/media`), real ones may be larger, and mobile Cache API quotas and range-request handling for video in service workers are error-prone (unverified in detail).
## Decision
Manifest + a small hand-written service worker that precaches HTML, CSS, JS modules, catalog, icons, and posters (cache-first with versioned cache name), network-first for `catalog.json`, and does not intercept video requests. Offline shows the shell and the AC-58 message for uncached video.
## Consequences
+ Installable, fast repeat loads, small storage use.
- No offline viewing of episodes in Stage 1. Revisit in Stage 4 (range requests, quota).
- Service worker update bugs are a classic risk; cache name is versioned and tested manually.
