# QA: native app, free mode (functional + accessibility)

Date: 2026-12-06 · Branch `free-launch-mode` · Tester: QA agent (code review only, read-only on code)
Contract: `docs/app/design/FREE_MODE_SPEC.md` (sections 1, 2, 4), ADR-010 decision 3.2. Artifact: `native/src/**` (screens registered in `native/src/screens/Root.tsx`).

**Method.** No device or Expo Go was available, so every result comes from reading the code, the pure helpers and the tests. **PASS** means the code does what the criterion asks (with a file:line or a test as evidence). **FAIL** means the code clearly does not. **NEEDS-DEVICE** means the code looks right (or cannot be judged) but only a real phone can settle it.

**Automated checks (run once):** `npx tsc --noEmit`: exit 0. `npx jest --maxWorkers=2`: **55 suites, 781 tests, all passed** (2.9 s).

**Static sweeps done:**
- Every literal `t("…")` key in `native/src` (tests excluded) exists in `data/copy.json`. The only miss is the `report_reason_` prefix, which is a deliberate concatenation (`ReportSheet.tsx:28`), and all 5 resulting keys exist. Dynamic keys (`HOME_SUB_LABEL_KEYS`, `SEGMENT_KEYS`, `privacy_b1..5`, `terms_b1..5`, `search_ep_meta`, the navStack toast keys) were checked one by one and all exist. If a key were missing, `t()` would show the raw key (`data/copy.ts:7`), so this sweep matters.
- No copy value and no catalog value contains bracket text (`[A-Z…]`).
- Money and account UI: `Paywall` is rendered only when `moneyOn(...)` is true (`Root.tsx:175`). `AuthScreen` is guarded by `accountsEnabled()` (`Root.tsx:84`), and so is the reducer (`navStack.ts:114`). Me states "No account, wallet or money rows" (`Me.tsx:86`), and no such row is built (`Me.tsx:41-57`).

## Totals

| Result | Count |
|---|---|
| PASS | 174 (3 of them also marked "NEEDS-DEVICE" for feel or OS behaviour) |
| FAIL | 20 rows = 16 distinct issues (1 Blocker, 7 Should-fix incl. the known report-address gate, 8 Nice-to-have) |
| NEEDS-DEVICE | 10 |

---

## 0. Global rules (spec 1.1, section 2 shared rules)

