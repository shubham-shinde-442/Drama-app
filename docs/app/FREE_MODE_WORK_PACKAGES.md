# Free-mode work packages (Phase 2 build plan)

Source of decisions: `docs/app/adr/010-free-mode-ui.md` (ADR-010). Screen contract: `docs/app/design/FREE_MODE_SPEC.md` (spec). Owner decisions: `docs/app/FREE_MODE_BUILD.md`.
System design team, 2026-12-05. Branch `free-launch-mode`. Never push; the manager commits per finished, tested WP.

## How to read and run
- Each WP: id, team, size (S < 20 min, M ~ 30–45 min, L = must be watched, may need a second agent run), depends on, spec sections, goal + definition of done (DoD), **Files** (the ONLY paths it may create/edit/delete), tests to add, verify, traps.
- A WP that needs a file outside its list stops and reports to the manager (Needs-manager), never edits it. A missing copy key is a Needs-manager item (the manager adds it to `app/data/copy.json` + mirror between waves), never a literal string in UI code.
- Verify commands (every WP runs all three that apply before reporting):
  - web: `cd app && node --test tests/*.mjs`
  - native: `cd native && npx tsc --noEmit && npx jest`
  - gate (manager, after each wave): `bash scripts/security/run-all.sh`
- Baseline before Wave 1: web 285 tests with 1 known failure (`security.test.mjs:28`, fonts not in the allow-list, gap report web section 6; fixed by da33ac3 per FREE_MODE_BUILD.md — the manager re-runs the baseline first). Native 425 pass.
- Shared rules for all UI WPs: strings only via `t()/tm()` with keys from `app/data/copy.json`; no bracket text (`[A-Z…]`) ever rendered; AI chip on every poster-led surface; 44 pt targets; Reduce Motion rules of spec section 2; no money or account UI (ADR-010 decision 7).

## Wave overview

| Wave | Runs | WPs (parallel inside a row) |
|---|---|---|
| 1a | first; W1-01 is the PILOT | W1-01 COPY (pilot) ∥ W1-02 STATE |
| 1b | after W1-02 | W1-03 ACTIONS ∥ W1-04 SEL-HOME ∥ W1-05 SEL-LIB ∥ W1-06 SEL-DETAIL ∥ W1-07 REPORT ∥ W1-08 ROUTER ∥ W1-09 NAVSTACK |
| 1c | after W1-03 | W1-10 SWITCH-WEB ∥ W1-11 SWITCH-NATIVE |
| 2a | after Wave 1 | W2-01 WEB-KIT ∥ W2-02 NAT-BRAND |
| 2b | after 2a | W2-03 WEB-SHELL ∥ W2-04 WEB-REMIND ∥ W2-05 NAT-KIT ∥ W2-06 NAT-SHELL ∥ W2-07 NAT-REMIND |
| 2c | after 2b | web: W2-10 … W2-21 ∥ native: W2-30 … W2-42 (all parallel) |
| 3 | after 2c + reviews | W3-01 CLEAN-WEB ∥ W3-02 CLEAN-NATIVE ∥ W3-03 CLEAN-COPY |

## Summary table

| id | name | team | size | depends on |
|---|---|---|---|---|
| W1-01 | COPY (PILOT) | Shared-core | M | — |
| W1-02 | STATE (device v2 shape, load, migrate) | Shared-core | M | — |
| W1-03 | ACTIONS (device v2 mutators) | Shared-core | M | W1-02 |
| W1-04 | SEL-HOME | Shared-core | M | W1-02 |
| W1-05 | SEL-LIB (search + library + Me values) | Shared-core | M | W1-02 |
| W1-06 | SEL-DETAIL (detail, tiles, sheet, end card, up next, feed) | Shared-core | M | W1-02 |
| W1-07 | REPORT (5 reasons, details, no-episode report) | Shared-core | S | W1-01 |
| W1-08 | ROUTER (web routes, pure) | Web-frontend | S | — (runs in 1b) |
| W1-09 | NAVSTACK (native pure reducer v2, new file) | Native-frontend | M | — (runs in 1b) |
| W1-10 | SWITCH-WEB (store on v2, call sites) | Web-frontend | M | W1-02, W1-03 |
| W1-11 | SWITCH-NATIVE (store + persist on v2, call sites) | Native-frontend | M | W1-02, W1-03 |
| W2-01 | WEB-KIT (tokens, fonts, components, dom stub) | Web-frontend | M | Wave 1 |
| W2-02 | NAT-BRAND (deps, fonts, type scale, L3 logo) | Native-frontend | M | Wave 1 |
| W2-03 | WEB-SHELL (app.js shell, index.html, tab bar/header, CSP, SW, stubs) | Web-frontend | L | W2-01, W1-08, W1-10 |
| W2-04 | WEB-REMIND (ics + reminder toggle + due toasts) | Web-frontend | S | W2-01 |
| W2-05 | NAT-KIT (flat Drama-pop components) | Native-frontend | M | W2-02 |
| W2-06 | NAT-SHELL (Root registry, 4 tabs, AppContext v2, stubs) | Native-frontend | L | W2-02, W1-09, W1-11 |
| W2-07 | NAT-REMIND (expo-notifications service) | Native-frontend | S | W2-02, W1-03 |
| W2-10 | W-HOME (Popular, hero, shelves, skeleton, tip) | Web-frontend | M | W2-03 |
| W2-11 | W-NEW (New sub-tab) | Web-frontend | S | W2-03, W2-04 |
| W2-12 | W-CATS (Ranking, Categories, B-genre) | Web-frontend | M | W2-03 |
| W2-13 | W-SEARCH | Web-frontend | M | W2-03 |
| W2-14 | W-FORYOU | Web-frontend | M | W2-03 |
| W2-15 | W-DETAIL (Series detail) | Web-frontend | M | W2-03, W2-04 |
| W2-16 | W-PLAYER (chrome, 5 playing states, rail, keyboard, desktop aside) | Web-frontend | L | W2-03 |
| W2-17 | W-PLAYER-END (up next + caught-up) | Web-frontend | S | W2-03, W2-04 |
| W2-18 | W-SHEET-EP (Episodes sheet + Playback sheet) | Web-frontend | M | W2-03 |
| W2-19 | W-SHEET-RS (Report + Share sheets) | Web-frontend | S | W2-03, W1-07 |
| W2-20 | W-MYLIST (3 segments + desktop side sheet) | Web-frontend | M | W2-03 |
| W2-21 | W-ME (Me, D-settings, D-about, D-terms, D-privacy, D-reset, first run, load error) | Web-frontend | M | W2-03, W2-04 |
| W2-30 | N-HOME (Popular) | Native-frontend | M | W2-05, W2-06 |
| W2-31 | N-NEW | Native-frontend | S | W2-05, W2-06, W2-07 |
| W2-32 | N-CATS (Ranking, Categories, Genre) | Native-frontend | M | W2-05, W2-06 |
| W2-33 | N-SEARCH | Native-frontend | M | W2-05, W2-06 |
| W2-34 | N-FORYOU | Native-frontend | M | W2-05, W2-06 |
| W2-35 | N-DETAIL | Native-frontend | M | W2-05, W2-06, W2-07 |
| W2-36 | N-PLAYER | Native-frontend | L | W2-05, W2-06 |
| W2-37 | N-PLAYER-END | Native-frontend | S | W2-05, W2-06, W2-07 |
| W2-38 | N-SHEET-EP (Episodes + Playback) | Native-frontend | M | W2-05, W2-06 |
| W2-39 | N-SHEET-RS (Report + Share, clipboard) | Native-frontend | S | W2-05, W2-06, W1-07 |
| W2-40 | N-MYLIST | Native-frontend | M | W2-05, W2-06 |
| W2-41 | N-ME (Me, Settings incl. Reminders, About, Legal, Reset, First run, Load error) | Native-frontend | M | W2-05, W2-06, W2-07 |
| W2-42 | N-MOTION (stack transitions + edge-swipe back) | Native-frontend | S | W2-06 |
| W3-01 | CLEAN-WEB | Web-frontend | S | Wave 2 |
| W3-02 | CLEAN-NATIVE | Native-frontend | M | Wave 2 |
| W3-03 | CLEAN-COPY | Shared-core | S | W3-01, W3-02 |

