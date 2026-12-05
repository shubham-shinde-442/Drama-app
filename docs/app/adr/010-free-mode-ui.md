# ADR-010: Free-mode UI architecture (device state v2, one selector layer, 4-tab navigation, shared copy)

Status: Proposed (System design team, 2026-12-05). Builds on ADR-001/002/003/006/008/009. Implements docs/app/design/FREE_MODE_SPEC.md (owner accepted all section-6 defaults, FREE_MODE_BUILD.md decision 8).
Work packages: docs/app/FREE_MODE_WORK_PACKAGES.md.

Fact tags: "verified: file:line" = read in the code on 2026-12-05 at c91d8a6; "belief: check" = not verified, the WP that depends on it must check first.

## Context (what the code is today)

- Device state is v1 and single-series: `{v:1,last,progress{n:sec},entitlements{weeklyUntil,episodes[]},settings{muted,captions},noticeShown,likes:number[],myList:boolean}` under key `r12:v1`; `sanitizeState` returns defaults for any `v !== 1` and drops unknown fields (verified: app/core/state.js:7-11, 41-60; native/src/core/state.ts:8-12, 41-60; native/src/core/types.ts:47-60).
- Native preloads only the keys listed in `persist.ts` into a sync cache (verified: native/src/services/persist.ts:5, 13-18). A new key must be added there or it is never read.
- Sync (Phase B, unwired) is already per series on the wire (`progress/<series>/<n>`, `like/<series>/<n>`, `myList/<series>`, `last/<series>`) and reads a one-series `SyncState {last, progress, likes?, myList?}` plus a `seriesId` argument (verified: native/src/core/sync.ts:20, 41-42, 53-57). app/core/sync.js is generated from sync.ts (verified: app/core/sync.js:1).
- Two selector layers on native: `core/home.ts` (homeSections, heroItems, shelves, ranking, categories, search; contract-tested, zero UI consumers) and `homeView.ts` + `browse.ts` + `seriesDetail.ts` + `episodes.ts` (used by screens) (verified: native/src/core/home.ts:1-3; grep of importers listed in this ADR's research; gap report native section 1 item 12-13). Web has only `core/home.js` (unwired, verified: app/core/home.js:4) plus `flow.js`.
- `heroItems` returns one item per series (verified: native/src/core/home.ts:51-58); the board wants one slide per released episode when there is one series (spec 3.4). `search` covers series only (verified: native/src/core/home.ts:131-142). `shelves` skips undated coming-soon episodes (verified: native/src/core/home.ts:83-84) while the New board lists them with "Date to be announced".
- Flow functions take a one-series state view `{last, progress, entitlements}` (verified: app/core/flow.js:27-39; native/src/core/nav.ts:41-46 uses `ctx.entitlements`).
- Native nav is a pure reducer with 3 tabs and no series id (verified: native/src/core/nav.ts:9-10, 23-36); Root renders one if/else chain (verified: native/src/screens/Root.tsx:67-89). expo-router is the entry but only renders `<Slot/>` -> Root (verified: native/src/app/_layout.tsx:12, package.json:4).
- Web: hash router knows `#/`, `#/watch/N`, `#/unlock/N`, `#/terms`, `#/privacy` (verified: app/core/router.js:8-18). CSP is `default-src 'none'` with no `font-src` (verified: app/index.html:6). SW SHELL is an explicit list and `addAll` fails the install if any listed file 404s (verified: app/sw.js:4-7, 12). The bundle allow-list only permits top-level `index.html, app.js, player.js, dialog.js, style.css, tokens.css, sw.js, icon.svg, manifest.webmanifest` and the dirs `core/ data/ icons/ media/ fonts/ tests/` one level deep (verified: scripts/security/check-bundle.mjs:9-10, 36-39).
- Copy: app/data/copy.json 124 keys, native/src/data/copy.json 183 keys, 15 shared keys with different values (counted with python, 2026-12-05). Native `copyKey` resolves `_free_noacct` then `_free` (verified: native/src/data/copy.ts:16-20); web `tm` resolves `_free` only (verified: app/app.js:40). Several tests read copy across platforms (verified: native/src/__tests__/stateRobust.test.ts:113-118, freeLaunchUx.test.ts:28-33, report.test.ts:8).
- Native fonts: TTFs present, nothing wired; `expo-font` only transitive (gap report native item 17-18, section 5). `ios.supportsTablet: false`, portrait (verified: native/app.json).
- Existing toast is 6 s with a comment "not shorter than 5 s (AC-43)" (verified: native/src/state/AppContext.tsx:42); spec says 4 s / 8 s with action.

## Decision 1: Device state v2

### 1.1 Shape (identical on web and native; pinned by `shared/contract/device.cases.json`)

```
DeviceState = {
  v: 2,
  series: { [seriesId]: SeriesDevice },          // max 200 series; seriesId matches /^[a-z0-9][a-z0-9_-]{0,39}$/ (same as sync SERIES_RE)
  weeklyUntil: number,                            // money-on entitlement (kept, never cleared by mode; ADR-008)
  likes: [{ seriesId, n }],                       // max 1000, unique, newest first
  myList: [seriesId],                             // max 1000, unique, newest first
  history: [{ seriesId, n, at, position, duration, finished }],  // max 200, newest first, one entry per (seriesId,n)
  reminders: [{ seriesId, n, at, createdAt }],    // max 200, unique (seriesId,n); at = release epoch ms or null (no date)
  recentSearches: [string],                       // max 10, newest first, each trimmed, 1..100 chars, case-insensitive unique
  settings: { captions: true, captionSize: "medium", captionLang: "en", speed: 1, autoplayNext: true, muted: false },
  firstRunDone: false,
  tipsDismissed: [string],                        // max 20, ids /^[a-z0-9-]{1,40}$/ (today only "swipe-up")
  noticeShown: { storage: false },
}
SeriesDevice = { last: n|null, progress: { [n]: seconds }, finished: [n], unlocked: [n] }
```
Rules: `n` positive integer <= 9999; `at`, `createdAt` safe integers >= 0; `position`, `duration` finite >= 0 (`duration` may be null when unknown); `captionSize` in small|medium|large; `speed` in 0.75|1|1.25|1.5; `captionLang` matches `/^[a-z]{2,3}(-[A-Z]{2})?$/`.
Why `finished[]`: the spec's tiles and History need "watched" vs "in progress"; today `markEnded` deletes progress (verified: app/core/progress.js:43), so "watched" is not derivable. Why `unlocked[]` per series: v1 `entitlements.episodes` are episode numbers of one series; per-series is the only correct home once there are several.

### 1.2 Storage key, load and robustness
- New key `r12:v2` (internal name, not user-visible; same prefix family as `r12:ui` and `r12-shell-*`). `STATE_KEY_V1 = "r12:v1"` is still read for migration.
- Load order: `r12:v2` present -> sanitize. Else `r12:v1` present -> migrate (1.3), save v2, then remove `r12:v1` (same pattern as the v0 migration, verified: app/core/state.js:92-94). Else (web only) the v0 keys -> v1 -> v2 through the existing path. Else defaults.
- Per-key isolation (unchanged principle): each top-level key is sanitized on its own; a corrupt key falls back to its default and the rest survives. Inside lists, bad items are dropped, not the list. Unknown top-level and item fields are dropped (strict whitelist keeps the RT-14 size and prototype-safety work valid).
- NEW forward-compat guard: stored `v` greater than 2 (a newer app wrote it, then an older cached web shell runs offline) -> state = defaults in memory, `persistent = false`, nothing written. Today such a state would be replaced by defaults and saved over (verified: app/core/state.js:43, 76), which destroys the newer data. `v` missing/0/negative/non-integer -> treated as corrupt (defaults, persistent).
- Size guard `MAX_STATE_CHARS = 256 KiB` and the scan caps stay.
- Native: `persist.ts` KEYS becomes `["r12:v2", "r12:v1", "r12_unlocked", "r12_progress", "r12_last"]`.

### 1.3 Migration v1 -> v2 (pure `migrateV1(v1, now)`)
- All v1 per-series data belongs to `LEGACY_SERIES_ID = "room-12"`: v1 only ever existed while the app had that single series. A parity test asserts `catalog.series[0].id === LEGACY_SERIES_ID` on both shipped catalogs, so "the first series keeps v1 data" holds. Why a constant and not "first catalog series": the web store is created at module load before the catalog fetch (verified: app/app.js:43 creates the store at top level; catalog loads later at app.js:250-258), and load must stay pure and catalog-free.
- Mapping: `progress`, `last` -> `series["room-12"]`; `entitlements.episodes` -> `series["room-12"].unlocked`; `entitlements.weeklyUntil` -> `weeklyUntil` (same clamp as today); `likes [n]` -> `[{seriesId:"room-12", n}]` (order: descending n, since v1 has no times); `myList true` -> `["room-12"]`; `settings.muted/captions` carried; `noticeShown` carried; `firstRunDone = true` (a v1 viewer is not on first launch); `history`, `reminders`, `recentSearches`, `tipsDismissed` empty (no invented data, no timestamps exist).
- Native `r12:ui.autoAdvance` is NOT migrated into `settings.autoplayNext` (the app has not launched; no real users; default on). `r12:ui` keeps only native-only prefs (haptics, autoHideControls); the D-settings screen does not show them.

### 1.4 Pure actions (both platforms, contract `shared/contract/device.actions.cases.json`)
`recordPlayed(s, seriesId, n, position, duration, now)` (progress + last + history upsert to front, finished false; no-op under MIN_SAVE_SEC as today), `markEnded(s, seriesId, n, duration, now)` (progress cleared, last=n, finished add, history finished true), `toggleLike(s, seriesId, n, now)`, `toggleMyList(s, seriesId)`, `removeFromMyList`, `restoreMyList(s, seriesId, index)` (Undo puts it back in place), `removeLike`/`restoreLike`, `clearHistory`/`restoreHistory(s, prevHistory)` (Undo), `setReminder(s, seriesId, n, at, now)`, `removeReminder`, `dueReminders(catalog, s)` is a selector (1.6), `takeDueReminders(s, ids)`, `addRecentSearch(s, q)`, `removeRecentSearch`, `clearRecentSearches`, `setSetting(s, key, value)` (validated per key), `completeFirstRun(s, {captions?, captionLang?})`, `dismissTip(s, id)`, `grantWeekly`/`grantEpisode(s, seriesId, n, now)` (money-on only), `resetDevice(s, {alsoLikesAndList})`.
`resetDevice` (spec 2.23): clears every `series[*].progress/last/finished`, `history`, `reminders`, `settings` (to defaults), `recentSearches`, `tipsDismissed`; keeps `firstRunDone`, `noticeShown`, `weeklyUntil` and `unlocked` (ADR-008: entitlements are never cleared by mode); clears `likes` and `myList` only with `alsoLikesAndList`. Native also cancels scheduled reminder notifications (Decision 6); web also deletes `r12-shell-*` caches (existing behaviour, verified: copy key `home_reset_confirm_free` describes it).
Every action is immutable, returns the same object for invalid input, and never throws (existing convention, verified: app/core/state.js:116-124).

### 1.5 The compatibility seam: `seriesView`
`seriesView(s, seriesId) -> { last, progress, entitlements: {weeklyUntil, episodes: unlocked}, likes: number[], myList: boolean, finished: number[] }` and `withSeriesView(s, seriesId, view) -> DeviceState`.
Why: `flow.js`, `progress.js`, `episodes.ts`, `nav.ts` and `sync.{ts,js}` all take a one-series view (Context above). Feeding them `seriesView(...)` keeps their code and their contract files (`flow.cases.json` 112 cases, `entitlements.cases.json`, `sync.*.cases.json`) unchanged. `SyncState` is exactly `seriesView` minus fields, so:
- core/sync.{ts,js}: NO change. When accounts return (Phase B), the sync driver loops over series ids: `buildPush(seriesView(s, id), meta, id)` and writes results with `withSeriesView`. History, reminders, settings, recent searches are device-only and never synced (spec 3.2 "nothing leaves the device"; sync.ts:3 already excludes settings).
- accounts: `accountsEnabled()` stays false; no change.

### 1.6 Impact on existing tests (traps the WPs must handle)
- web `state.test.mjs` (25 tests), `state.robust.test.mjs`, `store.test.mjs`, `library.test.mjs`; native `state.test.ts`, `stateRobust.test.ts` (it also greps Profile.tsx source and pins copy keys, verified: stateRobust.test.ts:113-126), `store.test.ts`, `persist.test.ts`, `progress.test.ts`, `homeView.test.ts`, `freeLaunchUx.test.ts`: assertions on the v1 shape move to v2 or to `seriesView`. v1 assertions are kept as migration inputs.
- `home.cases.json` case 2 uses a v1 state with a read-only `series` map (verified by python dump): rewritten to v2 states by the selector WP.
- `flow.cases.json`, `entitlements.cases.json`, `sync.*.cases.json`: unchanged (they receive views).

### Rejected
- Keep key `r12:v1` and bump `v` inside: an older cached web shell would read `v:2` and overwrite it with defaults (today's behaviour). A new key plus the forward guard avoids that.
- Map v1 data to "the first catalog series" at load time: needs the catalog inside a pure loader and on web the store exists before the catalog.
- Keep unknown fields ("pass-through"): weakens the RT-14 hardening (size, prototype keys) and the forward guard already covers newer versions.
- Separate storage keys per feature (history, reminders...): more async preload keys on native, partial-write states, harder reset.

## Decision 2: One selector layer (`core/*` twins, shared contracts)

`core/home.{js,ts}` and new sibling modules are THE view-model layer on both platforms. `native/src/core/homeView.ts`, `browse.ts`, `seriesDetail.ts` are retired (deleted in Wave 3 cleanup once no screen imports them; their tests go with them). `episodes.ts` (native) and `flow.js`/`progress.js` (web) stay as the access/flow layer underneath, fed with `seriesView`.
All selectors take `(catalog: CatalogV3 validated, state: DeviceState, now, opts)` and are pure. Web twins are hand-written ES modules in `app/core/`, native in `native/src/core/` (existing convention; only sync.js is generated). Each module has a shared contract file run by both test suites.

| Module (web `app/core/X.js`, native `native/src/core/X.ts`) | Functions | Contract |
|---|---|---|
| `home` (extended) | `seriesStateOf` (now reads v2 via `seriesView`), `heroSlides`, `continueWatching`, `ownerShelves`, `newReleases`, `comingSoon`, `homeTabs`, `rankingRows`, `categoriesView`, `genreList`, `homeSections` | `home.cases.json` (rewritten to v2 + new cases) |
| `search` (new) | `searchAll(catalog, q) -> {q, episodes:[{seriesId,n,title,seriesTitle,genre,poster,match:[start,end],isNew}], series:[Card], total}`, `normQuery` | `search.cases.json` |
| `library` (new) | `followingRows`, `likedRows`, `historyGroups(catalog, s, now, tzOffsetMin)`, `reminderRows`, `dueReminders`, `meValues` | `library.cases.json` |
| `detail` (new) | `seriesDetail`, `episodeTiles`, `episodeSheet(…, currentN)` (ranges above 25), `endCard`, `upNextPlan(next, {autoplayNext, reduceMotion, screenReader})`, `feedItems` (For You) | `detail.cases.json` |

Rules decided here (from spec):
- Hero (`heroSlides`): exactly one series in the catalog -> one slide per RELEASED episode of it, episode order, max 5; each slide `{seriesId, n, art: episode.poster || series.heroArt || series.poster, title: series.title, tagline, cta}`; CTA and title are the series' on every slide. Two or more series -> `featured[]` (else catalog order), one slide per series, `n: null`. Zero series -> []. This replaces `heroItems` (kept as an alias only until Wave 3).
- `continueWatching`: series whose CTA kind is `continue`, ordered by most recent history `at` (then catalog order); shown only when non-empty.
- `newReleases(catalog, now, {windowDays=30, max=20})`: EPISODE-level, released episodes across all series, newest first by episode `releaseDate`, then series `releaseDate`, then highest `n`; each item `isNew = releaseDate within windowDays and <= now`. No dates -> `isNew` false everywhere (today: no tag).
- `comingSoon(catalog, now)`: one row per unreleased episode (no `video`), series in catalog order, episode order inside; `releaseDate`/`at` null when missing (UI prints "Date to be announced"). This changes `shelves()`' rule of skipping undated rows; the "comingSoon" shelf kind leaves Popular (the board has no such shelf on Popular).
- `homeTabs(catalog) -> ["popular","new", "ranking"?, "categories"]`: `ranking` only when `catalog.ranking` resolves to at least one series (Q4). Period control never rendered (no data source).
- `categoriesView(catalog, {genre|null, sort:"newest"|"az"})`: chips = "All" + catalog genres (existing `categories()` merge rules), grid filtered, `count`, `tiles` per genre with series count. Newest = series `releaseDate` desc, else catalog order; A–Z = locale-insensitive `title` compare (`localeCompare(undefined, {sensitivity:"base"})`).
- `searchAll`: case-insensitive, trimmed, whitespace collapsed, max 100 chars (existing `SEARCH_MAX`); episodes = RELEASED episodes whose title contains q (title-prefix first, then catalog/episode order); series = existing `search()` ranking. `match` is the first occurrence range in the original title for bold+underline. "key" -> Episode 3 "The Key" (spec acceptance) is a contract case on the shipped catalog.
- `historyGroups`: day buckets in the viewer's local day using an injected `tzOffsetMin`; labels are keys `today` / `yesterday` / ISO date (UI formats); percent = round(position/duration*100) only when duration > 0, else null (no bar).
- `dueReminders(catalog, s)`: reminders whose episode is now released -> toast "Episode {n} is out" once, then `takeDueReminders` removes them.
- Badges, ranking, shelves: owner-set only; nothing computed (existing rule, verified: native/src/core/home.ts:1-3).

### Rejected
- Keep `homeView`/`browse` and wire them to multi-series: two layers would keep drifting; neither is contract-tested against web.
- Generate web twins from TS (like sync.js): imports differ per platform (web `flow.js` vs native `episodes.ts`), so generation would need a rewrite map; hand twins + contracts are the existing, working convention. Re-evaluate in Wave 3.

## Decision 3: Navigation

### 3.1 Web (hash routes, ADR-003 extended). Pure parser/builder in `app/core/router.js`.
| Route | Screen | History |
|---|---|---|
| `#/` | Home > Popular | tab root |
| `#/new`, `#/ranking`, `#/categories` | Home sub-tabs | replace (spec 1.2); `#/ranking` resolves to `#/` when `homeTabs` has no ranking |
| `#/genre/<g>` | B-genre (`g` = encodeURIComponent of the lowercased genre) | push |
| `#/shelf/<id>` | B-genre layout for an owner shelf ("See all") | push |
| `#/search` | Search (query is in memory, not in the URL) | push |
| `#/foryou` | For You | tab root |
| `#/series/<seriesId>` | Series detail | push |
| `#/watch/<seriesId>/<n>` | Player (all 7 states, incl. caught-up) | push from screens, replace episode-to-episode (ADR-003) |
| `#/watch/<n>` (legacy) | redirect (replace) to `#/watch/room-12/<n>` | replace |
| `#/unlock/<n>` (legacy, money-on only) | paywall; with monetization off resolves to watch (existing rule, verified: app/core/router.js:39) | |
| `#/mylist` | My List (phone/tablet screen; desktop: Home + side sheet open) | tab root |
| `#/me`, `#/me/settings`, `#/me/about` | Me, D-settings (incl. Reminders section, Q9), D-about | tab root / push |
| `#/terms`, `#/privacy` | D-terms, D-privacy (paths kept for existing links) | push |
Sheets (Episodes, Report, Share, Playback, Reset, First run) are NOT routes: they open over the current route; browser Back changes the route and closes any open sheet; Esc closes the top sheet. Tab switch = push to the tab root; re-tapping the active tab while on a pushed screen = replace to the tab root + scroll top; sub-tab = replace. Unknown hash -> Home with `invalid:true` (as today). Back button in the UI keeps `backPlan(depth)` (never leaves the app).

### 3.2 Native: keep the hand-written pure reducer, extended to stacks
Built as a new pure module `native/src/core/navStack.ts` (so the live `core/nav.ts`, which `Root.tsx`, `accountsFlag.test.ts` and `home.test.ts` import (verified by grep), keeps compiling until the shell swaps over; `nav.ts` is deleted in cleanup).
```
NavState = { tab: "home"|"foryou"|"mylist"|"me", stacks: Record<Tab, Screen[]>, homeSub: "popular"|"new"|"ranking"|"categories", sheet: Sheet|null, paywall (money-on only), restore: {seriesId,n}|null }
Screen = {name:"root"} | {name:"genre", genre} | {name:"shelf", id} | {name:"search"} | {name:"series", seriesId} | {name:"watch", seriesId, n} | {name:"settings"} | {name:"about"} | {name:"terms"} | {name:"privacy"} | {name:"auth", mode}  // auth unreachable while accounts off
Sheet = {kind:"episodes", seriesId, currentN?} | {kind:"report", seriesId?, n?, reason?} | {kind:"share", seriesId, n?} | {kind:"playback"} | {kind:"reset"} | {kind:"firstrun"}
Events: tab(t) (re-tap pops to root), homeSub(s), push(screen), open(seriesId, n) (soon -> toast, money-off never paywall), ended(seriesId, n) (play next = replace top), back (sheet -> pushed screen -> tab "home" root -> unhandled), sheet(open|close)
```
Tab bar visible iff no sheet-over-player and the top screen is a tab root or `search` (spec 1.1). Player, series, genre, D-* pages hide it.
Why keep the reducer (not expo-router stacks): `nav.test.ts` (138 lines) and `flowContract.test.ts` pin navigation as pure functions with no renderer; the project has no component-render test harness (native tests are pure-logic, gap report native item 19). expo-router file routes would move logic into layouts that cannot be unit-tested here, would need a rewrite of Root and every screen signature, and its main gains (deep links, URL state) are not needed: native has no public URL (Q8). Cost accepted: no native-stack transitions or iOS edge-swipe for free. The shell adds (a) Reanimated slide/cross-fade (cross-fade with Reduce Motion) and (b) a left-edge pan gesture (react-native-gesture-handler, installed) that dispatches `back` (belief: check gesture conflicts with the For You vertical pager and the seek slider; the edge zone is 20 pt and disabled on the Player while scrubbing).
expo-router stays as the entry (`_layout.tsx` -> `index.tsx` -> Root); no new routes files.

## Decision 4: One shared copy source

- The single source is `app/data/copy.json` (web loads it at runtime with `fetch("data/copy.json")` as today). It becomes the union of today's web + native keys plus every spec 5.1 key and the 5.2 changes.
- Native reads a byte-identical mirror `native/src/data/copy.json` (bundled JSON import as today, verified: native/src/data/copy.ts:1). `node scripts/sync-copy.mjs` writes the mirror; it is a plain copy (no transform). Both test suites fail when the two files differ (`app/tests/copyParity.test.mjs`, `native/src/__tests__/copyParity.test.ts`). This follows the catalog precedent (two files + parity test, verified: app/tests/catalogParity.test.mjs:12-27).
- Board match: `shared/contract/copy.board.cases.json` = `[{key, text, board}]` for every quoted board string the UI renders (spec 5.1 and 5.2 "New" column). Both suites assert `copy[key] === text`. A key a WP needs that is not in the file is a Needs-manager item, never a UI-side literal.
- Platform-specific wording uses explicit keys, never a resolver: e.g. `privacy_b4` (native, board) and `privacy_b4_web` (Q14). Existing `_free` / `_free_noacct` resolution is unchanged.
- Native-only auth copy stays in `native/src/data/copy.auth.json` (accounts off; not shared).
- Apostrophes: curly `’` app-wide in new strings (spec 5.2 default).
- `docs/app/design/copy.json` is superseded (stale snapshot); the cleanup WP replaces its content with a pointer note or deletes it.
Rejected: native importing `../../../app/data/copy.json` directly (needs Metro `watchFolders` and depends on what EAS uploads from a subfolder project; belief: check, too risky for a zero-cost store build); a `shared/copy/` canonical file (web serves only `app/`, so it would still need a copy step plus a bundle allow-list change).

## Decision 5: Fonts, theming, large screens

Web:
- `@font-face` for `"Outfit"` (`fonts/Outfit-Variable.woff2`, weight 100 900) and `"DM Sans"` (`fonts/DMSans-Variable.woff2`, weight 100 1000) in `tokens.css`, `font-display: swap`; `--font-display: "Outfit", <system stack>`, `--font-sans: "DM Sans", <system stack>`.
- CSP gains `font-src 'self'` (nothing else). SW SHELL adds both woff2 files and every new `ui/*` file; cache name bumps to `r12-shell-v8`.
- Type scale tokens from spec 2.24 (Display 34/36 800, Title 28 800, Section 19 800, Tab 16 600/800, Body 15–16 500, Meta 13 400, Tag 12 700), in `rem` so browser zoom/text size apply. Focus ring token -> 3 px `#8fd0ff`, 2 px offset (H-components; today white, verified by gap report web H1 row).
- Breakpoints (spec section 4 defaults, accepted): phone < 768 px, tablet 768–1023 (designed at 834), desktop >= 1024 (designed at 1440), content max width 1440 centred. Mobile-first `@media (min-width: 768px)` / `(min-width: 1024px)`. Desktop swaps the tab bar for the top header and opens My List as a side sheet; shelves 3/4/6-up; player gets the right `aside`.
- New UI code lives in `app/ui/*.js|css` (one module + one stylesheet per screen group). `scripts/security/check-bundle.mjs` ALLOWED_DIRS gains `ui: /\.(js|css)$/` (flat dir, like `core/`).
Native:
- Install `expo-font` (plus `expo-notifications`, `expo-clipboard`, `expo-sharing`, owner decision 9) with `npx expo install` in one WP. Load the 7 static TTFs with `useFonts` in `app/_layout.tsx`, keeping the splash (`expo-splash-screen`) until loaded or 3 s, then fall back to system fonts (never block the app on fonts).
- Android does not synthesize weights for custom families, so the type scale maps each weight to a family name: `Outfit-SemiBold/Bold/ExtraBold`, `DMSans-Regular/Medium/SemiBold/Bold`, set in `theme/glass.ts` type styles (the "San Francisco" comment goes). `allowFontScaling` stays on (Dynamic Type / font scale).
- Logo: `components/brand/Logo.tsx` redraws the DramaClips L3 mark from `docs/app/brand/` (accessible name from `app.name`), replacing the ROOM 12 door (verified: Logo.tsx:14, 34).
- Tablet: layout is width-driven (`useWindowDimensions`, tablet class at >= 768 dp: 4-up shelves, centred 9:16 player with side panel, sheets max 600 centred); `appMaxWidth = 480` applies to phone class only. `ios.supportsTablet` stays `false` for now (iPad runs the iPhone layout in compatibility mode, no iPad screenshots or iPad review surface); Android tablets get the tablet layout. Flipping it is a Needs-owner item.
- Flat Drama-pop surfaces per the boards; Liquid Glass components stay available but new screens use the flat kit (belief: check visual parity with boards in QA).

## Decision 6: Reminders (spec 2.5, Q2, Q9)

State is the same on both platforms (`reminders[]`, Decision 1). Toggle on: `setReminder(seriesId, n, at)`; off: `removeReminder`. The Me row value and the D-settings "Reminders" section read `reminderRows`.
- Web: when the episode has a release date, turning the reminder on also downloads `dramaclips-<seriesId>-ep<n>.ics` (pure builder `app/core/ics.js`: one VEVENT, all-day for date-only, UID `<seriesId>-<n>@dramaclips.invalid`, no URL when no app URL). Download = `Blob` + object URL + `<a download>` click (navigation/download, not a fetch: belief: check that CSP `default-src 'none'` does not block it in Chrome, Safari, Firefox; if it does, ship toast-only and keep the state). No date: no file, state saved, toast "Reminder set". On every app start `dueReminders` -> toast `toast_episode_out` once per reminder. The web privacy bullet uses `privacy_b4_web` (Q14).
- Native: `services/reminders.ts` wraps expo-notifications. Permission is requested only on the first Remind-me tap (never at launch, never on first run). With a future date: `scheduleNotificationAsync({identifier: "rem:<seriesId>:<n>", trigger: date})` (identifier option: belief: check in expo-notifications ~58 docs). Without a date or with permission denied: state saved, no notification, the in-app "Episode {n} is out" toast on app start covers it. On start, `reconcile(state, catalog)` cancels scheduled `rem:*` ids not in state and schedules missing future ones; `resetDevice` and remove cancel by identifier. Android channel `reminders` created on first schedule. Expo Go supports local notifications (belief: check; remote push is not used).
- Nothing leaves the device on either platform.

## Decision 7: What stays out and how it stays hidden

- Paywall/money UI: `monetization: "off"` in the catalog stays the only switch (ADR-008). Web keeps removing `#paywall` in off mode and no new `ui/*` module may import entitlement tag rendering; native keeps `moneyOn(...)` guards in Root (verified: native/src/screens/Root.tsx:63). New copy keys must pass the existing MONEY word test (verified: app/tests/copy.test.mjs:7) unless they are money-on keys. The gold "Unlock EP 3" pill, Rewards tab, wallet rows are never built.
- Accounts UI: `accountsEnabled()` stays false; Me has no sign-in/sign-up rows; the `auth` screen stays in the native Screen union but the reducer drops it while the flag is off (existing guard, verified: native/src/core/nav.ts:43). Auth code, copy.auth.json and sync stay compiled and tested.
- Canvas-only content (spec section 0 list) and bracket placeholders are never rendered; a test per platform scans rendered strings / the copy keys used for `\[[A-Z]` and fails.

## Consequences
+ Per-series state unlocks every My List / History / Reminders / Search board on both platforms with one migration and one contract.
+ Flow, entitlement and sync code and their 300+ contract cases stay untouched thanks to `seriesView`.
+ One selector layer, one copy file, contract-pinned: drift between platforms becomes a failing test.
- The web app is rebuilt around `app/ui/*` modules; between Wave 2a and 2b the web app shows stub screens (branch-only, never pushed).
- Native gets no free native-stack transitions/edge swipe; the shell must implement both (risk listed in the WPs).
- Two copy files remain on disk (mirror), guarded by a parity test.

## Needs owner (each has the default we build)
1. iPad: keep `ios.supportsTablet: false` for the first submission? DEFAULT false (Android tablets still get the tablet layout).
2. Toast duration: spec 4 s vs the existing accepted AC-43 "not shorter than 5 s" (native/src/state/AppContext.tsx:42). DEFAULT 5 s plain, 8 s with an action.
3. Store identity: `slug`/`scheme`/bundle id are still `room-12`/`room12`/`com.example.room12.dev` (native/app.json). DEFAULT unchanged in free-mode work (changing them later creates a new store app).
4. Legacy web links `#/watch/N`: DEFAULT keep redirecting to the first series.