| Criterion | Result | Evidence |
|---|---|---|
| 4 tabs Home · For You · My List · Me, no Rewards | PASS | `navStack.ts:10-11`, `Root.tsx:105`, `GlassTabBar shellTabItems` |
| Tab bar shown on tab roots + Search only; hidden on Player, Series, Genre, D-* pages | PASS | `navStack.ts:104`; test `navStack.test.ts` "showTabBar: tab roots and Search only" |
| Active tab marked by more than colour (selected state) | PASS | `GlassTabBar.tsx:40-42` role `tab` + `selected` |
| Tab target ≥ 44 × 49 | PASS | `GlassTabBar.tsx:46` minHeight 49, minWidth 44 |
| Re-tap active tab pops to root, keeps Home sub-tab, scrolls to top | PASS | `navStack.ts:169-172`; tests "re-tapping the active tab…" |
| Re-tap scroll-to-top reaches every tab root | PASS | Popular `Popular.tsx:41`, New `NewTab.tsx:121`, Ranking/Categories `useScrollTop`, MyList `MyList.tsx:72`, For You resets to item 1 `ForYou.tsx:96` |
| Every pushed screen has a 44 pt Back button | FAIL | Missing in the Player **error** state: that branch renders no top bar (`Player.tsx:285-305`). Other screens have one: Genre `Genre.tsx:104`, Series `SeriesDetail.tsx:118`, MePage `Simple.tsx:47`, Player `Player.tsx:320`, Search Cancel `Search.tsx:177` |
| Android back = Back (sheet, then pushed screen, then Home, then exit) | PASS | `Root.tsx:147-150` + `navStack.ts:227-237`; sheets are RN `Modal` with `onRequestClose` (`GlassSheet.tsx:46`); test "back order…" |
| iOS edge-swipe back | PASS (logic) / NEEDS-DEVICE (feel) | `StackView.tsx:37-41,113-128`; `stackView.test.ts`; seek scrubbing blocks it (`Player.tsx:362`) |
| AI chip "AI" on every poster card, bottom-left, always | PASS | `PosterCard.tsx:46` (no prop can hide it); row thumbnails: Genre `:119`, Ranking chart `:56`, Search `:98`, MyList `:28` (always `ai`), New `:103`, Episodes sheet `:102` |
| AI chip on every *poster-like thumbnail* | FAIL (nice-to-have) | No chip on: the Ranking episode-row thumbnails (`Ranking.tsx:79-81`), the For You series-card thumbnail (`ForYou.tsx` EpisodeChrome `styles.thumb`), the Up-next poster (`UpNext.tsx:141`, though that overlay has its own AI chip) |
| Poster card is one link; name = title (+ tag) | PASS | `PosterCard.tsx:31-33` `posterName` |
| Targets ≥ 44 pt | PASS | `hit.min 44` / `MIN_TOUCH 44` used throughout; hero dots 44 × 28 (`Popular.tsx:139`); rail 64 × 60 (`Player.tsx:573`); episode tiles 56 (`TileGrid.tsx:15`); static audit test `a11yAudit.test.ts` "none is missing a role or label" |
| Sheets: modal, labelled title, 44 pt Close, focus to title on open | PASS | `DcSheet.tsx:31,43-56`; `GlassSheet.tsx:46-52` (`accessibilityViewIsModal`, `onAccessibilityEscape`) |
| Sheets: focus returns to the opener on close | FAIL (should-fix) | `DcSheet` supports `returnFocusRef` (`DcSheet.tsx:35`), but **no screen passes it** (grep finds no use in `screens/`), so screen-reader focus is lost when a sheet closes |
| Sheet scrim `rgba(0,0,0,.66)` | FAIL (nice-to-have) | `GlassSheet.tsx:49` uses 0.5 (or 0.3 for liquid glass) |
| Toasts: `role=status`-equivalent, never cover the tab bar | PASS | spoken via `announceForAccessibility` (`AppContext.tsx:84`); drawn at the top (`components/ui.tsx:41`) |
| Toast duration 4 s (8 s with an action) | FAIL (nice-to-have) | `components/ui.tsx:9` `TOAST_MS = 5000` (8 s with an action is correct) |
| Reduce Motion: stack push/pop cross-fade 150 ms, no slide | PASS | `StackView.tsx:28-33`; `stackView.test.ts` |
| Reduce Motion: sheets cross-fade 150 ms | PASS (variant) | `GlassSheet.tsx:28` uses `motionDuration(..., reduceMotion)`, so there is no slide; it is an instant cut rather than a 150 ms fade, which still meets the rule's intent |
| Reduce Motion: press scale off | PASS | `pressScale(pressed, reduceMotion)`; test `a11yAudit` "press-scale transforms are guarded" |
| Section labels stored sentence case, uppercased by style | PASS | `Search.tsx:84`, `UpNext.tsx:143`, `EndCard.tsx:95`, `MyList.tsx:172` |
| Dynamic Type: no font scaling disabled; cap 200 % | PASS | `MAX_FONT_MULTIPLIER = 2` (`theme/glass.ts:93`); test `a11yAudit` "nothing turns font scaling off" |
| AX3: shelves become 2-up, titles wrap, no clipped text | NEEDS-DEVICE | `shelfColumns(width, fontScale)` used in Popular/New/Categories/Search; layout must be seen |
| Fonts Outfit + DM Sans bundled | PASS | `fonts.test.ts` |
| No raw copy key / bracket text anywhere | PASS | key sweep and bracket sweep above |

## 1. A-splash (2.1)

| Criterion | Result | Evidence |
|---|---|---|
| Logo + line "AI-generated fictional stories" | FAIL (should-fix) | No in-app splash exists. `splash_line` is never used in `native/src`. Native shows only the Expo splash image (`app.json` `expo-splash-screen`, `_layout.tsx:24,35`), then the skeleton. The line is missing unless the PNG has it baked in |
| Leaves within 1 s of catalog ready | PASS | `_layout.tsx:35` hides the splash when ready; the catalog is bundled (`AppContext.tsx:98`) |
| No animation with Reduce Motion | PASS | static image |

## 2. A-firstrun (2.2)

| Criterion | Result | Evidence |
|---|---|---|
| Appears only on first launch, after Home renders | PASS | `Root.tsx:153-156` (`firstRunPending` from `firstRunDone`, `AppContext.tsx:105`) |
| Never asks for email, sign-up or permissions | PASS | `FirstRunSheet.tsx:35-47` (line, captions switch, 2 buttons only) |
| Start saves captions + language and sets firstRunDone; Skip sets firstRunDone only | PASS | `FirstRunSheet.tsx:21-33`; `me.test.ts` |
| Both buttons land on Home with the sheet gone | PASS | `FirstRunSheet.tsx:31` closes the sheet; Home stays underneath |
| Second launch does not show it | PASS | persisted `firstRunDone`; reset keeps it (`ResetSheet.tsx:18`) |
| Language group hidden with English only; no "[LANGUAGE 2]" | PASS | `FirstRunSheet.tsx:18-19,38` |
| Dialog labelled "Welcome", focus on heading; switch role; buttons ≥ 44 | PASS | DcSheet title (`DcSheet.tsx:43`), `SwitchRow` role `switch`, `PillButton` 52 pt (`Simple.tsx:119`) |

## 3. A-loaderror (2.3)