**PILOT: W1-01 COPY.** Why: it touches both platforms, a new shared contract file and both test suites, so it proves the whole loop (brief -> edit -> both suites -> gate -> manager commit) on a low-risk change; every UI WP depends on its board-string contract; it is M and has no code-behaviour risk.

---

## Wave 1 — Shared core

### W1-01 COPY (PILOT) — Shared-core — M — depends: none
Spec: 5.1, 5.2, 3.3; ADR-010 decision 4.
Goal: one copy source for both apps that matches the boards.
DoD:
- `app/data/copy.json` = union of today's web + native keys (124 + 78 native-only) + every spec 5.1 key (exact text, curly ’) + the 5.2 value changes that do not break a pinned behaviour (see traps). `app_name` = "DramaClips". Money-on keys and `_free`/`_free_noacct` keys kept.
- The 15 keys whose web and native values differ today (`library_title, privacy_body_free, privacy_body, toast_storage_blocked, paywall_demo_line, terms_body_free, home_reset_confirm_free, error_video_body, privacy_owner_todo, privacy_owner_todo_free, terms_owner_todo_free, legal_back, terms_body, terms_owner_todo, home_reset_confirm`) get ONE value each; where both texts must survive, the native one moves to `<key>_native` and the WP lists those keys for W1-11 (do not edit native call sites here). Report-reason keys are NOT changed here (W1-07).
- Q14 web variants added: `privacy_b4_web`, `privacy_b6_web` ("Once hosted, the server sees your IP address, like any website.").
- `node scripts/sync-copy.mjs` writes `native/src/data/copy.json` byte-identical (plain `fs.copyFileSync`; refuses to run if the source is not valid JSON of string values).
- `shared/contract/copy.board.cases.json`: `{"_doc", "cases":[{key,text,board}]}` with every spec 5.1 row (split rows like `home_tab_popular / _new …` into one case per key) and the 5.2 "New (board)" values that are copy (not "(removed)").
Files: `app/data/copy.json`, `native/src/data/copy.json`, `scripts/sync-copy.mjs`, `shared/contract/copy.board.cases.json`, `app/tests/copyParity.test.mjs`, `native/src/__tests__/copyParity.test.ts`, `app/tests/copy.test.mjs`, `app/tests/copy.robust.test.mjs`, `native/src/__tests__/freeLaunchUx.test.ts`, `native/src/__tests__/accountsFlag.test.ts`, `native/src/__tests__/media.test.ts`, `native/src/__tests__/homeView.test.ts`
Tests to add: copyParity (both suites: files byte-equal; every board case equals; no value contains `[` followed by a capital letter except money-on/legal-placeholder keys listed in the test; every `_free` variant has a base key — existing rule).
Verify: web + native + `node scripts/sync-copy.mjs && git diff --stat native/src/data/copy.json` (no diff after a second run).
Traps:
- `stateRobust.test.ts:113-118` pins `privacy_body*` containing "Also clear my likes and My List" and web==native for `home_reset_also_clear`, `home_reset_done_all`: keep those values (that test belongs to W1-11 later).
- `freeLaunchUx.test.ts:31` pins equality of `ai_footer, age_note, end_title, end_body, error_catalog_title, error_catalog_body …` between files: becomes trivially true; keep the assertion. Do NOT change `end_title`/`error_catalog_*` values used by current screens; the new board strings go in NEW keys (`end_caught_up`, `loaderror_title`, `loaderror_line`) so today's screens keep working until Wave 2.
- `copy.test.mjs:7` MONEY regex runs over `_free` variants and tm()-served keys: new keys must not contain money words (spec strings are clean; "Watching is free. There is nothing to buy in this version." contains "buy" — check whether it is tm()-served; it is not, it is `terms_b1`, but the copyParity board test must not run the MONEY regex over it).
- `copy.robust.test.mjs` reads `app.js` FALLBACK_COPY (`app_name: "ROOM 12"`, verified: app/app.js:17): the fallback stays until W2-03; relax only the equality for `app_name` if the test asserts fallback == copy (check).
- 78 native-only keys now ship to web: harmless, but the web `copy.test.mjs` "_free variant has a base key" rule must still pass for native-only `_free` keys (e.g. `library_empty_body_free`).

