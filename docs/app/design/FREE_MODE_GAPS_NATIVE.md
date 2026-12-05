# Free-mode gaps: native (Expo / React Native)

Native scout (frontend lens), 2026-12-05, branch `free-launch-mode`. Findings only: no architecture or fixes proposed.
Paths are relative to `native/src/` unless they start with `native/` or `docs/`.

**Board count.** `ls docs/app/design/canvas/*.dc.html | wc -l` = 48. Web-only, skipped: G-webhome, G-webplayer, G-weblibrary. **45 boards apply to native** and all 45 are in the table in section 2.
Listed in NOTES.md but not exported (so not reviewed): Home-money, Rewards, Logos, E-1..9, F-1..5 (all out of scope per `docs/app/FREE_MODE_BUILD.md`).

**Gate run (once):** `cd native && npx tsc --noEmit && npx jest 2>&1 | tail -5` → tsc clean, `Test Suites: 33 passed, 33 total`, `Tests: 425 passed, 425 total` (exit 0). Matches the 425 in FREE_MODE_BUILD.md.

## 1. Current native architecture

1. Entry is expo-router (`native/package.json` `"main": "expo-router/entry"`), but only one route: `app/_layout.tsx` renders `<Slot/>` and `app/index.tsx` renders `<Root/>`. verified: app/_layout.tsx:12, app/index.tsx:3
2. All navigation is a hand-written pure reducer (`navReduce`) held in `useState` inside Root's `Shell`; no stack navigator, no screen push, no transitions. Screens are swapped with an if/else chain. verified: core/nav.ts:44, screens/Root.tsx:39-89
3. Screen union: home, series, watch(n), end, terms/privacy, settings, auth. Tab union: `"home" | "library" | "profile"` (3 tabs). verified: core/nav.ts:9-10
4. Tabs today: Home / Library / Profile, rendered by `GlassTabBar` only when `screen.name === "home"`. verified: screens/Root.tsx:22-26, 91, 96
5. Only one series is addressable: `open`, `series` and `again` events carry no series id; `again` always plays episode 1. verified: core/nav.ts:23-35, 86
6. Android hardware back goes through the same reducer (`back` event). verified: screens/Root.tsx:55-58
7. State: `AppProvider` validates the bundled `data/catalog.json`, opens AsyncStorage-backed storage, creates the store and exposes `{catalog, fullCatalog, store, state, now, toast, announce}`. verified: state/AppContext.tsx:11-21, 45-63
8. `catalog` is the FIRST series flattened to the old v2 shape (`seriesCatalog(v.catalog)`); `fullCatalog` (schema 3) is exposed but no screen reads it: my grep for `fullCatalog` in screens/, components/, core/ matched only state/AppContext.tsx. verified: state/AppContext.tsx:62, grep
9. Persisted state is single-series: `AppState v1` = last, progress, entitlements, settings `{muted, captions}`, likes (episode numbers), `myList: boolean`. Key `r12:v1`. verified: core/types.ts:47-60, core/state.ts:6
10. UI prefs (haptics, autoHideControls, autoAdvance) live in a separate module store under `r12:ui`. verified: screens/tabs/prefs.ts:1-20
11. Catalog: bundled JSON, schema 3, `app.name = "DramaClips"`, 1 series (`room-12`, genres `["Thriller"]`, 6 episodes; 1-3 released with video/poster/vtt, 4-6 `{"n", "title": "Coming soon"}` with no `releaseDate`), `shelves`, `featured`, `ranking` all `[]`. verified: `python3` dump of data/catalog.json
12. `core/home.ts` (homeSections, heroItems, shelves, ranking, categories, search, seriesStateOf) is NOT used by any screen: my grep for `core/home"` in screens/, components/, state/, core/ did not match; only `__tests__/home.test.ts` uses it. verified: grep
13. Home today uses `core/homeView.ts` + `core/browse.ts`; `SearchBrowse` and `Shelves` read the single-series `catalog`, so `showSearch` (needs >1 series) is always false and search never renders. verified: screens/Browse.tsx:10-13, core/browse.ts:41
14. Theming: `theme/tokens.ts` already holds Drama pop colours (bg #0d0b12, primary #ff3d81, gold #ffc94d as `demo`). verified: theme/tokens.ts:2-11
15. Glass system: `theme/glass.ts` (pure colour maths, type scale, contrast) + `components/glass/*` (GlassSurface, Card, Chip, Sheet, TabBar, Segmented, Input, ListRow, Icon, Text). verified: ls components/glass
16. Liquid Glass: `GlassSurface` uses `expo-glass-effect` `GlassView` when `isLiquidGlassAvailable()` (iOS 26+), else hand-built blur. verified: components/glass/GlassSurface.tsx:4-10
17. Fonts loaded today: none. Type scale has no fontFamily ("San Francisco on iOS"); my grep for `fontFamily|useFonts|expo-font|Outfit|DMSans` in src/, app.json, metro.config.js matched only that comment. verified: theme/glass.ts:63, grep
18. TTFs present but unwired: `native/assets/fonts/` Outfit SemiBold/Bold/ExtraBold, DM Sans Regular/Medium/SemiBold/Bold + 2 OFL files. verified: ls
19. Tests: Jest (`jest-expo` preset), 33 suites under `src/__tests__/`, pure-logic heavy (nav, home, browse, homeView, playerUi, episodesSheet, a11yAudit, glass, sync…); no component render tests found by name. verified: native/jest.config.js, ls; "no render tests" = belief: check
20. app.json: name DramaClips, slug/scheme still `room-12`/`room12`, portrait only, `ios.supportsTablet: false`, splash bg #0d0b12 with `splash-icon.png`. verified: native/app.json

## 2. Board-by-board table (45 boards)

Size guess: S = under a day, M = 1-3 days, L = more (frontend only, belief).

| Board | Exists today? | Where (file:line) | What is missing or different | Size |
|---|---|---|---|---|
| Main (01 Home · Popular) | partly | screens/Home.tsx:21-177 | Has hero (one poster, not a 3-slide carousel with dots), CTA, series link, Continue card, episode list, footer. Missing: top bar with full search field (header has logo + profile avatar, Home.tsx:161-173), Popular/New/Ranking/Categories sub-tabs, hero "My List" button, "Thriller · Free" meta line, Trending / New releases 2:3 poster shelves, Hot tag, 4-tab bar. Header logo is the ROOM 12 door mark labelled "ROOM 12" (components/brand/Logo.tsx:14, 34), not DramaClips L3. | L |
| New (03) | no | — | No New sub-tab. No coming-soon row with [DATE]/"Date to be announced", no Remind me / "Reminder set", no "New releases" episode cards with NEW tag. `core/home.ts:94-111` computes `comingSoon` + remind data but is unused, and catalog episodes 4-6 have no `releaseDate` so it returns nothing today. | M |
| Ranking (04) | no | — | No Ranking sub-tab, Daily/Weekly/Monthly disabled segmented control, "#1 ROOM 12" card, "episodes, in order" list. `core/home.ts:114` `ranking()` exists (unused), catalog `ranking: []`. GlassSegmented exists (components/glass/GlassSegmented.tsx). | M |
| Categories (05) | partly | screens/Browse.tsx:19-24 (chips) | Chips only inside SearchBrowse, which never renders with one series. Missing: Categories sub-tab, All/Thriller chips with check icon, Sort (Newest / A–Z), "1 series" count, 3-up 2:3 poster grid, "Browse by genre" list. `core/home.ts:121` `categories()` unused. | M |
| Search (06) | partly | screens/Browse.tsx:9-45 | Inline field + list rows, hidden while 1 series (core/browse.ts:41). Missing: dedicated Search screen from top bar, Cancel button, "1 result for …" count, EPISODES and SERIES sections (episode-title search: `core/home.ts:135` searches series title/tags/genres only), match highlight (weight + underline), recent searches on device with Clear. | M |
| ForYou (07) | no | — | No For You tab or vertical feed. Needs trailer cycling of EP1-3, end card, right rail (Like, My List, Episodes, Share), "Watch from Episode 1" pill, AI chip, scrim. Player (screens/Player.tsx) has rail + swipe-up (`isSwipeUp`, line 12) but is a single-episode screen. | L |
| Player (08) | partly | screens/Player.tsx:53-330 | Has back, AI badge, rail (Like, My List, Share, Episodes, Report: lines 283-287), seek bar, captions, CC, mute, next, up-next. Different: top shows "Back" + AI chip, not "EP 2 · Say Your Side" + speed; rail lacks Captions and More (Report is a direct rail button, design puts it under More); no series title › link, genre chip, "Episode 2 of 6" meta; no speed control (my grep for `playbackRate|speed` in src/ non-test matched nothing). Unlock pill is money-on only (skip). | M |
| Episodes-sheet (09) | partly | screens/EpisodesSheet.tsx:10-36 | Today a vertical list of GlassListRows. Design: 5-column 60×60 numbered tiles, states by shape + text (tick / bars + pink / plain / dashed "Soon"), header "ROOM 12 · Thriller · 3 of 6 episodes out", legend. Sheet + Close exist (GlassSheet). | M |
| Series-detail (10) | partly | screens/SeriesDetail.tsx:13-55 | Has back, poster, AI chip, title, genres, tagline, CTA, episode rows. Missing: "Thriller · 6 episodes · Free" meta, "In My List" toggle, [SYNOPSIS], "3 of 6 out" + numbered tile grid, next-episode card "Episode 4 arrives [DATE]" + Remind me, Report link at bottom. Only reachable for the one series (nav "series" has no id). | M |
| Me (13) | partly | screens/tabs/Profile.tsx:18-107 | Titled "Profile", guest "Guest". Missing: "Guest on this device" + free promise line, inline prefs rows (Captions On, Playback speed 1.0x, Language English, New-episode reminders "1 set"), About AI content row, Report a problem row, DramaClips logo + "Version · Suggested for ages 16+" footer. Settings/Terms/Privacy/Reset rows exist. | M |
| My-list (12) | partly | screens/tabs/Library.tsx:13-91 | Tab is "Library" with stacked sections (My List card, Continue, Liked). Missing: "My List" title, Edit (remove mode), Following/Liked/History segments, row with "EP 2 of 6 · 0:19 watched" + progress bar + "Continue Episode 2". | M |
| Home-many (14) | no | — | Illustrative only. Would need multi-series Home: shelves with "See all", hero slides per series, "future series" grey placeholder blocks, "Illustrative" badge. Depends on schema-3 wiring (section 3). | M |
| Spec | n/a (reference) | theme/tokens.ts, theme/glass.ts | Colours match tokens. Poster card 2:3 (113×170 at 393), corner tags Hot/New, radii 6/10/14/20 vs tokens `r` sm 6, md 10, lg 14, xl 20 (match). Type scale 34/28/19/16/15/13/12 vs `fs` 13-40: not compared line by line (belief: check). Spec says "ship with the system font", owner decision 4 says bundle Outfit + DM Sans (see section 4). | S |
| TabBar | partly | components/glass/GlassTabBar.tsx:12-40, screens/Root.tsx:22-26 | Component exists (floating glass pill, selected = filled pill + heavier stroke + bold label). Free mode needs 4 tabs Home / For You / My List / Me; today 3 tabs Home / Library / Profile. Design active tab = filled pink icon; native uses white icon on pill (not checked against pink). | S |
| H-components (H1) | partly | components/glass/* | Primary/secondary button, chip, tags, rail button, checkbox/switch, sheet, toast exist in some form. Missing: Poster card 2:3, Episode tile, text-link component (Home has local FooterLink, Home.tsx:179). Focus ring 3 px #8fd0ff not checked. Toast: design 4 s (8 s with action, Undo); native 6 s, no action (state/AppContext.tsx:42). | M |
| H-a11y (H2) | partly | components/glass/a11y.ts, __tests__/a11yAudit.test.ts | Reduce Motion / Reduce Transparency hooks exist (`useGlassA11y`). Missing: hero auto-advance 6 s / dots (no carousel), skeleton, For You instant cut, sub-tab arrow-key focus order. Up-next "Play next" without auto-play under Reduce Motion: exists via `upNextPlan(..., reduceMotion, ...)` (Player.tsx:130). | M |
| G-tabhome (tablet 834) | no | native/app.json `ios.supportsTablet: false` | No tablet layout: Home column is capped at `appMaxWidth = 480` (theme/tokens.ts:17, Home.tsx:189). Design: 4-up shelves, hero side by side, tab bar kept. | M |
| G-tabplayer (tablet 834) | no | Player.tsx | Player is full-bleed; design centres the 9:16 video with side panels. | M |
| A-splash (A1) | partly | native/app.json `expo-splash-screen` plugin | Native splash configured (bg #0d0b12, `assets/images/splash-icon.png`). Whether that PNG is the DramaClips L3 logo: belief: check. Design adds "AI-generated fictional stories" line. | S |
| A-firstrun (A2) | no | — | No first-run sheet (Welcome, Language, Captions, Start watching / Skip). | S |
| A-loaderror (A3) | partly | screens/Simple.tsx:66-79 | `CatalogError` with Try again exists. Different copy ("We couldn't load the episodes." vs board "We couldn't load the app") and no DramaClips logo; no "saved offline" episodes (catalog is bundled, so offline-load path is belief: check). | S |
| A-skeleton (A4) | no | screens/Simple.tsx:67 | While loading, `CatalogError(null)` renders an empty View labelled "Loading". No skeleton blocks. | S |
| B-homefirst (B1) | partly | screens/Home.tsx:91, 54 | Continue card hidden when nothing watched (ok); CTA "Watch episode 1" style label via `home_cta_watch_n`. Missing: "Swipe up for the next episode." hint, "Thriller · Free" meta, Trending shelf, new top bar. | S |
| B-genre (B2) | no | — | No genre result list (rows: poster, "6 episodes", tagline, "New episode", "Browse all categories", Newest sort). | S |
| B-searchrecent (B3) | no | — | No recent searches (my grep for `recent` in src/ non-test did not match), no "Browse genres" section. | S |
| B-searchnone (B4) | partly | screens/Browse.tsx:28-33 | Empty result block exists (`browse_empty_title/body`, Clear). Board: "No results for “romance”" + Browse categories. Unreachable today (search hidden). | S |
| B-detailsoon (B5) | no | — | Detail of a coming-soon-only series (grey art, "future series", "Episode 1 arrives [DATE]", Remind me, Add to My List, tile grid). Needs multi-series + reminders. | S |
| C-playing (C1) | partly | screens/Player.tsx:188-197, core/playerUi.ts:5 | Auto-hide exists: AUTO_HIDE_MS = 3500 (design 3 s). AI chip stays. | S |
| C-paused (C2) | partly | screens/Player.tsx:300-312 | Paused shows dock (play, mute, CC, next) + rail. Missing: −10/+10 skip buttons, speed "1.0x" top, Captions + More rail items, title/meta block "Thriller · Episode 2 of 6", "0:28 / 1:09" time label format (seekbar has value text). | M |
| C-buffering (C3) | partly | screens/Player.tsx:252-253 | ActivityIndicator with label `player_loading_video`. Missing: top title "EP 3 · The Key"; static ring under Reduce Motion (ActivityIndicator always spins: belief: check). | S |
| C-error (C4) | partly | screens/Player.tsx:229-236 | Title, body, Try again, Back to episodes exist. Missing: "Report this problem" link. | S |
| C-upnext (C5) | partly | screens/Player.tsx:294-299, 377-428; core/playerUi.ts:6, 45 | Countdown card exists. Different: 3 s (`UP_NEXT_MS = 3000`) vs design 5 s; cancel label "Stay here" vs "Cancel"; title "Up next: {title}" vs "UP NEXT / Episode 3 · The Key / Starts in 5 s" with ring "5". Reduce Motion no-auto-play rule exists. | S |
| C-endcard (C6) | partly | screens/Simple.tsx:49-63 | EndScreen exists (title, body, AI line, Watch again, Back). Different: "You’re all caught up", "ROOM 12 · EPISODE 3 OF 6", "Episode 4 · [DATE]" + Remind me, "Watch again from Episode 1". Follow button from NOTES nC not drawn on board. | S |
| C-eprange (C7) | no | — | No range tabs (1–25 / 26–50 / 51–60) for >25 episodes. Illustrative (60-episode future series). | S |
| C-report (C8) | partly | screens/ReportSheet.tsx:9-34, core/report.ts:4 | Sheet with 4 reasons + mailto + fallback text exists. Different reasons (native: Offensive or harmful / Looks like a real person / Copyright / Other; board: Offensive or harmful content / Looks like a real person / Video, sound or captions problem / Something else). Missing: "Details (optional)" field, "Send report by email" button (native sends on reason tap), Copy button for the address (no clipboard dep, section 5). REPORT_EMAIL is `report@example.invalid`. | S |
| C-share (C9) | partly | screens/Player.tsx:215 | RN `Share.share({message})` with fixed text. Missing: episode-specific card ("ROOM 12 · Episode 2 / Say Your Side"), `[APP URL]/e/2` link, Copy link fallback, "Link copied" toast. | S |
| C-speedcc (C10) | no | — | No speed picker (0.75/1.0/1.25/1.5x) and no caption-language picker; CC is an on/off toggle (Player.tsx:308-309). | S |
| D-listempty (D1) | partly | screens/tabs/Library.tsx:80-87 | Empty card exists ("Nothing here yet", "Browse episodes"). Board: "Nothing saved yet" / "Tap My List on a series to keep it here." / "Browse series", under segments. | S |
| D-liked (D2) | partly | screens/tabs/Library.tsx:69-79 | Liked episodes listed as a section. Missing: Liked segment, "ROOM 12" subtitle, poster thumbs. | S |
| D-history (D3) | no | — | No History list ("TODAY", "stopped at 0:19 of 1:09", "Watched", Clear history). Store keeps progress per episode but no watch timestamps (core/types.ts:47-60). | M |
| D-settings (D4) | partly | screens/tabs/Settings.tsx:10-45 | Has captions on/off, muted, auto-hide, auto-advance, haptics, About. Missing: caption size Small/Medium/Large + preview line, caption language, app language, default speed, "Reduce motion follows your phone's setting" note. `Settings` type is only `{muted, captions}` (core/types.ts:47). | M |
| D-privacy (D5) | partly | screens/Simple.tsx:28-46 | Legal page exists with placeholder banner and long native `privacy_body`. Board: short plain-language bullets, "Your controls", full-policy [LINK], Last updated [DATE]. | S |
| D-terms (D6) | partly | screens/Simple.tsx:28-46 | Same Legal component; board text differs (plain-words bullets, [LINK], [DATE]). | S |
| D-about (D7) | no | — | No About AI content page (canonical disclosure + "Our rules" + Report link). Settings shows `settings_about_body` ("ROOM 12 is a working title…") + `ai_footer` (Settings.tsx:28-31). | S |
| D-reset (D8) | partly | screens/tabs/Profile.tsx:97-104 | Reset sheet with "Also clear my likes and My List" (off by default) exists. Different: title "Reset progress" vs "Reset data on this device?", body mentions sign-in details, buttons "Clear"/"Cancel" vs "Reset this device"/"Cancel"; board text also lists history and reminders. | S |

## 3. Cross-cutting gaps

- **Tab bar.** Free mode needs exactly Home / For You / My List / Me. Today `Tab = "home" | "library" | "profile"` (core/nav.ts:10), labels `tab_home/library/profile` = Home / Library / Profile (data/copy.json), and no For You screen exists. Tab bar is hidden on every non-home screen (Root.tsx:91); the For You feed is full-screen video with the tab bar visible on the board, which the current `showTabs` rule does not cover.
- **Home sub-tabs.** No Popular/New/Ranking/Categories control: my grep for `Popular|Ranking` in native/src/screens did not match. `GlassSegmented` exists but the board shows text tabs with underline, 44 pt.
- **Multi-series state.** `core/home.ts:40` `seriesStateOf` maps AppState v1 to the FIRST series only and reads an optional `state.series[id]` that "is not written by the store yet" (core/home.ts:23, 36-38). `myList` is a boolean, `likes` are bare episode numbers, nav events have no series id, `catalog` in context is series 0 only. Every screen reads `catalog` (single series), none reads `fullCatalog`.
- **Search.** Two search implementations: `core/browse.ts:28` `filterSeries` (title, tagline, genres; used by Browse.tsx) and `core/home.ts:135` `search` (title, tags, genres; unused). Neither searches episode titles, but the Search board's example result is an episode ("Episode 3 · The Key"). No recent-search storage.
- **Reminders (device-only).** None: my grep for `Notifications|scheduleNotification|remind` (case-insensitive) in src/ non-test matched only comments/types in core/types.ts:4 and core/home.ts:14, 92, 108. `expo-notifications` is not in package.json and not in node_modules (ls). Catalog has no `releaseDate` on episodes 4-6, so `home.ts` produces no coming-soon items. Boards needing it: New, Series-detail, B-detailsoon, C-endcard, Me ("1 set"), D-privacy/D-reset text.
- **Fonts.** `expo-font` 58.0.12 is present in node_modules only as a dependency of `expo` (node_modules/expo/package.json:231 `"expo-font": "~58.0.12"`); it is NOT a direct dependency in native/package.json. No `useFonts`, no `expo-font` config plugin in app.json. TTFs in native/assets/fonts/ are unreferenced. Note Spec board / NOTES nspec say "ship with the system font" while owner decision 4 says bundle Outfit + DM Sans (section 4).
- **Tablet layouts.** `ios.supportsTablet: false`, `orientation: portrait` (native/app.json), content capped at `appMaxWidth = 480`. No breakpoint logic: my grep for `isTablet|supportsTablet|breakpoint` in src/ did not match.
- **Branding.** Home header and any `LogoLockup` use the ROOM 12 door mark with accessibility label "ROOM 12" (components/brand/Logo.tsx:14, 34); NOTES "note brand" says app-brand spots must show DramaClips L3. app.json slug/scheme/bundle id still `room-12`/`room12`/`com.example.room12.dev`. `settings_about_body` still says "ROOM 12 is a working title".
- **Poster cards / images.** No 2:3 poster card component; images use RN `Image` (`expo-image` not installed). Only 3 episode posters exist (no series poster file check: belief: check).
- **Speed and captions language.** No playback-rate code anywhere; captions are a single English .vtt per episode (catalog).
- **History.** No per-episode watched timestamps in AppState, so "TODAY" grouping on D-history has no data source today.
- **Toasts.** 6 s fixed, no action button (Undo) (state/AppContext.tsx:38-43) vs H1 4 s / 8 s with action.

## 4. Copy conflicts

Design copy source checked: `docs/app/design/copy.json` (100 keys) vs `native/src/data/copy.json` (183 keys), plus COPY.md.

Boards vs current strings:
| Where | Board says | Today (native copy.json key = value) |
|---|---|---|
| Tabs | Home / For You / My List / Me | tab_library = "Library", tab_profile = "Profile"; no For You key |
| Library title | My List | library_title = "Library" |
| Profile title / guest | Me / "Guest on this device" | profile_title = "Profile", profile_guest = "Guest" |
| Empty list | "Nothing saved yet" / "Tap My List on a series to keep it here." / "Browse series" | library_empty_title = "Nothing here yet", library_empty_body_free = "Episodes you start watching will show up here.", library_empty_cta = "Browse episodes" |
| Catalog error | "We couldn’t load the app" / "Check your connection." | error_catalog_title = "We couldn't load the episodes.", error_catalog_body = "Check your connection and try again. Episodes need an internet connection." (design copy.json body = "Check your connection and try again.") |
| Up-next | "Starts in 5 s", "Play now", "Cancel" | player_up_next_in_still = "Starts in 3 seconds", player_up_next_cancel = "Stay here" |
| End card | "You’re all caught up", "Watch again from Episode 1" | end_title = "That's the end, for now", end_watch_again = "Watch episode 1 again" (design copy.json identical to native here, so the board conflicts with BOTH copy files) |
| Report reasons | "Offensive or harmful content", "Video, sound or captions problem", "Something else", "Send report by email", "No mail app? Write to [REPORT EMAIL]" + Copy | report_reason_offensive = "Offensive or harmful", report_reason_copyright = "Copyright", report_reason_other = "Other"; report_fallback = "No mail app? Write to {address} and say which series and episode, and why." |
| Reset sheet | "Reset data on this device?", "This clears your watch progress, history, reminders and settings…", "Reset this device" | home_reset_demo_free = "Reset progress", home_reset_confirm_free = "Clear your watch progress and sign-in details (name and email) on this device?", home_reset_confirm_yes = "Clear" |
| Me row | "Reset data on this device" | profile_reset_free = "Reset progress" |
| Search field | "Search series and episodes" (label) / "Search “The Key”" (Home placeholder) | browse_search_label = "Search series", browse_search_placeholder = "Title, genre or keyword" |
| Age note | "Suggested for ages 16+" (Me), terms "Suggested for ages 16 and up. No age rating has been reviewed yet." | native age_note matches terms; design copy.json age_note = "For ages 16 and up." (design copy.json conflicts with the board) |
| AI disclosure (D-about) | "A fictional story. Images, video and voices are AI-generated." | native ai_footer = "This is a fictional story. The images, video and voices are AI-generated. Who or what wrote the script and music is not yet confirmed."; design copy.json ai_footer = "This is a fictional story. All characters, voices and images are AI-generated." Three different versions; NOTES n10/nD call it "canonical disclosure from copy.json" but the two copy.json files disagree. |
| Settings about | — | settings_about_body = "ROOM 12 is a working title…" contradicts the DramaClips brand decision |
| Report link label | "Report this problem" (C-error), "Report a problem" (Me, detail), "More: report" (H2) | report_open = "Report this episode", report_btn = "Report" |

Design copy.json vs native copy.json (same key, different value): age_note, ai_footer, error_catalog_body, error_video_body, home_reset_confirm, legal_back ("Back to home" vs "Back"), player_loading ("Loading…" vs "Loading"), privacy_body, toast_storage_blocked ("browser" vs "device"). Keys only in design copy.json include app_name, build_notice_body/title, demo_badge, ep_row_aria_locked/playable (from `diff` of sorted keys).

Design-internal conflicts:
- My List segments: NOTES n12 = Following / History / Reminders; NOTES nD and boards My-list, D-liked, D-history, D-listempty = Following / Liked / History.
- Fonts: Spec board + NOTES nspec "ship with the system font (SF Pro / Roboto)" vs FREE_MODE_BUILD owner decision 4 "bundle Outfit + DM Sans".
- Spec board app-brand note still says "Placeholder until the owner picks a name and logo", superseded by DramaClips decision.
- Player rail: board 08 has 6 items (Like, My List, Episodes, Share, Captions, More); G-tabplayer has 5 (no More); For You has 4.
- COPY.md header still "ROOM 12 app copy (Stage 1)" and says "Honest about the demo: say 'Demo'"; the free launch copy (`*_free` keys) drops "demo".

## 5. Risks

Dependencies checked in native/package.json: @react-native-async-storage/async-storage, expo, expo-asset, expo-blur, expo-constants, expo-glass-effect, expo-haptics, expo-linear-gradient, expo-linking, expo-router, expo-splash-screen, expo-status-bar, expo-system-ui, expo-video, react, react-native, react-native-gesture-handler, react-native-reanimated, react-native-safe-area-context, react-native-screens, react-native-svg, react-native-worklets (dev: jest-expo, jest, typescript, @types/*).

Not installed (ls node_modules, grep package.json), would be needed by some boards:
- `expo-font`: transitive only (via expo ~58.0.12); not a direct dep, no config plugin. Owner decision allows adding it.
- `expo-notifications`: absent. Needed for device-only Remind me (New, Series-detail, end card, Me). Also needs iOS permission prompt and Android channel; behaviour in Expo Go vs dev build not verified (belief: check).
- `expo-clipboard`: absent. Needed for "Copy" on C-report and "Copy link" on C-share. RN 0.88 still exposes a deprecated `Clipboard` getter that warns it "has been extracted from react-native core and will be removed" (node_modules/react-native/index.js:243-246); `@react-native-clipboard/clipboard` is not installed.
- `expo-localization`: absent. Only relevant if App language follows the device.
- `expo-sharing`: absent; RN `Share` is used today and covers text/URL share.
- `expo-image`, `@shopify/flash-list`, `react-native-pager-view`: absent. Not strictly needed (FlatList / ScrollView paging exist in RN) but relevant for poster-heavy shelves, the hero carousel and the For You vertical pager.

Other risks:
- Nav model: all screens are one if/else in Root with a pure reducer and no series id; For You (full-screen with tab bar), Search, About, sub-tabs and multi-series detail all need new Screen/Tab variants. nav.test.ts (138 lines) and flowContract tests pin current behaviour.
- `core/home.ts` is tested (home.test.ts) and contract-shared with web (`shared/contract/home.cases.json`) but has zero UI consumers; Home today runs on homeView/browse, so there are two parallel selector layers.
- State migration: AppState v1 (`myList: boolean`, likes as episode numbers, no history timestamps, settings `{muted, captions}` only) cannot hold Following lists, History, reminders, caption size/language or default speed without a schema change; `sync.ts` (498 lines) and stateRobust tests depend on the v1 shape.
- Catalog data gaps the boards rely on: no `releaseDate` on eps 4-6, no synopsis, no `badges` (Hot/New), `shelves/featured/ranking` empty, only one genre. Several boards will render empty or fall back.
- Two `copy.json` files disagree (section 4); the "canonical" AI disclosure is ambiguous.
- Tablet: enabling `supportsTablet` changes the iOS build target; untested on native.
- Liquid Glass: design boards are flat Drama-pop surfaces (no glass); current components are glass-first. Visual mismatch not measured (belief: check).
- REPORT_EMAIL is `report@example.invalid` (core/report.ts:4); owner decision 7 open.