| Criterion | Result | Evidence |
|---|---|---|
| Exact strings, logo, alert role | PASS | `LoadError.tsx:40-44`; copy `loaderror_title`/`loaderror_line` match the spec |
| Try again retries without a reload; focus moves to it; described by heading + line | PASS | `AppContext.tsx:116` (retry re-runs the boot); `LoadError.tsx:24-28,46` |
| Shows with network blocked on first launch | PASS (n/a) | The catalog is **bundled** (`AppContext.tsx:10,98`), so the network cannot cause this screen. It appears only if the bundled catalog fails validation. Note: in that case Retry fails the same way every time |
| Raw error text never shown | PASS | `LoadError.tsx:15` |

## 4. Home > Popular (2.4)

| Criterion | Result | Evidence |
|---|---|---|
| Header: logo + search field link "Search", name "Search series and episodes" | PASS | `HomeTab.tsx:37-46` |
| Sub-tabs Popular/New/(Ranking)/Categories; tab role + selected | PASS | `HomeTab.tsx:49`, `SubTabs.tsx:20,43` |
| One hero slide per released episode (1 series) | PASS | `core/home heroSlides` → `popularLogic.heroView`; `popular.test.ts`, `home.test.ts` |
| Hero key art has real, descriptive alt text | FAIL (should-fix) | The image's name is the region label "Featured, slide 1 of 3" (`Popular.tsx:156`), not a description of the art |
| "AI-generated" chip on every slide | PASS | `Popular.tsx:158` |
| CTA follows the 3 rules (Play / Continue / Watch again from Episode 1) | PASS | `popularLogic.ts heroCtaLabel`; `popular.test.ts` |
| CTA opens the Player directly | PASS | `Popular.tsx:70` dispatches `open` |
| Meta "Thriller · Free" | PASS | `popularLogic.heroMeta` |
| Auto-advance 6 s; never with Reduce Motion or a screen reader; pauses on touch/focus | PASS | `Popular.tsx:110-120,126,130`; `popularLogic.heroAutoAdvance` |
| Dots named "Slide N, episode N[, current]" | PASS | `popularLogic.heroDotLabel`, `Popular.tsx:137` |
| Tip "Swipe up for the next episode." only after first run, dismiss forever | PASS | `popularLogic.showTip`, `Popular.tsx:68,92` |
| Continue shelf only with progress; empty shelves never render | PASS | `popularLogic.popularView` (only non-empty shelves are pushed) |
| New releases: "EP 3 · The Key", "New" tag only within 30 days | PASS | `popularLogic.releaseCards`, `core/home newReleases` |
| No counts other than catalog counts | PASS | no view/like counts anywhere in the Popular code |
| 0 series → "No series yet." | PASS | `Popular.tsx:58-63` |
| Skeleton announces "Loading" once; no shimmer with Reduce Motion | PASS (logic) / NEEDS-DEVICE | `LoadError.tsx:29-34` uses `Skeleton announce`; the boot skeleton is the one users actually see (Popular's own loading branch is unreachable because AppProvider waits for the catalog) |
| "See all" only when a shelf overflows | PASS | `popularLogic.overflows` |

## 5. Home > New (2.5)

| Criterion | Result | Evidence |
|---|---|---|
| Exactly the unreleased episodes, in episode order | PASS | `core/home comingSoon`; `newTab.test.ts` |
| Missing date reads "Date to be announced" | PASS | `NewTab.tsx:42-43` |
| Reminder toggle labels and names (Remind me / Reminder set) with pressed state | PASS | `NewTab.tsx:81-86`, `ToggleButton` role `togglebutton`; `useReminderToggle` |
| Toggle persists across a restart; Me count matches | PASS | stored in `state.reminders`; Me uses `state.reminders.length` (`Me.tsx:47`); `remindPlan.test.ts` |
| Notification permission asked only at the first tap | NEEDS-DEVICE | `state/useReminder` + `remindPlan.ts` |
| New releases card shows its poster | FAIL (should-fix) | `NewTab.tsx:101` passes `{ uri: item.poster }`, where `poster` is a bundle path such as `media/ep1.jpg`. Every other screen resolves it with `posterSource`/`artOf`, so **on New the release cards show a blank grey box** |
| Release card name includes "EP 3 · The Key, ROOM 12" (+ New) | PASS | `NewTab.tsx:50-51` |
| Empty sections hidden; both empty → "No series yet." | PASS | `NewTab.tsx:128-142` |

## 6. Home > Ranking (2.6)

| Criterion | Result | Evidence |
|---|---|---|
| Sub-tab hidden while `ranking[]` is empty (today) | PASS | `HomeTab.tsx:30-31` `homeTabs`; the catalog has `"ranking": []` |
| No period control, scores or views | PASS | `Ranking.tsx` (none drawn) |
| Rank numbers follow `ranking[]` order; row name "Rank 1, …" | PASS | `rankingModel`, `categories.test.ts` |
| Episode rows in number order open the Player | PASS | `Ranking.tsx:34,77` |
| Not reachable today, so it cannot be seen | NEEDS-DEVICE | needs a catalog with `ranking` set to view it |

## 7. Home > Categories (2.7)

| Criterion | Result | Evidence |
|---|---|---|
| Chips "All" + catalog genres; filter in place; count updates | PASS | `Categories.tsx` `genreChips`, `view.count`; `categories.test.ts` |
| Selection visible without colour (check icon) | PASS | `ChipButton` check icon when selected |
| Each chip ≥ 44 pt | PASS | `ChipButton` minHeight `MIN_TOUCH` |
| Sort Newest / A–Z | PASS | `sortChips`, `core/home categoriesView` |
| Grid meta "Thriller · 6 eps"; AI chip on cards | PASS | `gridMeta`, `PosterCard` |
| Genre tile → B-genre | PASS | `Categories.tsx` tile `push genre` |
| Count is a polite live region | PASS | `accessibilityLiveRegion="polite"` |

## 8. B-genre (2.8)

| Criterion | Result | Evidence |
|---|---|---|
| Back "Back to categories", h1 genre, sort button "Sort: Newest. Change sort" | PASS | `Genre.tsx:104-114`, `sortButtonLabel` |
| Rows only real catalog series of the genre; AI chip | PASS | `genreModel` → `genreList`; `Genre.tsx:119` |
| "New episode" tag absent without a qualifying date | PASS | `core/home genreList` 30-day rule; `categories.test.ts` |
| "Browse all categories" → Home > Categories | PASS | `Genre.tsx:62-65` `browseAllEvents` |
| Back label correct when opened from Search ("Browse genres") | FAIL (nice-to-have) | It still says "Back to categories" (`Genre.tsx:58`) although Back returns to Search |

## 9. Search (2.9)

| Criterion | Result | Evidence |
|---|---|---|
| Field label, placeholder, Clear button, Cancel 44 pt | PASS | `Search.tsx:150-180` |
| Focus starts in the field | PASS | `autoFocus` (`Search.tsx:153`) |
| "key" returns Episode 3 "The Key" with a bold + underlined match | PASS | `searchScreen.test.ts:26`; `HIT_STYLE` |
| "romance" shows the no-results state + "Browse categories" | PASS | `searchView` → `none` (`Search.tsx:221-229`); no catalog field contains "romance" |
| Count status debounced 500 ms, announced | PASS | `Search.tsx:130-134` |
| Recent saved on open/submit only, max 10, survives restart, Clear clears | PASS | `Search.tsx:136-138,189`; `deviceActions.test.ts` |
| Recent row remove button "Remove {q} from recent" | PASS | `Search.tsx:201` |
| Browse genres chips → B-genre | PASS | `Search.tsx:213` |
| Cancel returns to the previous screen | PASS | `Search.tsx:177` dispatches `back` |
| Cancel returns focus to the Home search field | FAIL (nice-to-have) | `HomeTab.tsx` has no ref or `setAccessibilityFocus` on the field |
| Tab bar hidden while the keyboard is up | NEEDS-DEVICE | no keyboard handling (`navStack.ts:104` shows it on Search); on Android the bar may ride above the keyboard |

## 10. For You (2.10)

| Criterion | Result | Evidence |
|---|---|---|
| AI chip visible on every item, including the end item | PASS | `ForYou.tsx:137` (always in the top bar); end item `view.ai` |
| Text over video sits on a scrim | PASS | `styles.top` `scrimTop`, `scrimBottom`, `chipBtn` `scrimChip` |
| Rail Like / My List / Episodes with labels, no counts; Share hidden on native | PASS | `ForYou.tsx:171-174` |
| Next/previous work without a swipe (screen-reader actions) | PASS | `ForYou.tsx:131-132` `accessibilityActions`; `forYou.test.ts` |
| Series card → Series detail; pill → Player | PASS | `ForYou.tsx:117,148-149` |
| Leaving the tab pauses and releases the video | PASS | Root renders only the active tab's top screen (`Root.tsx:162-168`), so For You unmounts |
| Muted autoplay + Mute/Unmute | PASS | `ForYou.tsx:38,140` |
| Reduce Motion: instant cut between items | PASS | index change only, no animation (`ForYou.tsx:99-101`) |
| Swipe feel; no conflict with the edge-back pan | NEEDS-DEVICE | |

## 11. Series detail (2.11)

| Criterion | Result | Evidence |
|---|---|---|
| Back, AI chip on art, aiLabel chip, h1, meta "Thriller · 6 episodes · Free" | PASS | `SeriesDetail.tsx:18-21,111-125` |
| Key art descriptive alt | FAIL (should-fix) | `SeriesDetail.tsx:111` image is `accessible={false}` with no alt (same issue as the hero) |
| CTA follows the hero rule | PASS | `detail.test.ts`, `detailScreen.test.ts` |
| Synopsis absent while the catalog has none | PASS | `SeriesDetail.tsx:140` |
| Counts match the catalog ("3 of 6 out") | PASS | `SeriesDetail.tsx:31-33` |
| Tiles state status in their name | PASS | `TileGrid.tsx:26` `tileName`; `episodesSheet.test.ts` |
| Coming-soon tiles show the "coming soon" toast | PASS | `SeriesDetail.tsx:61-63,98` |
| Coming-soon-only state (Remind me primary, no Play) | PASS | `SeriesDetail.tsx:65,131` |
| Report opens the report sheet for this series | PASS | `SeriesDetail.tsx:151`, `Root.tsx:98-101` |
| Share hidden on native (no app URL) | PASS | `SeriesDetail.tsx:119` `canShareNative()` |

## 12. Player (2.12) incl. up-next and end card

| Criterion | Result | Evidence |
|---|---|---|
| AI chip visible in playing / chrome-hidden / paused / buffering | PASS | `Player.tsx:426` (phone, never fades), `:403` (tablet) |
| AI chip visible in up-next and caught-up | PASS | `UpNext.tsx:135`, `EndCard.tsx:116` |
| **AI chip visible in the error state** | **FAIL (blocker)** | The error branch (`Player.tsx:285-305`) returns early and renders no `AiChip`. The spec requires it "in all 7 states" |
| Error: no Back button | FAIL (should-fix) | same branch: no top bar. Only "Back to episodes" (opens a sheet) and system back can leave |
| Error: alert, "Try again" gets focus, hint = title | PASS | `Player.tsx:210-214,288-291` |
| Error: "Back to episodes" opens the sheet; "Report this problem" opens the report sheet | PASS | `Player.tsx:268,298` |
| Title "EP 2 · Say Your Side", spoken "Episode 2, Say Your Side" | PASS | `Player.tsx:308-309,324` |
| Speed button "1.0x", name "Playback speed, 1.0 times" → Playback sheet | PASS | `Player.tsx:326-327` |
| Rail order Like, My List, Episodes, (Share), Captions, More; More = "More: report" | PASS | `playerUi.railItems`, `Player.tsx:260-267` |
| Toggles keep constant labels; state through selected + filled icon | PASS | `Player.tsx:490-493` |
| Play/Pause name reflects the action | PASS | `Player.tsx:332` |
| Seek: adjustable, "Seek", value text "0:19 of 1:09", ±5 s actions | PASS | `Player.tsx:538-545` |
| Chrome hides after 3 s, opacity only, stays in the a11y tree | PASS | `Player.tsx:231-240`; `playerUi.test.ts` |
| Chrome never hides while focused, with a screen reader, or paused | PASS | `playerUi.chromeHeld`, `autoHideEnabled`, `controlsVisible` |
| Chrome-hidden: "Show controls" button + "Episode N progress" bar | PASS | `Player.tsx:386,390` |
| Paused: −10 / Play / +10 centre controls | PASS | `Player.tsx:333-341` |
| Buffering: "Loading video" status, static ring with Reduce Motion, "Loaded" bar, > 10 s → error | PASS | `Player.tsx:146-151,471-484` |
| Up-next only when the next episode is released; "Starts in 5 s" announced once | PASS | `playerUi.endOfEpisode`, `UpNext.tsx:122-128`; `endCard.test.ts` |
| No auto-play with Reduce Motion, screen reader, or setting off ("Play next") | PASS | `core/detail.ts:150-153`, `UpNext.tsx:98-100` |
| Cancel → stays at the end frame, paused | PASS | `Player.tsx:369` |
| Caught-up card: eyebrow, "You’re all caught up", next line / date TBA, Remind me, Watch again | PASS | `EndCard.tsx:44-57,95-109` |
| End card Back "Back to Home" | FAIL (nice-to-have) | `EndCard.tsx:112` + `Player.tsx:374` call `onBack()`, which pops one level (it can land on Series detail, not Home). The icon is an X, not a back chevron |
| Leaving the Player pauses, saves and releases | PASS | `Player.tsx:178-184` (unmount saves); the `useVideoPlayer` hook releases on unmount |
| Progress saved every 5 s, on pause and on hide | PASS | `Player.tsx:123-130,157,170`; `progress.test.ts` |
| Captions from .vtt, size from settings, independent of system text size | PASS | `Player.tsx:448-456`, `playerUi.captionText` |
| No "Unlock" UI anywhere | PASS | paywall guarded (`Root.tsx:175`); `navStack.test.ts` "off: … no paywall ever" |
| Tablet layout 9:16 centred | NEEDS-DEVICE | `playerUi.videoBox`, `Player.tsx:395-418` |
| Two "AI-generated" chips during up-next on phone (Player chip + overlay chip) | FAIL (nice-to-have) | `Player.tsx:426` and `UpNext.tsx:135` both render one |
| Swipe up = next episode; scrubbing feel | NEEDS-DEVICE | `Player.tsx:271-276` |

## 13. Episodes sheet (2.13)

| Criterion | Result | Evidence |
|---|---|---|
| Title = series, meta "Thriller · 3 of 6 episodes out", aiLabel, AI chip | PASS | `EpisodesSheet.tsx:49-56,96-106` |
| Tile count = catalog count; names include number, title and state | PASS | `episodesSheet.test.ts` |
| Playing tile marked (selected) + bars/pink + legend | PASS | `TileGrid.tsx:27`, `EpisodesSheet.tsx:63-65` |
| Range tabs only above 25 episodes; current range selected | PASS | `EpisodesSheet.tsx:29-30,109-111`; tests |
| Tile tap closes the sheet and plays; soon tile shows a toast, sheet stays | PASS | `navStack.ts:191,146` (sheet cleared), test "Episodes sheet tile…" |
| Close name "Close episodes" | FAIL (nice-to-have) | `DcSheet.tsx:39` always says "Close" |
| Tiles 60 × 60 pt | FAIL (nice-to-have) | `TileGrid.tsx:15` `TILE = 56` (still above 44, so no a11y impact) |

## 14. Report sheet (2.14)

| Criterion | Result | Evidence |
|---|---|---|
| Title "Report episode N" / "Report a problem" | PASS | `ReportSheet.tsx:23-26` |
| Radio group labelled "What’s wrong?"; 5 reasons (Q12 default) | PASS | `ReportSheet.tsx:28,81`; `report.test.ts` |
| Send opens mail with series, episode, reason; details only if typed | PASS | `ReportSheet.tsx:32-42`; `reportSheet.test.ts` |
| Copy copies the address, toast "Address copied" | PASS | `ReportSheet.tsx:44-49` |
| About link preselects "Looks like a real person" | PASS | `About.tsx:12-13`, `ReportSheet` `reason` |
| Report address is real | FAIL (release gate, known) | `core/report.ts:4` `report@example.invalid` (spec Q5: gate stays red until set) |
| Mail app opens | NEEDS-DEVICE | |

## 15. Share sheet (2.15)

| Criterion | Result | Evidence |
|---|---|---|
| No Share control when there is no shareable URL (native today) | PASS | `playerUi.ts:97-101`, `ForYou.tsx:174`, `SeriesDetail.tsx:119` |
| Sheet content / copy toast | NEEDS-DEVICE | unreachable until `NATIVE_APP_URL` is set |

## 16. Playback sheet (2.16)

| Criterion | Result | Evidence |
|---|---|---|
| Speed radios 0.75/1.0/1.25/1.5; Captions Off/English only | PASS | `PlaybackSheet.tsx:30-36` |
| Radio role + checked state | PASS | `RadioGroup.tsx:20,44` |
| Applies at once, saved, survives restart | PASS | settings in device state; Player reads them live (`Player.tsx:173-174`) |

## 17. My List (2.17)

| Criterion | Result | Evidence |
|---|---|---|
| Segments Following/Liked/History as tablist + tabs | PASS | `MyList.tsx:122`, `SegmentTabs.tsx:20,42` |
| Header action Edit/Done, Clear history, none on Liked | PASS | `myListLogic headerAction`; `myList.test.ts` |
| Following row → Series detail; Continue → Player; progress bar named | PASS | `MyList.tsx:136-150` |
| Edit mode remove → toast + Undo (8 s); Undo restores | PASS | `MyList.tsx:84-87,148`; `myList.test.ts` |
| Liked row → Player; "Unlike episode N", no pressed state | PASS | `MyList.tsx:156,164` |
| History grouped Today/Yesterday/date, % from real position/duration | PASS | `core/library historyGroups`; `librarySelectors.test.ts` |
| Empty states + "Browse series" → Home | PASS | `MyList.tsx:126-131` |
| Scroll kept per segment | PASS | `MyList.tsx:89-100` |
| AI chip on every row thumbnail | PASS | `MyList.tsx:139,158,176` |

## 18. Me (2.18)

| Criterion | Result | Evidence |
|---|---|---|
| Guest line, Preferences values match settings, reminders "N set"/"None" | PASS | `Me.tsx:26,41-47`; `me.test.ts` |
| Row names = text + value | PASS | `Me.tsx:71` `rowName` |
| Targets: prefs → Settings, About, Terms, Privacy, Report sheet, Reset sheet | PASS | `Me.tsx:53-64` |
| Language row hidden (English only) | PASS | `Me.tsx:46` |
| Footer "Version x · Suggested for ages 16+", fallback age only | PASS | `Me.tsx:23,31-35` |
| No money or account UI | PASS | `Me.tsx:86`, rows list |

## 19. Settings (2.19)

| Criterion | Result | Evidence |
|---|---|---|
| Back "Back to Me", h1 "Playback and captions" | PASS | `Simple.tsx:47`, `Settings.tsx:86` |
| Switches are role switch, label is the hit area | PASS | `SwitchRow.tsx:22` |
| Caption size radios + hidden preview | PASS | `Settings.tsx:89-95` |
| Caption language / Default speed → Playback sheet | PASS | `Settings.tsx:96,101` |
| Autoplay off stops up-next auto-play | PASS | `core/detail.ts:153` |
| Reduce motion note (no toggle) | PASS | `Settings.tsx:102-105` |
| Reminders section with remove (Q9) | PASS | `Settings.tsx:107-108` |

## 20. About (2.20), Terms (2.22), Privacy (2.21)

| Criterion | Result | Evidence |
|---|---|---|
| About text matches the spec exactly; AI chip; report link preselects the reason | PASS | `About.tsx:10-24`; copy values checked |
| About keeps the script/music authorship caveat (Q17 DEFAULT) | FAIL (should-fix) | Only 3 rules (`About.tsx:10`). `about_rule_authorship` is missing from copy (tracked in `FREE_MODE_BUILD.md:62`). Honesty statement missing |
| Terms 5 bullets verbatim; Privacy 5 bullets + controls | PASS | `Simple.tsx:20-26`; copy values checked |
| Placeholder legal banner kept | PASS | `Simple.tsx:101-103` |
| No bracket text; "Read the full…" / "Last updated" hidden | PASS | `Simple.tsx:17-18` |
| Reachable from Me and back to Me | PASS | `Me.tsx:54-55`, `MePage` Back |

## 21. Reset sheet (2.23)

| Criterion | Result | Evidence |
|---|---|---|
| Title, line, checkbox off by default, Reset / Cancel | PASS | `ResetSheet.tsx:31-36` |
| Unticked keeps likes + My List; ticked clears them; Cancel changes nothing | PASS | `ResetSheet.tsx:18-19`; `deviceActions.test.ts` |
| Toasts "Progress reset." / "Progress, likes and My List cleared." | PASS | `ResetSheet.tsx:17,28` |
| Scheduled reminder notifications cancelled; first run not shown again | PASS (logic) / NEEDS-DEVICE | `ResetSheet.tsx:13-14` (useReminderSync) |
| Checkbox label is the hit area; Cancel ≥ 44 | PASS | `Simple.tsx:131-146,119` |
| Destructive button red | FAIL (nice-to-have) | `Simple.tsx:120` uses pink `c.primary` (#ff3d81) + alert icon, not a red destructive colour |

## 22. Navigation flows end to end (ADR-010 3.2)

| Flow | Result | Evidence |
|---|---|---|
| Home → Search → episode → Player → Back → Search | PASS | `navStack.ts:133-148,235` |
| Home → Categories → Genre → Series → Player → Back × 3 → Categories | PASS | push/pop; `homeSub` kept |
| For You → pill → Player (on the For You stack) → Back → For You | PASS | test "open from a series on For You pushes on the For You stack" |
| My List → Continue → Player; tab switch keeps each stack | PASS | test "switching tabs keeps each tab's own stack" |
| Me → Settings → Playback sheet → close → Back → Me | PASS | |
| Player → Episodes sheet → tile → new episode replaces the player | PASS | `navStack.ts:141-147` |
| Android back on Me/For You/My List root → Home; on Home root → leaves the app | PASS | `navStack.ts:236-237`; test "back on another tab's root goes to Home…" |
| Stack depth capped (10) without losing the root | PASS | `navStack.ts:82,137` |
| Every screen reachable and leavable | PASS, except Ranking (hidden by data, by design) and Share (hidden, by design) | |
| Real-device stack transitions / gesture conflicts | NEEDS-DEVICE | |

---

## FAILs ranked by severity

### Blocker
1. **Player error state has no AI chip.** `Player.tsx:285-305` returns early with no `AiChip`. The spec says the chip MUST be visible in all 7 states, and the AI label on poster-led surfaces is a locked owner rule. Fix: render `<AiChip size="lg" />` (top-left) in the error branch.

### Should-fix
2. **Home > New release cards show blank posters.** `NewTab.tsx:101` uses `{ uri: "media/epN.jpg" }` instead of `posterSource`/`artOf`, so the bundled art never loads.
3. **Player error state has no Back button.** Same branch has no top bar. On iOS the only ways out are the edge swipe or "Back to episodes" (which opens a sheet).
4. **Sheets do not return focus to the opener.** `DcSheet` supports `returnFocusRef`, but no caller passes it. This affects VoiceOver/TalkBack users after every sheet.
5. **No in-app splash line "AI-generated fictional stories".** `splash_line` is unused. Only the Expo splash PNG shows. Check whether the PNG carries the text; if not, add it.
6. **Key art has no descriptive alt text.** On the hero the image name is "Featured, slide N of M" (`Popular.tsx:156`); on Series detail the art is hidden from screen readers (`SeriesDetail.tsx:111`). The spec acceptance asks for "real alt text".
7. **About page is missing the Q17 authorship caveat** (no `about_rule_authorship` key). This is a truth statement the spec keeps by default.
8. (Release gate, already known) Report address is still `report@example.invalid` (`core/report.ts:4`).

### Nice-to-have
9. Search Cancel does not return focus to the Home search field.
10. End card "Back to Home" pops only one level and uses an X icon.
11. Two AI chips overlap during up-next on phone (`Player.tsx:426` + `UpNext.tsx:135`).
12. No AI chip on small thumbnails: Ranking episode rows and the For You series card.
13. Episodes sheet Close is named "Close", not "Close episodes"; tiles are 56 pt, not 60.
14. B-genre Back says "Back to categories" even when it was opened from Search.
15. Toast lasts 5 s instead of 4 s; sheet scrim is 0.5 instead of 0.66.
16. The Reset button is pink, not red (it does have the alert icon).

---

## Manual device checklist (for the owner)

1. Delete the app (or clear its data), then open it with Wi-Fi on. Check that the start screen shows the DramaClips logo **and** the line "AI-generated fictional stories". Write down whether the line is there.
2. The "Welcome" sheet should appear over Home. Tap **Skip**. Close and reopen the app: the Welcome sheet must not come back.
3. On Home, swipe the big top picture left and right. Every slide must show "AI-generated". Turn on iPhone Settings > Accessibility > Motion > **Reduce Motion**: the slides must stop moving on their own.
4. Tap **Play Episode 1**. Wait 3 seconds without touching: the buttons fade, but "AI-generated" must stay. Tap once to bring them back.
5. Pause. Check you see −10, Play and +10 in the middle. Press Back. Home's button should now say "Continue Episode 1".
6. Open **Home > New**. The "New releases" cards should show pictures. (Expected bug: grey empty boxes.)
7. On New, tap **Remind me** on a coming-soon card. Allow notifications when asked (it should ask only this first time). Close and reopen the app: it must still say "Reminder set". Go to **Me**: "New-episode reminders" must say "1 set".
8. Open **Home > Categories**, tap a genre chip, then a genre tile at the bottom, then a series, then press Back three times. You must end on Categories.
9. Tap the Search bar and type **key**. "Episode 3 · The Key" should appear with "Key" in bold and underlined. Type **romance**: you should see "No results for “romance”" and a "Browse categories" link.
10. On Android, while the keyboard is open on Search, check whether the bottom tab bar floats above the keyboard (it should be hidden).
11. Open **For You**. Swipe up and down. The "AI-generated" label must be on every video. Tap Unmute, then switch to another tab: the sound must stop.
12. Play Episode 1 to the end (or seek near the end). An "Up next" card should count down from 5 and then start Episode 2. Repeat with Reduce Motion on: no countdown, only "Play next" and "Cancel".
13. Play the last released episode (Episode 3) to the end. You should see "You’re all caught up", a Remind me button, "Watch again from Episode 1" and "AI-generated".
14. Turn on Airplane mode and open an episode you have not played. After about 10 seconds you should see "This episode could not be played." Note that there is no AI label and no Back button (expected bug). Tap **Try again** after turning Airplane mode off.
15. In the player, tap **Episodes**. Tap a "Soon" tile: a "coming soon" message should appear. Tap Episode 2: it should start playing.
16. In the player, tap **More**. The report sheet opens. Tap **Send report by email**: your mail app should open with the series, episode and reason filled in. Go back and tap **Copy**: "Address copied" should show.
17. On Android, press the system Back button from: a sheet (it should close), the Player (back to the previous screen), the Me tab (goes to Home), and Home (leaves the app).
18. On iPhone, swipe from the left edge on Series detail to go back. Then, in the Player, drag the progress bar near the left edge: it must not go back by mistake.
19. Tap the **Home** tab while on a series page under Home: it should jump back to the Home top, staying on the same sub-tab.
20. In **My List**, add a series (My List button on the hero), then go to My List > Edit and remove it. Tap **Undo** in the message: the series must come back in the same place.
21. Go to **Me > Reset data on this device**, leave the box unticked, and tap Reset. Your likes and My List must still be there; progress must be gone; the Welcome sheet must not return.
22. Turn on **VoiceOver** (iPhone) or **TalkBack** (Android). Open and close any sheet. Note where the focus lands after closing (expected bug: it does not go back to the button you pressed).
23. With VoiceOver on, in the player, check that the buttons never fade away and that the Like button is read as "Like, selected" after you tap it.
24. Set the text size to the largest (Settings > Accessibility > Display & Text Size > Larger Text, maximum). Check that Home, Series detail, Player and Me have no cut-off text and that shelves show 2 cards per row.
25. Open **Me > About AI-generated content**, **Terms** and **Privacy**. Check that there is no text in square brackets and that the Back button returns to Me.