### W1-02 STATE (device v2 shape, load, migrate) — Shared-core — M — depends: none (parallel with W1-01)
Spec: 3.2; ADR-010 decision 1.1–1.3, 1.5.
Goal: new pure module with the v2 shape, sanitizer, migration and storage, both platforms, contract-pinned. The live store does not switch yet (W1-10/11).
DoD: `app/core/device.js` and `native/src/core/device.ts` export `DEVICE_KEY="r12:v2"`, `STATE_KEY_V1="r12:v1"`, `LEGACY_SERIES_ID="room-12"`, limits (`MAX_SERIES 200, MAX_HISTORY 200, MAX_REMINDERS 200, MAX_RECENT 10, MAX_QUERY 100, MAX_TIPS 20`), `defaultDevice()`, `sanitizeDevice(raw, now)`, `migrateV1(v1, now)` (uses the existing v1 `sanitizeState` from `state.js/ts`), `loadDevice(getStorage, now) -> {state, persistent, migrated, newer}`, `saveDevice`, `seriesView(s, id)`, `withSeriesView(s, id, view)`. Native exports the `DeviceState` types from `device.ts` (types.ts is untouched until W1-11). Forward guard: stored `v > 2` -> defaults, `persistent:false`, `newer:true`, never written.
Files: `app/core/device.js`, `native/src/core/device.ts`, `shared/contract/device.cases.json`, `app/tests/device.test.mjs`, `native/src/__tests__/device.test.ts`
Tests to add: contract cases (≥ 40): defaults; each key corrupt in isolation; caps; bad ids; dedupe rules; v1 -> v2 mapping (progress, last, likes order, myList, unlocked, weeklyUntil clamp, settings, firstRunDone true); v0 -> v1 -> v2 (web only, outside the contract); v3 stored -> newer guard; oversize string; `seriesView`/`withSeriesView` round trip; `LEGACY_SERIES_ID === catalog.series[0].id` for both shipped catalogs.
Verify: web + native.
Traps: do not edit `state.js/ts` (still the live store's module); import its v1 `sanitizeState`. Keep the RT-14 scan caps (`for…in` with counters) for every map. Native `persist.ts` key list is NOT changed here (W1-11).

### W1-03 ACTIONS — Shared-core — M — depends: W1-02
Spec: 2.5, 2.9 (recent), 2.16, 2.17, 2.19, 2.23, A-firstrun, B-homefirst tip; ADR-010 decision 1.4.
Goal: every state change the screens need, pure, both platforms.
DoD: `deviceActions.{js,ts}` exports the action list in ADR-010 1.4 with the exact semantics there (history upsert-to-front, Undo restores in place, reminders unique, recent searches case-insensitive unique newest first max 10, `setSetting` per-key validation, `resetDevice` keeps `firstRunDone`, `weeklyUntil`, `unlocked`).
Files: `app/core/deviceActions.js`, `native/src/core/deviceActions.ts`, `shared/contract/device.actions.cases.json`, `app/tests/deviceActions.test.mjs`, `native/src/__tests__/deviceActions.test.ts`
Tests to add: contract cases per action incl. invalid input returns the same object (identity), Undo round trips, reset with and without `alsoLikesAndList`, MIN_SAVE_SEC rule reused from progress.
Verify: web + native.
Traps: reuse `MIN_SAVE_SEC`/`recordProgress`/`clearProgress` from `progress.{js,ts}` by import (do not edit progress files). Every action must keep `sanitizeDevice(action(s)) deepEquals action(s)` (add this as a property check over all cases).

### W1-04 SEL-HOME — Shared-core — M — depends: W1-02
Spec: 2.4–2.8, 3.1, 3.4, Q4, Q10, Q11, Q18; ADR-010 decision 2.
Goal: Home selectors on v2 state, episode-level hero/new/coming soon, tabs, categories, genre list.
DoD: `home.{js,ts}` add `heroSlides, ownerShelves, newReleases, comingSoon, homeTabs, rankingRows, categoriesView, genreList` per ADR-010 decision 2; `seriesStateOf` reads `seriesView(state, id)`; `homeSections` returns `{app, tabs, hero, continueWatching, shelves(owner), newReleases, comingSoon, ranking, categories}`; `heroItems` kept as a deprecated alias. `continueWatching` orders by latest history `at`.
Files: `app/core/home.js`, `native/src/core/home.ts`, `shared/contract/home.cases.json`, `app/tests/home.test.mjs`, `native/src/__tests__/home.test.ts`, `app/tests/catalogParity.test.mjs`
Tests to add: v2 states in all cases; one-series hero = 3 slides on the shipped catalog; undated coming-soon rows; ranking tab hidden when `ranking: []`; categories sort newest/A–Z; genre list; New tag 30-day window boundaries (29d23h, 30d, future date).
Verify: web + native.
Traps: `catalogParity.test.mjs:34` asserts "one real series, one hero item" — becomes 3 slides (update the assertion, it is in this WP's files). Keep `cardOf` exported (W1-05 imports it). `home.js` imports `homeTargetFor` from `flow.js` and `home.ts` imports `targetFor` from `episodes.ts`: feed both a `seriesView`.

### W1-05 SEL-LIB — Shared-core — M — depends: W1-02 (imports `cardOf` from home, read-only)
Spec: 2.9, 2.17, 2.18, 2.19 (Reminders section, Q9), Q2 due toast.
Goal: search (series + episodes) and My List / History / reminders / Me values.
DoD: `search.{js,ts}`: `searchAll`, `normQuery` (ADR-010 decision 2). `library.{js,ts}`: `followingRows`, `likedRows`, `historyGroups(catalog, s, now, tzOffsetMin)`, `reminderRows`, `dueReminders`, `meValues(catalog, s) -> {captions:"on"|"off", speed, language|null (null = hide row), remindersCount}`.
Files: `app/core/search.js`, `native/src/core/search.ts`, `app/core/library.js`, `native/src/core/library.ts`, `shared/contract/search.cases.json`, `shared/contract/library.cases.json`, `app/tests/search.test.mjs`, `native/src/__tests__/search.test.ts`, `app/tests/librarySelectors.test.mjs`, `native/src/__tests__/librarySelectors.test.ts`
Tests to add: "key" -> Episode 3 "The Key" on the shipped catalog; "romance" -> total 0; unreleased episode titles never match; match range on mixed case; history today/yesterday/date across a tz offset and midnight; percent null without duration; due reminders only when released.
Verify: web + native.
Traps: existing `app/tests/library.test.mjs` is a DIFFERENT (UI source) test — do not touch it; use the `librarySelectors` names. Do not edit `home.{js,ts}` (W1-04 owns them).

### W1-06 SEL-DETAIL — Shared-core — M — depends: W1-02
Spec: 2.10 feed, 2.11, 2.12 (up-next, caught-up), 2.13; ADR-010 decision 2.
DoD: `detail.{js,ts}`: `seriesDetail` (meta parts, synopsis|null, cta, released/total, `comingSoonOnly`, `nextArrives {n, releaseDate|null}|null`), `episodeTiles` (status watched|inprogress|available|soon|playing), `episodeSheet` (ranges of 25 only when total > 25, selected = range holding currentN), `endCard` (next|null, `allWatched`), `upNextPlan(next, {autoplayNext, reduceMotion, screenReader}) -> "countdown"|"manual"|"none"` with 5 s, `feedItems` (one series: released eps + end item; many: next episode per series).
Files: `app/core/detail.js`, `native/src/core/detail.ts`, `shared/contract/detail.cases.json`, `app/tests/detail.test.mjs`, `native/src/__tests__/detail.test.ts`
Tests to add: tiles for the 4 statuses + playing; 60-episode fixture -> 3 ranges, current 30 -> "26–50"; coming-soon-only series; up-next matrix (8 combos); feed loop item.
Verify: web + native.
Traps: native `core/seriesDetail.ts` and `playerUi.ts` (`UP_NEXT_MS = 3000`) stay untouched (retired/changed by W2-36 and W3-02); the spec value is 5 s.

### W1-07 REPORT — Shared-core — S — depends: W1-01
Spec: 2.14, Q12.
DoD: reason ids `offensive, realperson, technical, copyright, other` (Q12 default keeps Copyright), labels from copy (`report_reason_*`, board text, `report_reason_technical` new, `report_reason_copyright` kept); `buildReportMailto({seriesId, n?, reason, details?})`: no episode -> "Report a problem" subject; details only when typed; length caps kept.
Files: `app/core/report.js`, `native/src/core/report.ts`, `shared/contract/report.cases.json`, `app/tests/report.test.mjs`, `native/src/__tests__/report.test.ts`, `app/data/copy.json`, `native/src/data/copy.json`
Tests to add: 5 reasons order; no-episode mailto; details encoding; labels == copy on both files.
Verify: web + native (run `node scripts/sync-copy.mjs` after editing copy).
Traps: `report.test.mjs:45-56` reads `index.html`, `app.js`, `sw.js` for the current report sheet wiring: keep those assertions passing (the current sheet iterates `REPORT_REASONS`; adding one reason must not break it). The release gate stays red on `report@example.invalid` (Q5) by design.

### W1-08 ROUTER — Web-frontend — S — depends: none (runs in 1b)
Spec: 1.1–1.3; ADR-010 decision 3.1.
DoD: `parseHash/buildHash` know every route in ADR-010 3.1; legacy `#/watch/N` parses to `{name:"watch", seriesId:null, n, legacy:true}`; new `resolveRoute2(route, catalog, ent, now, {hasRanking})` maps legacy watch to the first series and `#/ranking` without ranking to home; `historyMode(from, to) -> "push"|"replace"` encodes the push/replace table; existing `resolveRoute`/`backPlan` unchanged so today's app.js keeps working.
Files: `app/core/router.js`, `app/tests/route.test.mjs`
Tests to add: every route round trip; bad ids (`#/series/BAD!`, `#/watch/a/0`), encoded genres, trailing slashes, unknown -> invalid home; historyMode table.
Verify: web.
Traps: `seriesId` must match `/^[a-z0-9][a-z0-9_-]{0,39}$/` (same as sync); genre segment max 60 chars after decoding; never throw on malformed `%` escapes (`decodeURIComponent` in try).

### W1-09 NAVSTACK — Native-frontend — M — depends: none (runs in 1b)
Spec: 1.1–1.3; ADR-010 decision 3.2.
DoD: NEW file `native/src/core/navStack.ts` with `NavState/Screen/Sheet/NavEvent`, `initialNav`, `navReduce2(state, event, ctx)`, `showTabBar(state)`; money-off never opens a paywall, accounts-off drops auth; re-tap active tab pops to root; back order sheet -> pushed screen -> home root -> unhandled; `open` on a soon episode -> announce `toast_soon`; `ended` with next playable -> replace top watch.
Files: `native/src/core/navStack.ts`, `native/src/__tests__/navStack.test.ts`
Tests to add: port the intent of every `nav.test.ts` case + tabs/stacks/sheets cases (≥ 30).
Verify: native.
Traps: do NOT edit `core/nav.ts`/`nav.test.ts`/`Root.tsx` (W2-06 swaps and deletes). Reuse `accessFor`, `nextActionFor` with a `seriesView`.

### W1-10 SWITCH-WEB — Web-frontend — M — depends: W1-02, W1-03
ADR-010 decision 1.2, 1.5, 1.6.
Goal: the live web store runs on v2; today's screens keep working on the first series through `seriesView`.
DoD: `createStore` loads/saves via `device.js`; store methods delegate to `deviceActions`; `app.js` and `player.js` read `seriesView(store.get(), sid)` (sid = current series id, `LEGACY_SERIES_ID` on today's single-series screens) and write through actions (`recordPlayed`, `markEnded`, likes, My List, reset via `resetDevice`); `window.__r12.state()` returns v2; SW SHELL lists `core/device.js`, `core/deviceActions.js`; old `state.js` stays (v1 sanitizer used by migration). Newer-version guard surfaces the existing storage notice.
Files: `app/core/store.js`, `app/app.js`, `app/player.js`, `app/sw.js`, `app/tests/store.test.mjs`, `app/tests/state.test.mjs`, `app/tests/state.robust.test.mjs`, `app/tests/library.test.mjs`
Tests to add: store persists under `r12:v2`; v1 in storage migrates once and `r12:v1` is removed; v3 stored -> nothing written.
Verify: web; manual: `cd app && python3 -m http.server` is NOT the dev server — use `node docs/app/tools/serve.mjs` (belief: check its usage line) and play an episode, reload, progress kept.
Traps: `library.test.mjs:26` reads native `state.ts` text to compare shapes: rewrite that assertion to compare `device.js` vs `device.ts` limits. `manifest.test.mjs:39-44` requires every imported `.js` to be in the SW SHELL. Keep `resetDemo` for money-on via actions.

### W1-11 SWITCH-NATIVE — Native-frontend — M — depends: W1-02, W1-03
DoD: `createStore` on v2; `persist.ts` KEYS `["r12:v2","r12:v1","r12_unlocked","r12_progress","r12_last"]`; `types.ts` `AppState` becomes `DeviceState` re-export (keep the `AppState` name as an alias for the one-series view type `SeriesView` where screens use it); existing screens read `seriesView(state, sid)` and call actions; `_native` copy keys from W1-01's list wired in their call sites.
Files: `native/src/core/store.ts`, `native/src/core/types.ts`, `native/src/services/persist.ts`, `native/src/state/AppContext.tsx`, `native/src/screens/Player.tsx`, `native/src/screens/Home.tsx`, `native/src/screens/SeriesDetail.tsx`, `native/src/screens/EpisodesSheet.tsx`, `native/src/screens/Browse.tsx`, `native/src/screens/Simple.tsx`, `native/src/screens/Root.tsx`, `native/src/screens/tabs/Library.tsx`, `native/src/screens/tabs/Profile.tsx`, `native/src/screens/tabs/Settings.tsx`, `native/src/screens/tabs/logic.ts`, `native/src/core/homeView.ts`, `native/src/core/seriesDetail.ts`, `native/src/core/episodes.ts`, `native/src/__tests__/store.test.ts`, `native/src/__tests__/state.test.ts`, `native/src/__tests__/stateRobust.test.ts`, `native/src/__tests__/persist.test.ts`, `native/src/__tests__/tabsLogic.test.ts`, `native/src/__tests__/episodesSheet.test.ts`, `native/src/__tests__/flowContract.test.ts`
Tests to add: persist preloads `r12:v2`; migration through the async adapter; write failure still flips `persistent`.
Verify: native.
Traps: `stateRobust.test.ts:119-126` greps `Profile.tsx` source for the exact `applyReset(...)` call: update the regex together with the call (both in this WP). `flowContract.test.ts:5-6` imports `resetProgressOnly` and `defaultState`: keep them working on the view. `homeView.test.ts` belongs to W1-01's list — do not edit; keep `homeView.ts` signatures (accept a view).

---

## Wave 2a — platform foundations

### W2-01 WEB-KIT — Web-frontend — M — depends: Wave 1
Spec: 2 shared rules, 2.24, H-components, H-a11y, 4; ADR-010 decision 5.
DoD: `tokens.css`: `@font-face` Outfit/DM Sans (ADR-010 5), type scale, radii, spacing, focus ring `#8fd0ff` 3 px/2 px offset, tag colours, breakpoints as custom media comments. `ui/kit.js` exports `h(tag, attrs, ...children)` (no innerHTML), `icon(name)` (inline SVG, `aria-hidden`), `posterCard(card, {tag, onOpen})`, `aiChip(size)`, `tagEl(kind)`, `toggleButton({label, pressed, onToggle, ariaLabel})`, `subTabs(items, current)`, `segmentTabs(items, current)` (tablist), `tileGrid(tiles, {onTile})`, `shelf({title, cards, seeAll})`, `listRow`, `switchRow`, `radioGroup`, `skeleton(kind)`, `formatTime`. `ui/kit.css` styles them. `dialog.js` gains sheet mode (handle, 44 pt Close, title focus on open, return focus, Esc, scrim tap, cross-fade under Reduce Motion, `side` variant for desktop My List). `tests/dom-stub.mjs`: minimal fake DOM (createElement, attributes, textContent, children, append/replace, addEventListener/dispatch, querySelector by id/attribute/role) for node tests.
Files: `app/tokens.css`, `app/ui/kit.js`, `app/ui/kit.css`, `app/dialog.js`, `app/tests/dom-stub.mjs`, `app/tests/kit.test.mjs`, `app/tests/dialog.test.mjs`
Tests to add: each component's role/name/pressed state through dom-stub; posterCard accessible name "Title, Hot"; tile names include status; dialog focus/return/Esc.
Verify: web.
Traps: `library.test.mjs:22-23` asserts `--player-btn: 44px` in tokens.css and a reduced-motion rule: keep both. CSS may not use `style=` attributes (CSP `style-src 'self'`): set styles via classes or `el.style.x` (CSSOM is allowed).

### W2-02 NAT-BRAND — Native-frontend — M — depends: Wave 1
Spec: 2 Fonts, 2.24, A-splash; ADR-010 decision 5.
DoD: `npx expo install expo-font expo-notifications expo-clipboard expo-sharing` (owner decision 9; record versions); `app.json` plugins for expo-font? (no: runtime `useFonts`) and `expo-notifications` (icon/colour defaults); `_layout.tsx` loads the 7 TTFs with `useFonts`, holds the splash until loaded or 3 s; `theme/glass.ts` type scale maps weights to family names; `theme/tokens.ts` adds `font` families, focus colour, tag colours; `Logo.tsx` draws the DramaClips L3 mark/lockup from `docs/app/brand/` with accessible name from `app.name`.
Files: `native/package.json`, `native/package-lock.json`, `native/app.json`, `native/src/app/_layout.tsx`, `native/src/theme/glass.ts`, `native/src/theme/tokens.ts`, `native/src/components/brand/Logo.tsx`, `native/src/components/brand/geometry.ts`, `native/src/__tests__/glass.test.ts`, `native/src/__tests__/fonts.test.ts`, `native/src/__tests__/a11yAudit.test.ts`
Tests to add: every type style has a fontFamily that is one of the 7 loaded names; font map keys equal files in `native/assets/fonts`; Logo label = "DramaClips" and no "ROOM 12" in Logo.tsx.
Verify: native; `cd native && npx expo-doctor` (belief: check it is available offline).
Traps: `a11yAudit.test.ts:169` reads Logo.tsx (update its expectation here). `npx expo install` changes the lockfile: no other WP may touch package files. Expo Go font loading works with `useFonts` (no prebuild needed).

## Wave 2b — shells and services

### W2-03 WEB-SHELL — Web-frontend — L — depends: W2-01, W1-08, W1-10
Spec: 1.1–1.3, 4, 2.24; ADR-010 decisions 3.1, 5, 7.
DoD:
- `index.html`: CSP adds `font-src 'self'` only; `<link>` for `ui/kit.css`, `ui/shell.css` and every screen stylesheet listed below; body = skip link, `<header id="hdr">`, `<nav id="tabbar">`, one empty `<section id="scr-X" hidden>` per screen (home, new, cats, genre, search, foryou, detail, mylist, me, settings, about, terms, privacy, loaderror), the existing `#player` block unchanged plus empty `<div id="playerOverlay">` and `<aside id="playerAside">` siblings, `<div id="sheets">`, `#paywall` (money-on) and `#status`. Old `#home/#endscreen/#catErr/#legal/#confirm/#report/#library` markup removed.
- `app.js`: boot (copy, catalog, store, clock), router wiring with `resolveRoute2` + `historyMode`, screen registry `{id -> import("./ui/X.js")}` with the module interface `render(root, ctx, route)` / optional `leave()`; `ctx = {t, tm, store, catalog, now, go, back, toast(msg, {action?}), openSheet(name, params), layout()}`; toast 5 s / 8 s with action (Needs owner #2); due-reminder toasts on start; first-run sheet trigger; legacy money/paywall wiring kept for money-on.
- `ui/shell.js` + `ui/shell.css`: phone/tablet tab bar (4 tabs, `aria-current`), desktop header (logo, Home/For You/My List, search link, Me button), Home sub-tabs nav with `homeTabs`, layout class on `<html>` by width.
- Creates stub modules (export `render(){}`) and empty stylesheets for every 2c web screen file so SW install and imports succeed; SW SHELL lists all of them + fonts; cache `r12-shell-v8`; `check-bundle.mjs` allows `ui/` (`/\.(js|css)$/`).
Files: `app/index.html`, `app/app.js`, `app/style.css`, `app/sw.js`, `app/ui/shell.js`, `app/ui/shell.css`, `scripts/security/check-bundle.mjs`, `app/tests/shell.test.mjs`, `app/tests/library.test.mjs`, `app/tests/copy.test.mjs`, `app/tests/copy.robust.test.mjs`, `app/tests/accounts.test.mjs`, `app/tests/security.test.mjs`, `app/tests/manifest.test.mjs`, `app/tests/report.test.mjs`, stubs created here (owned later): `app/ui/home.js`, `app/ui/home.css`, `app/ui/newtab.js`, `app/ui/newtab.css`, `app/ui/categories.js`, `app/ui/categories.css`, `app/ui/search.js`, `app/ui/search.css`, `app/ui/foryou.js`, `app/ui/foryou.css`, `app/ui/detail.js`, `app/ui/detail.css`, `app/ui/playerchrome.js`, `app/ui/player.css`, `app/ui/upnext.js`, `app/ui/upnext.css`, `app/ui/episodes.js`, `app/ui/playback.js`, `app/ui/sheets-ep.css`, `app/ui/report.js`, `app/ui/share.js`, `app/ui/sheets-rs.css`, `app/ui/mylist.js`, `app/ui/mylist.css`, `app/ui/me.js`, `app/ui/pages.js`, `app/ui/launch.js`, `app/ui/me.css`
Tests to add: shell.test (dom-stub): 4 tabs with names and `aria-current`; desktop header at ≥ 1024 class; sub-tabs hide Ranking without `catalog.ranking`; every route renders its section and hides the others; CSP string has `font-src 'self'` and nothing else new.
Verify: web + gate (`check-bundle`); manual smoke in a browser at 393, 834, 1440 px.
Traps: `copy.test.mjs` scans `app.js` for `tm("…")` (verified: copy.test.mjs:21-22): extend it to scan `ui/*.js`. `copy.robust.test.mjs` reads FALLBACK_COPY in app.js: set `app_name: "DramaClips"`. `manifest.test.mjs:39-44`: every imported module in SHELL. `report.test.mjs:45-56` pins today's report sheet in index.html/app.js: move those assertions to `ui/report.js` expectations as TODO-skips owned by W2-19 (mark with `test.skip` + reason, W2-19 re-enables). `ui/*.js` files `ui/reminders.js` (W2-04) and `app/core/ics.js` must also be in SHELL: add them here.

### W2-04 WEB-REMIND — Web-frontend — S — depends: W2-01
Spec: 2.5, 2.11, 2.12 caught-up, Q2, Q9; ADR-010 decision 6.
DoD: `core/ics.js` pure `buildIcs({seriesId, seriesTitle, n, episodeTitle, releaseDate, appName})` (RFC 5545 CRLF, escaped text, all-day for date-only, 75-octet folding); `ui/reminders.js` exports `reminderToggle({seriesId, n, at, ctx})` (spec labels/aria, `aria-pressed`, persists via actions, downloads `.ics` only with a date, toast) and `announceDue(ctx)`.
Files: `app/core/ics.js`, `app/ui/reminders.js`, `app/tests/ics.test.mjs`, `app/tests/reminders.test.mjs`
Tests to add: ics golden strings; toggle labels on/off; no download without a date (download function injected).
Verify: web; manual: Chrome + Safari + Firefox download under the CSP (ADR belief: check); report the result.
Traps: if the CSP blocks the Blob download, ship toast-only and report it (do not change the CSP; that is W2-03's file).

### W2-05 NAT-KIT — Native-frontend — M — depends: W2-02
DoD: `components/dc/`: `PosterCard, AiChip, Tag, ToggleButton, SubTabs, SegmentTabs, TileGrid, Shelf, ListRow, SwitchRow, RadioGroup, DcSheet (wraps GlassSheet: handle, Close 44 pt, title focus), Skeleton` (the toast with an action button lives in `components/ui.tsx`, owned by W2-06), `index.ts`, pure `logic.ts` (accessible names, tile labels, shelf columns by width: 3/4/2-at-AX3).
Files: `native/src/components/dc/PosterCard.tsx`, `native/src/components/dc/AiChip.tsx`, `native/src/components/dc/Tag.tsx`, `native/src/components/dc/ToggleButton.tsx`, `native/src/components/dc/SubTabs.tsx`, `native/src/components/dc/SegmentTabs.tsx`, `native/src/components/dc/TileGrid.tsx`, `native/src/components/dc/Shelf.tsx`, `native/src/components/dc/ListRow.tsx`, `native/src/components/dc/SwitchRow.tsx`, `native/src/components/dc/RadioGroup.tsx`, `native/src/components/dc/DcSheet.tsx`, `native/src/components/dc/Skeleton.tsx`, `native/src/components/dc/index.ts`, `native/src/components/dc/logic.ts`, `native/src/__tests__/dcKit.test.ts`
Tests to add: logic.ts names/labels/columns; a11yAudit already scans components (must pass).
Verify: native.
Traps: `a11yAudit.test.ts` scans every component: every `Text` needs `maxFontSizeMultiplier` (verified: a11yAudit.test.ts:99), no `Animated.timing` without Reduce Motion, no `allowFontScaling={false}`, scale transforms only with `reduceMotion`.

### W2-06 NAT-SHELL — Native-frontend — L — depends: W2-02, W1-09, W1-11
Spec: 1.1–1.3, 4 (tablet), A-skeleton/A-loaderror hooks; ADR-010 decision 3.2, 7.
DoD: `Root.tsx` holds `navStack` state, renders the top screen of the active tab via a registry `{screenName -> component}` with props `{params, dispatch}`, renders the sheet layer and the tab bar (`showTabBar`), Android back -> `back`; `AppContext.tsx` exposes the full v3 catalog as `catalog` (old single-series view as `seriesCatalogOf(id)`), `announce(msg, {actionLabel, onAction}?)` with toast state `{text, actionLabel?, onAction?}` (5 s / 8 s), `layout` class (phone/tablet), due-reminder toasts on start, first-run sheet trigger; `GlassTabBar` 4 tabs (Home, For You, My List, Me), pink filled active icon + bold + `accessibilityState.selected`; `screens/home/HomeTab.tsx` = header (logo, search field link) + `SubTabs` + sub-screen switch; `screens/StackView.tsx` stub (no animation; W2-42 owns it). `core/nav.ts` + `nav.test.ts` stay compiled but unused (deleted in W3-02: `accountsFlag.test.ts` and `home.test.ts` also import `core/nav`, verified by grep). Creates stubs (return null) for every 2c native screen file below.
Files: `native/src/screens/Root.tsx`, `native/src/state/AppContext.tsx`, `native/src/components/glass/GlassTabBar.tsx`, `native/src/components/ui.tsx`, `native/src/screens/home/HomeTab.tsx`, `native/src/screens/StackView.tsx`, `native/src/__tests__/shell.test.ts`, stubs created here (owned later): `native/src/screens/home/Popular.tsx`, `native/src/screens/home/NewTab.tsx`, `native/src/screens/home/Ranking.tsx`, `native/src/screens/home/Categories.tsx`, `native/src/screens/home/Genre.tsx`, `native/src/screens/Search.tsx`, `native/src/screens/ForYou.tsx`, `native/src/screens/player/UpNext.tsx`, `native/src/screens/player/EndCard.tsx`, `native/src/screens/PlaybackSheet.tsx`, `native/src/screens/ShareSheet.tsx`, `native/src/screens/tabs/MyList.tsx`, `native/src/screens/tabs/Me.tsx`, `native/src/screens/me/About.tsx`, `native/src/screens/me/ResetSheet.tsx`, `native/src/screens/me/FirstRunSheet.tsx`, `native/src/screens/me/LoadError.tsx`
Tests to add: shell.test (pure parts): registry covers every Screen/Sheet name; tab items/labels from copy; toast timing helper.
Verify: native; manual: Expo Go on a phone: 4 tabs switch, Android back pops.
Traps: `a11yAudit.test.ts:152` reads specific screen files by name for GlassSurface/GlassCard rules (check the list before deleting/renaming anything). Existing `SeriesDetail.tsx`, `Player.tsx`, `EpisodesSheet.tsx`, `ReportSheet.tsx`, `Simple.tsx`, `tabs/Settings.tsx` are re-registered with new props but NOT edited beyond a thin adapter in Root (their WPs own them). Old `Home.tsx`, `Browse.tsx`, `tabs/Library.tsx`, `tabs/Profile.tsx` become unregistered (deleted in W3-02; `stateRobust.test.ts` still reads Profile.tsx, so do not delete here).

### W2-07 NAT-REMIND — Native-frontend — S — depends: W2-02, W1-03
DoD: `services/reminders.ts` (expo-notifications: permission on first tap only, schedule with identifier `rem:<seriesId>:<n>`, cancel, `reconcile(state, catalog, now)`, Android channel); pure planner `core/remindPlan.ts` (`plan(state, catalog, now, scheduledIds) -> {schedule[], cancel[]}`); hook `useReminderToggle(seriesId, n)` returning `{on, toggle, label, a11yLabel}`.
Files: `native/src/services/reminders.ts`, `native/src/core/remindPlan.ts`, `native/src/state/useReminder.ts`, `native/src/__tests__/remindPlan.test.ts`
Tests to add: plan: past dates never scheduled, undated never scheduled, removed reminders cancelled, idempotent.
Verify: native; manual on a device: permission prompt only on first tap.
Traps: jest has no native module: keep `services/reminders.ts` free of logic (all logic in `remindPlan.ts`) and mock-free tests.

## Wave 2c — screens (all parallel; each WP owns only its listed files)

Common for 2c web WPs: implement `render(root, ctx, route)` in the stub created by W2-03, styles only in the WP's css file, tests with `tests/dom-stub.mjs`, assert every rendered string comes from copy and matches `copy.board.cases.json` where listed. Common for 2c native WPs: replace the stub created by W2-06, put decisions in pure helpers (in the WP's own files) and test them; a11yAudit must pass.

| id | Spec | Files | Tests to add | Traps |
|---|---|---|---|---|
| W2-10 W-HOME — M | 2.4, 3.4, A-skeleton, B-homefirst | `app/ui/home.js`, `app/ui/home.css`, `app/tests/ui.home.test.mjs` | 3 hero slides with alt + AI chip each; dots names; CTA 3 rules; Continue shelf only with progress; empty shelves absent; tip dismiss persists; skeleton "Loading" once; 0 series "No series yet." | hero auto-advance off with Reduce Motion (matchMedia) and while focus/hover inside |
| W2-11 W-NEW — S | 2.5 | `app/ui/newtab.js`, `app/ui/newtab.css`, `app/tests/ui.newtab.test.mjs` | rows = unreleased eps; "Date to be announced"; reminder toggle (from `ui/reminders.js`) persists | sections hide when empty |
| W2-12 W-CATS — M | 2.6, 2.7, 2.8, Q4 | `app/ui/categories.js`, `app/ui/categories.css`, `app/tests/ui.categories.test.mjs` | ranking rows only from `ranking[]`, no period control; chips filter in place + count; sort; genre rows; "New episode" tag absent today | route `#/ranking` without data resolves home (router, not here) |
| W2-13 W-SEARCH — M | 2.9 | `app/ui/search.js`, `app/ui/search.css`, `app/tests/ui.search.test.mjs` | 3 states; "key" result highlight bold+underline; count status debounced 500 ms; recent saved on submit/open only, max 10, Clear; Cancel returns focus | no global "/" shortcut (Q15) |
| W2-14 W-FORYOU — M | 2.10, Q7 | `app/ui/foryou.js`, `app/ui/foryou.css`, `app/tests/ui.foryou.test.mjs` | items from `feedItems`; muted autoplay; ArrowUp/Down + PageUp/Down; leaving pauses + releases (`src` removed); AI chip every item | one `<video>` at a time (memory); Share uses `navigator.share` then W2-19 sheet via `ctx.openSheet("share")` |
| W2-15 W-DETAIL — M | 2.11, B-detailsoon | `app/ui/detail.js`, `app/ui/detail.css`, `app/tests/ui.detail.test.mjs` | meta, CTA, My List toggle (constant label, `aria-pressed`), tiles names, "3 of 6 out", next-arrives card + reminder, synopsis hidden, Report opens sheet for the series | coming-soon tiles are buttons with `toast_soon` |
| W2-16 W-PLAYER — L | 2.12 (playing, chrome-hidden, paused, buffering, error), 4 desktop/tablet player | `app/player.js`, `app/index.html` (ONLY the `<section id="player">` block), `app/ui/playerchrome.js`, `app/ui/player.css`, `app/tests/ui.player.test.mjs` | title "EP 2 · Say Your Side" with spoken "Episode 2, Say Your Side"; speed button name; rail 6 items with `aria-pressed`; chrome never hides while focused/paused/screen reader; ±10 s; "Loading video" status; error focus to Try again; Space/arrows/C rules; speed + captionSize applied from settings; desktop aside with inline tiles (uses `episodeSheet`) | progress saving via `recordPlayed`/`markEnded` (W1-10 wiring) must keep 5 s cadence; never render "Unlock" |
| W2-17 W-PLAYER-END — S | 2.12 up-next + caught-up | `app/ui/upnext.js`, `app/ui/upnext.css`, `app/tests/ui.upnext.test.mjs` | `upNextPlan` matrix drives countdown 5 s / manual / none; announced once; Cancel -> paused; caught-up content + reminder + "Watch again from Episode 1"; all-watched variant | mounts into `#playerOverlay`; player calls `ctx` hook `onEnded` defined by W2-03 |
| W2-18 W-SHEET-EP — M | 2.13, 2.16 | `app/ui/episodes.js`, `app/ui/playback.js`, `app/ui/sheets-ep.css`, `app/tests/ui.sheets-ep.test.mjs` | tile count = catalog; names with state; ranges only > 25; legend; playback radios save `speed`/`captions`/`captionLang`; no "[LANGUAGE 2]" | focus to sheet title; tile tap closes + plays |
| W2-19 W-SHEET-RS — S | 2.14, 2.15, Q8, Q12 | `app/ui/report.js`, `app/ui/share.js`, `app/ui/sheets-rs.css`, `app/tests/ui.sheets-rs.test.mjs`, `app/tests/report.test.mjs` | 5 radios, default offensive, details only if typed, mailto via `buildReportMailto`, Copy -> "Address copied"; share: `navigator.share` first, fallback sheet, "Link copied" | re-enable the `report.test.mjs` assertions skipped by W2-03 |
| W2-20 W-MYLIST — M | 2.17, 4 (desktop side sheet) | `app/ui/mylist.js`, `app/ui/mylist.css`, `app/tests/ui.mylist.test.mjs` | tablist pattern; Following rows + Edit/Done + remove + Undo in place; Liked rows + Unlike + Undo; History groups + Clear + Undo; 3 empty states; desktop: side sheet via `dialog.js` side variant | scroll kept per segment |
| W2-21 W-ME — M | 2.2, 2.3, 2.18–2.23, Q3, Q9, Q14, Q17 | `app/ui/me.js`, `app/ui/pages.js`, `app/ui/launch.js`, `app/ui/me.css`, `app/tests/ui.me.test.mjs` | Me values = settings; Language rows hidden (English only); Settings switches/radios persist, preview line `aria-hidden`; Reminders section with remove; About/Terms/Privacy exact text + placeholder banner; web privacy uses `privacy_b4_web` + `privacy_b6_web`; Reset sheet unticked/ticked results + toasts; first-run sheet once; load error strings + Try again | Reset on web also deletes `r12-shell-*` caches (keep existing behaviour); first run never asks permissions |

| id | Spec | Files | Tests to add | Traps |
|---|---|---|---|---|
| W2-30 N-HOME — M | 2.4, 3.4, A-skeleton, B-homefirst | `native/src/screens/home/Popular.tsx`, `native/src/screens/home/popularLogic.ts`, `native/src/__tests__/popular.test.ts` | as W2-10 (pure parts) | hero carousel: no auto-advance with Reduce Motion or screen reader (`useGlassA11y`) |
| W2-31 N-NEW — S | 2.5 | `native/src/screens/home/NewTab.tsx`, `native/src/__tests__/newTab.test.ts` | as W2-11 | reminder via `useReminder` (W2-07) |
| W2-32 N-CATS — M | 2.6–2.8 | `native/src/screens/home/Ranking.tsx`, `native/src/screens/home/Categories.tsx`, `native/src/screens/home/Genre.tsx`, `native/src/__tests__/categories.test.ts` | as W2-12 | — |
| W2-33 N-SEARCH — M | 2.9 | `native/src/screens/Search.tsx`, `native/src/__tests__/searchScreen.test.ts` | as W2-13 | tab bar hidden while keyboard up |
| W2-34 N-FORYOU — M | 2.10 | `native/src/screens/ForYou.tsx`, `native/src/screens/forYouLogic.ts`, `native/src/__tests__/forYou.test.ts` | as W2-14 + accessibilityActions "Next video"/"Previous video" | one expo-video player instance; edge-swipe zone (W2-42) must not steal vertical pans |
| W2-35 N-DETAIL — M | 2.11 | `native/src/screens/SeriesDetail.tsx`, `native/src/__tests__/detailScreen.test.ts` | as W2-15 | stops using `core/seriesDetail.ts` (deleted in W3-02) |
| W2-36 N-PLAYER — L | 2.12 playing states, 4 tablet player | `native/src/screens/Player.tsx`, `native/src/core/playerUi.ts`, `native/src/__tests__/playerUi.test.ts` | as W2-16 + `AUTO_HIDE_MS` 3000, speed via expo-video `playbackRate` (belief: check prop name), caption size | `playerUi.test.ts` pins `UP_NEXT_MS`/`AUTO_HIDE_MS` values: update with the spec values; Share hidden on native until an app URL exists (Q8) |
| W2-37 N-PLAYER-END — S | 2.12 up-next + caught-up | `native/src/screens/player/UpNext.tsx`, `native/src/screens/player/EndCard.tsx`, `native/src/__tests__/endCard.test.ts` | as W2-17 | replaces `EndScreen` in Simple.tsx (W2-41 removes it there) |
| W2-38 N-SHEET-EP — M | 2.13, 2.16 | `native/src/screens/EpisodesSheet.tsx`, `native/src/screens/PlaybackSheet.tsx`, `native/src/__tests__/episodesSheet.test.ts` | as W2-18 | episodesSheet.test.ts tests `core/episodes` rows: keep those, add tile cases |
| W2-39 N-SHEET-RS — S | 2.14, 2.15 | `native/src/screens/ReportSheet.tsx`, `native/src/screens/ShareSheet.tsx`, `native/src/__tests__/reportSheet.test.ts` | as W2-19 with expo-clipboard; Share entry hidden without app URL | — |
| W2-40 N-MYLIST — M | 2.17 | `native/src/screens/tabs/MyList.tsx`, `native/src/screens/tabs/myListLogic.ts`, `native/src/__tests__/myList.test.ts` | as W2-20 | Undo via `announce(…, {actionLabel, onAction})` |
| W2-41 N-ME — M | 2.2, 2.3, 2.18–2.23 (a11yAudit.test.ts:150-154 requires tint-only cards in `tabs/Settings.tsx`) | `native/src/screens/tabs/Me.tsx`, `native/src/screens/tabs/Settings.tsx`, `native/src/screens/tabs/prefs.ts`, `native/src/screens/me/About.tsx`, `native/src/screens/me/ResetSheet.tsx`, `native/src/screens/me/FirstRunSheet.tsx`, `native/src/screens/me/LoadError.tsx`, `native/src/screens/Simple.tsx`, `native/src/__tests__/me.test.ts` | as W2-21 (native privacy uses `privacy_b4`); reset cancels reminders via `services/reminders.ts` | `prefs.ts` drops `autoAdvance` (now `settings.autoplayNext`); keep haptics/autoHide prefs hidden |
| W2-42 N-MOTION — S | 2 Reduce Motion, 1.1 iOS edge swipe | `native/src/screens/StackView.tsx`, `native/src/__tests__/stackView.test.ts` | slide 250 ms / cross-fade 150 ms with Reduce Motion; edge pan 20 pt dispatches `back`; disabled while scrubbing | a11yAudit animation rules |

## Wave 3 — cleanup (after reviews)
| id | Files | DoD |
|---|---|---|
| W3-01 CLEAN-WEB — S | `app/core/state.js` (keep v1 sanitizer only), `app/core/home.js` (drop `heroItems` alias), old CSS in `app/style.css`, related tests | no dead code paths; tests green |
| W3-02 CLEAN-NATIVE — M | delete `native/src/screens/Home.tsx`, `Browse.tsx`, `tabs/Library.tsx`, `tabs/Profile.tsx`, `core/homeView.ts`, `core/browse.ts`, `core/seriesDetail.ts`, `core/nav.ts` and their tests (`homeView.test.ts`, `browse.test.ts`, `nav.test.ts`); update `stateRobust.test.ts`, `freeLaunchUx.test.ts`, `a11yAudit.test.ts` (it pins `tabs/Profile.tsx`), `accountsFlag.test.ts` and `home.test.ts` (both import `core/nav`) | tsc + jest green |
| W3-03 CLEAN-COPY — S | `app/data/copy.json` + mirror, `docs/app/design/copy.json` (pointer note), `app/data/COPY.md` if present (belief: check path) | dead keys removed (grep both apps), parity green |

## File-overlap matrix (checked)

Rule: two WPs may share a file only if they run in different rows of the wave table (sequential). The table below lists every file claimed by more than one WP and shows they never run at the same time. The check was done mechanically over the **Files** lists of this document (script in the manager notes: parse backticked paths per WP, intersect per parallel group); result: **no overlap inside any parallel group**.

| File | WPs (wave) | Why sequential is safe |
|---|---|---|
| `app/data/copy.json`, `native/src/data/copy.json` | W1-01 (1a), W1-07 (1b), W3-03 (3) | different rows |
| `app/tests/copy.test.mjs`, `app/tests/copy.robust.test.mjs` | W1-01 (1a), W2-03 (2b) | different rows |
| `app/tests/library.test.mjs` | W1-10 (1c), W2-03 (2b) | different rows |
| `app/tests/report.test.mjs` | W1-07 (1b), W2-03 (2b), W2-19 (2c) | different rows |
| `app/app.js`, `app/sw.js` | W1-10 (1c), W2-03 (2b) | different rows |
| `app/player.js` | W1-10 (1c), W2-16 (2c) | different rows |
| `app/index.html` | W2-03 (2b), W2-16 (2c, `#player` block only) | different rows |
| `app/ui/*` stubs | created W2-03 (2b), owned by one 2c WP each | different rows |
| `native/src/screens/Root.tsx`, `native/src/state/AppContext.tsx` | W1-11 (1c), W2-06 (2b) | different rows |
| `native/src/screens/Player.tsx`, `SeriesDetail.tsx`, `EpisodesSheet.tsx`, `Simple.tsx`, `tabs/Settings.tsx` | W1-11 (1c), one 2c WP each | different rows |
| `native/src/screens/tabs/Profile.tsx`, `Library.tsx`, `Home.tsx`, `Browse.tsx`, `core/homeView.ts`, `core/seriesDetail.ts` | W1-11 (1c), W3-02 (3) | different rows |
| `native/src/__tests__/stateRobust.test.ts` | W1-11 (1c), W3-02 (3) | different rows |
| `native/src/__tests__/accountsFlag.test.ts` | W1-01 (1a), W3-02 (3) | different rows |
| `native/src/__tests__/home.test.ts` | W1-04 (1b), W3-02 (3) | different rows |
| `native/src/__tests__/freeLaunchUx.test.ts`, `homeView.test.ts` | W1-01 (1a), W3-02 (3) | different rows |
| `native/src/__tests__/a11yAudit.test.ts` | W2-02 (2a), W3-02 (3) | different rows |
| `native/src/__tests__/episodesSheet.test.ts` | W1-11 (1c), W2-38 (2c) | different rows |
| `native/src/__tests__/playerUi.test.ts`, `native/src/core/playerUi.ts` | W2-36 (2c) only | — |
| `native/src/components/glass/GlassTabBar.tsx`, `components/ui.tsx` | W2-06 (2b) only | — |
| `native/src/screens/tabs/prefs.ts` | W2-41 (2c) only (W1-11 owns `tabs/logic.ts`, not prefs) | — |
| `native/src/screens/StackView.tsx` | created W2-06 (2b), owned W2-42 (2c) | different rows |
| new 2c native stubs (`home/*`, `Search`, `ForYou`, `player/*`, sheets, `tabs/MyList`, `tabs/Me`, `me/*`) | created W2-06 (2b), owned by one 2c WP each | different rows |

Parallel groups checked: 1a {W1-01, W1-02}; 1b {W1-03..W1-09}; 1c {W1-10, W1-11}; 2a {W2-01, W2-02}; 2b {W2-03..W2-07}; 2c {W2-10..W2-21, W2-30..W2-42}; 3 {W3-01, W3-02, W3-03 — W3-03 after W3-01/02}.

## Needs owner (defaults are built)
1. iPad `ios.supportsTablet` (ADR-010): DEFAULT false.
2. Toast duration 4 s (spec) vs AC-43 ≥ 5 s: DEFAULT 5 s plain / 8 s with action.
3. Store identity (`slug`, `scheme`, bundle id still room-12): DEFAULT unchanged.
4. Legacy `#/watch/N` links: DEFAULT redirect to the first series.

## Needs manager (not owner)
- Re-run the web baseline before Wave 1 (gap report saw 284/285; FREE_MODE_BUILD.md says 285 pass after da33ac3).
- Between waves: add any copy key a WP reported missing (then `node scripts/sync-copy.mjs`).
- After W2-04: record whether the `.ics` Blob download works under the CSP in 3 browsers.

## Risks
- W2-03, W2-06, W2-16, W2-36 are L: watch them; split further if the first run exceeds ~45 min (natural splits: W2-03 into index.html/SW/CSP vs app.js/shell.js; W2-16 into chrome vs desktop aside).
- Between 2b and 2c the web app renders stub screens (branch only).
- Native has no render tests; screen behaviour is covered by pure helpers + manual Expo Go checks + QA (Phase 3).
- Beliefs to check early: expo-notifications `identifier` + Expo Go support (W2-07), expo-video `playbackRate` (W2-36), Blob `.ics` under CSP (W2-04), edge-swipe vs vertical pager (W2-42).
