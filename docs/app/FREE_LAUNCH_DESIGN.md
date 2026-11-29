# Free-launch design (architect output, 2026-11-29; condensed by lead)
Status: DESIGN for implementation. Written from grep-level reading; line numbers and file lists must be re-grepped by each engineer. Nothing here was run. Owner requirement: the app launches FREE; charging comes later without a rewrite. No payment provider, backend or hosting is chosen; the paywall stays demo-only.

## 1. Monetization flag
- Source of truth: `series.monetization: "off" | "demo" | "live"` in both catalogs (`app/data/catalog.json`, `native/src/data/catalog.json`). Absent means `"demo"`. Ship `"off"`. `"live"` is accepted by the validator but behaves as `"demo"` until a PaymentProvider exists (a test pins this).
- Seam: all UI goes through `episodeAccess(ep, freeEpisodes, ent, now)` and `isOpen`. Keep entitlement math untouched. Add on top:
  - `moneyOn(mode)` = mode is "demo" or "live".
  - Optional 5th arg `mode = "demo"` on `isOpen` and `episodeAccess`.
  - mode "off": `isOpen` = `isPlayable(ep)`; `episodeAccess` returns `"soon"` or the NEW tag `"open"`, never `"free" | "locked" | "unlocked"`.
  - Helper `accessFor(catalog, ep, ent, now)` so call sites are one-liners.
  - The new `"open"` tag makes native `Record<Tag, ...>` maps fail `tsc` until handled; that is deliberate (finds every call site).
- Catalog validation: accept the enum, default "demo", reject other values; `freeEpisodes` stays required; whitelist the new key.
- Persisted entitlements are NOT touched or cleared in "off" mode; flipping back to "demo" restores them (tested).
- UI when off: no paywall route/dialog, no lock/free/unlocked tags, no coin/pass copy, `#/unlock/n` plays n, end-of-episode goes straight to next. Native: `openEpisode` never dispatches paywall; nav reducer ignores paywall/unlock; `RowAction` never "paywall"; Library hides "Unlocked". `Paywall.tsx` stays in repo, unrendered.

## 2. Principles (proportionate)
MUST-NOW: config over code; core stays pure (no storage/DOM/RN imports in `core/`, injected `now`); entitlement policy = `accessFor` signature (doc only, no service class); catalog `schema: 2` with v1 still accepted via `migrateCatalog`; shared fixtures `shared/contract/*.json` read by BOTH test suites to stop web/native drift; invalid catalog = visible error screen, not a crash; a11y as acceptance criteria.
LATER: PaymentProvider port (sketch in an ADR only), VideoSource/HLS (reserve optional `episodes[].sources[]` in schema v2, unused), analytics port (owner decides any sink), state schema migration, offline video.

## 3. Work packages (disjoint ownership)
- WP1 shared contract + flag core (first). Owns: `app/core/{entitlements,catalog}.js`, `native/src/core/{entitlements,catalog,types}.ts`, both `catalog.json`, `shared/contract/*.json`, the 4 matching test files. Includes schema v2 fields (`genres[]`, `shelves[]`, optional `sources[]`). Must keep `tsc` compiling (minimal shim for the "open" tag) so other packages can start.
- WP2 free-launch web (after WP1). Owns: `app/app.js`, `app/index.html`, `app/player.js`, `app/style.css`, `app/core/router.js`, `app/tests/route.test.mjs`. Includes fixing the 20px play-mark/caption overlap at 320x256.
- WP3 free-launch native (after WP1, parallel with WP2). Owns: `native/src/core/{nav,episodes}.ts`, `native/src/screens/{Root,Paywall,EpisodesSheet,Player}.tsx`, `tabs/Library.tsx`, `tabs/logic.ts`, matching tests. Swipe gestures in `Player.tsx` come after (button alternative required).
- WP4 native content UI (after WP1+WP3). Owns: `Home.tsx`, new `SeriesDetail.tsx`, search/genre-chip components, other `tabs/*`, `data/copy.json`, `copy.ts`. Chips/shelves only pay off with more than one series: owner question Q4.
- WP5 a11y + perf (after WP3/WP4). Reduce Motion, Reduce Transparency (solid surfaces, contrast test), Dynamic Type, labels/roles on every pressable. VoiceOver pass is manual (owner/device): mark unverified.
- WP6 PWA icons (independent): `app/manifest.webmanifest`, `app/icons/*.png`, `app/sw.js`. QA: parity runner + mode-matrix tests, manual matrix both modes x web/iOS in `docs/app/qa/`.
Order: WP1 -> (WP2 || WP3) -> WP4 -> WP5 -> QA.
Verify: `node --test app/tests/*.test.mjs && cd native && npx tsc --noEmit && npx jest` (baseline 123 and 273 passing).

## 4. Open owner questions (not decided)
1. Re-enabling payments (provider, seller country, hosting, store IAP) is the owner's call; `"live"` stays inert.
2. SPEC/ROADMAP/ADR-005 describe free-then-paywall; write ADR-008 "Free launch via monetization flag"?
3. Grandfathering of free users when charging starts.
4. WP4 now or after more series exist (only 1 series, 3 playable episodes).
5. Free means more bandwidth: zero-cost video hosting terms are unverified.
6. Analytics sink (privacy/consent) deferred.
7. Audio description/transcript and captions default (D-1) still pending.
8. Store listing/age rating depend on monetization state; legal points unverified.
9. Risks: hand-port drift web vs native (mitigated by shared fixtures); `tsc` break window while "open" lands; ownership of `app/style.css` and `Player.tsx`; locked mp4s are public static URLs, so a paywall is NOT enforceable until a backend exists: do not market a paid tier before then.
