# Functional QA: ROOM 12 web app (AC-1..AC-68)
Date 2026-11-14. Tester: functional QA agent. Product code was not edited. e2e_results.md was not trusted; everything below was re-run.

## Method and environment
- Built-in browser pane, own tab, served by `docs/app/tools/serve.mjs` on http://localhost:8080 (Range-capable), URL `/?test=1` for the `window.__r12` clock hook.
- Viewports emulated on my tab: 375x812, 360x640, 390x844, 430x932, 320x568, landscape 844x390, tablet 768x1024, pane desktop (1024x768). Reset to desktop and tab closed at the end.
- Real pointer events (clicks, drag on the seek bar) and real key presses (Space, Tab, Shift+Tab, Arrows, Home, End, Escape) were used for the core player/paywall checks. State reads, reloads, history calls and fault injection were done with `javascript_tool`.
- Fault injection (the pane cannot block requests or storage, and I may not edit app files): a page-level `fetch` stub plus `document.open/write` of index.html for catalog 404 / invalid JSON / schema-invalid / zero episodes / network error and for a throwing `localStorage`; swapping `video.src` to a missing file for the video error; a stubbed `fetch` for the VTT 404; a stubbed `video.play` for autoplay-blocked; a stubbed `navigator.onLine`. These exercise the app's real handlers but are not identical to a real network failure.
- Test data was reset (`localStorage.clear()`) at the end.
- Unit tests: `cd app && node --test` = 123 pass, 0 fail.

## Totals
PASS 58, FAIL 3, NOT RUN 7 (of 68).

FAIL list: AC-16 (low), AC-27 (medium), AC-42 (medium). Extra low/info observations follow the table.

## Results
| AC | Result | Evidence |
|---|---|---|
| 1 | PASS | 375x812 fresh storage: one visible h1 "ROOM 12", tagline, badge "AI-generated fictional series", hero img (alt=""), CTA, 6 rows in order. |
| 2 | PASS | Fresh: "Watch episode 1". After watching ep 2 and leaving: "Continue episode 2". |
| 3 | PASS | last=3 with no progress and no later open episode: "Watch episode 1 again". After ep 1 ended with ep 2 open the CTA moves on (progress cleared, last set). |
| 4 | PASS | Rows read "Free, Free, Locked, Soon, Soon, Soon"; after coins "Unlocked" for ep 3. Text tags, not colour only. |
| 5 | PASS | Click on Soon row: hash unchanged, status region "This episode is coming soon.", `aria-disabled=true`. |
| 6 | PASS | Click locked row 3: `#/unlock/3`, paywall open, "Unlock episode 3." copy, requested episode remembered (unlock lands there). |
| 7 | PASS | Footer: AI sentence, "Test build: sample videos, demo paywall. Nothing is charged.", Terms and Privacy links, Reset demo. |
| 8 | PASS | Hero alt empty; width/height attributes set. CLS value itself not measured. |
| 9 | PASS | CTA click: `#/watch/1`, player visible, playing from 0 (or saved time), focus on `backBtn`. |
| 10 | PASS | Tap on video pauses (real click), Space on the focused Play button plays; accessible name flips Pause/Play. Space or K with focus on body does nothing, which is intended per DECISIONS A-1 (global shortcuts removed). |
| 11 | PASS | Real click on Mute: `video.muted=true`, name "Unmute", icon swaps, saved in `settings.muted`; still muted on the next episode. |
| 12 | PASS | Pointer click at 50 % -> 43.5 s (0:43 of 1:26); drag to the left -> 11.19 s (expected 11.19); ArrowRight +5, ArrowLeft -5; Home -> 0; End -> duration; `aria-valuenow` and `aria-valuetext` "0:16 of 1:26". See L-3 for End while paused. |
| 13 | PASS | Back button, Esc and history.back from player all return to home with focus on the watched row; deep-link (depth 0) Back button replaces to home. |
| 14 | PASS | `#playerBadge` "AI-generated" visible while playing, paused, and with paywall open behind. |
| 15 | PASS | After leaving: `video.src` attribute removed, paused; same after paywall/Esc and end screen. |
| 16 | FAIL (low) | See F-1. Save throttle (2 writes in 12 s of playback), save on pause, on `visibilitychange` hidden, resume at saved time all work, but the resume end-guard is 2 s, not 3 s. |
| 17 | PASS | Ended episode 1: progress key removed, last=1. |
| 18 | PASS | After auto-advance ep1 -> ep2 progress contained only ep 2's own value; ep 1 not re-written. |
| 19 | PASS | Played to 8.9 s, paused, full reload on `#/watch/1`: resumed at about 8.9 s. Home after reload shows Continue. |
| 20 | PASS | Natural end of ep 1 (seeked to 0.8 s before end): `#/watch/2`, history length delta 0, `history.state.d` unchanged, label "Episode 2 · Say Your Side", status "Now playing episode 2.". |
| 21 | PASS | Real click on Next: advances / opens paywall. Hiding Next on the last catalog episode could not be tested (catalog's last item, ep 6, is not playable): NOT RUN for that sub-clause. |
| 22 | PASS | Next on ep 2 (ep 3 locked): `#/unlock/3` replace, video paused, player stays behind, background inert, focus on Weekly pass. Auto-advance variant also opened the paywall. |
| 23 | PASS | Next on ep 3 (next is Soon): history back to home, end screen "That's the end, for now" with status "More episodes are coming soon.", focus on heading. Note: the app shows a dedicated end screen, not the plain home list described in the AC text. "End of series" variant not reachable. Autoplay-blocked (play() rejected): paused, Play button visible, no error panel, click on Play then plays. |
| 24 | PASS | `role=dialog`, `aria-modal=true`, labelled by heading, `#app` has `inert`. |
| 25 | PASS | Focus on Weekly pass at open. 8 x Tab stays inside (Week, Coins, Maybe later, Terms, Privacy, wrap); 3 x Shift+Tab walks back. |
| 26 | PASS | Esc, "Maybe later" click, and backdrop click each close it. |
| 27 | FAIL (medium) | See F-2. Works for row/Next openers; focus lost to `<body>` when the paywall was opened by deep link and closed. |
| 28 | PASS | Next -> paywall -> Esc: home, video released, progress for ep 2 kept (11.4 s), CTA "Continue episode 2". |
| 29 | PASS | One `history.back()` closes the paywall, nothing stale over home. |
| 30 | PASS | Paywall text: "Demo" pill + "Demo only. Nothing is charged. These buttons only unlock episodes on this device." plus "AI-generated fictional series" inside the dialog. (Copy shows "Demo Demo only." because pill and sentence both start with Demo, see L-5.) |
| 31 | PASS | Weekly: `weeklyUntil` = now + 6.99999 days, unlocks all. Coins: `episodes:[3]` only, ep 4+ unaffected. No inputs besides the button. |
| 32 | PASS | Coins from home row 3: lands `#/watch/3`, playing, focus Back, status "Episode 3 unlocked (demo, nothing was paid)."; weekly: "Unlocked for 7 days (demo, nothing was paid)." |
| 33 | PASS | Reload keeps entitlement. `__r12.setClockOffset(8 days)` while in ep 3: route becomes `#/unlock/3`, paywall opens; after Maybe later the row shows Locked and CTA falls back to ep 1; offset 0 restores Unlocked. No exceptions. |
| 34 | PASS | Reset demo opens a confirm dialog (inert, focus on Cancel), Esc cancels, Clear resets pass/coins/progress/last (settings kept), status "Demo reset.", focus returns to the button. |
| 35 | PASS | Reload on `#/watch/3` (locked) -> rewritten to `#/unlock/3`, paywall over home. `#/unlock/2` (free) -> `#/watch/2` plays. `#/bogus` -> `#/` home. `#/watch/4` (soon) -> home. `#/watch/99` -> home. `#/watch/01` -> home. Entitled `#/watch/3` reload re-opens the episode (resumed). |
| 36 | PASS | home -> ep 1 -> one Back = home. At depth 0 (deep link) Back/Esc replaces with home instead of leaving. Leaving the app on a second Back was not exercised. |
| 37 | PASS | home -> ep 1 -> (auto) ep 2 -> (auto) paywall for 3 -> Weekly pass -> ep 3 -> one Back = home, `src` released. |
| 38 | PASS | After Esc from paywall, Forward re-opens `#/unlock/3` with consistent state (paywall over home, inert, focus in dialog). After Esc from player, Forward re-opens `#/watch/1` and plays. This is a valid URL state and not a broken/stale view. |
| 39 | PASS | home -> ep: history length +1; ep -> ep (replace): +0 (the pane's history cap sometimes showed -1 after back-then-push, ignore). |
| 40 | PASS | Esc on home: no change. Esc in player: home. Esc in paywall: closes it only. Esc on Terms: home. |
| 41 | NOT RUN | Tab order checked in paywall and player (Back, Play, Seek, CC, Mute, Next) and no trap besides the modal. Focus-ring contrast (3:1) not measured. |
| 42 | FAIL (medium) | See F-2 (same root cause) and L-4. Entering the player and returning to the origin row work in all tested paths. |
| 43 | PASS | `#status` has `role=status aria-live=polite`, text swapped, class `show` removed after 6 s, never display-toggled. Text stays readable for 6 s. |
| 44 | PASS | Home: no button/link under 24x24. Player Back 50x44, CC 49x44, Mute 50x44, Next 90x44, Play 72x72; landscape CC/Mute 44x44. |
| 45 | NOT RUN | No contrast tool in the pane. |
| 46 | PASS (partial) | 320x568 and 844x390 home: no horizontal scroll, CTA reachable. Player at 360x640, 390x844, 430x932, 768x1024 and 844x390: all controls inside viewport. 400 % zoom not run. |
| 47 | PASS | `lang="en"`; titles "ROOM 12", "Episode 1 - Too Late - ROOM 12", "Terms (placeholder) - ROOM 12", "That's the end, for now - ROOM 12". |
| 48 | PASS | Catalog has `captions` VTT paths for ep 1-3; real VTT loads (ep 2: first 4 of 19 cues matched exactly after seeking into each; gap shows no text). Catalog validation covered by unit tests. |
| 49 | PASS (per D-2) | `object-fit`: cover at 360x640 (0.56), 390x844 (0.46), 430x932 (0.46), 375x812, 768x1024 (exactly 0.75); contain at 844x390 (2.16) and 1024x768 (1.33, centred 9:16 stage). Captions are an app overlay. See L-6 for the burned-in test label being cropped. |
| 50 | NOT RUN | `prefers-reduced-motion` cannot be emulated in this pane. Read-only: tokens.css has the reduce block (durations 0, animation 0.001 ms, scroll-behavior auto). |
| 51 | PASS | No flashing UI seen; only opacity fades. |
| 52 | PASS | Catalog 404, non-JSON 200, schema-invalid, and network error each show heading "We couldn't load the episodes.", body, "Try again", AI badge and footer links; exactly one `console.error` per attempt, no uncaught errors; Try again with good data loads home with focus on the CTA. |
| 53 | PASS | Zero episodes: "No episodes yet.", no CTA, no rows, no exception. See L-4 for focus. |
| 54 | PASS | `video.src` swapped to a missing file: panel "This episode could not be played." with "Try again" (focused) and "Back to episodes"; Try again restarts; Back to episodes goes home with row focus. The 10 s `stalled` path was not run. |
| 55 | NOT RUN | Poster 404 not injected. |
| 56 | PASS | `localStorage` getter throwing: home loads, status "Progress can't be saved in this browser." once; play, pause, mute, Back, "Continue episode 1" and coin unlock all work in memory; notice not repeated; no uncaught errors. |
| 57 | PASS | `r12:v1` = `{{{garbage`, `null`-ish, `{"v":1,"last":"x","progress":[1,2],...}` and out-of-range values each load to valid defaults/repaired values with no exception; tampered `weeklyUntil` is clamped to now + 7 days (a 7-day pass appears, accepted demo risk R-2). |
| 58 | NOT RUN | Cannot go offline in the pane. Offline text confirmed with `navigator.onLine=false`: "You appear to be offline. Reconnect and try again." A service worker is registered and active in the pane, but see I-2. |
| 59 | PASS | Badge on home, player, end screen, paywall; footer sentence present; none dismissible. |
| 60 | PASS | `<meta name=description>` and manifest `description` both contain "AI-generated". |
| 61 | PASS | Terms/Privacy reachable from footer and paywall, banner "PLACEHOLDER - not legal advice - to be replaced before launch.", Privacy says no accounts, no data sent, local storage only. Terms link from the paywall closes the paywall and Back returns to `#/unlock/3`. |
| 62 | PASS | `performance.getEntriesByType('resource')` over a full session: only origin http://localhost:8080. |
| 63 | PASS | CSP meta present; no CSP violations in the console during the session. |
| 64 | PASS | `document.cookie` empty; localStorage only `r12:v1`. The service worker additionally creates Cache Storage `r12-shell-*` (shell files only). |
| 65 | PASS | `node --test` in `app/`: 123/123. |
| 66 | PASS | Console showed only the errors I injected on purpose (catalog failures, two 404s from the deliberate missing video); none in normal sessions. |
| 67 | NOT RUN | Lighthouse not available. |
| 68 | NOT RUN | No throttled-network measurement. |

## FAIL details
### F-1 AC-16: resume end-guard is 2 s, spec says 3 s (low)
Repro: stop the app on a page of its origin, set `localStorage['r12:v1']` progress `{"1":84.3}` (ep 1 duration 86.823 s, 2.5 s left, last=1), open `/#/watch/1`.
Expected (AC-16): saved time > duration - 3, so start at 0.
Actual: starts at 84.3 s (`resumeTime` uses endGuard 2) and ends within 3 s.
Note: this is open item S-10 in DECISIONS (default "follow SPEC AC-16"); code still follows 2 s. The unit tests encode 2 s.

### F-2 AC-27 / AC-42: focus falls to `<body>` after closing a paywall opened by a deep link (medium)
Repro: with a locked episode 3 and no pass, load `http://localhost:8080/#/watch/3` in a fresh page load (or reload on `#/unlock/3`). The paywall opens over home with focus on Weekly pass. Press Escape (or click Maybe later).
Expected: focus lands on a sensible element (the episode 3 row or the primary button).
Actual: home shown, `document.activeElement` is `<body>` (tag BODY). A keyboard or screen reader user restarts from the top of the page. Cause (by reading app.js): the dialog's remembered opener is `document.body`, which `dialog.close` refuses to focus (`offsetParent` null), and render's body-fallback runs before the browser drops focus from the hidden button, so `document.activeElement` still looks valid at that instant. The same path appears to apply to any paywall opened with no explicit opener. Opened from a row/Next/auto-advance the restore works (verified: row 2, row 3, Back button).

## Low-severity and informational observations (not separate ACs)
- L-3 (low, AC-12/20): with the video paused, End on the slider sets currentTime to duration but the browser does not fire `ended` for a paused video, so there is no auto-advance, the progress stays at the old time and pressing Play restarts from 0. Playing + End advances correctly.
- L-4 (low, AC-42/53): zero-episode catalog "Try again" success leaves focus on the now-hidden error heading (the CTA is hidden, so nothing receives focus). A populated catalog retry focuses the CTA correctly.
- L-5 (low, copy): paywall reads "Demo Demo only. Nothing is charged." (pill "Demo" followed by a sentence starting "Demo only").
- L-6 (info, D-2): with `cover` on phones the video's burned-in "AI-GENERATED - TEST ONLY" label is cropped on the left ("-GENERATED - TEST ONLY"); the app's own badge is intact. Expected consequence of the cover decision.
- L-7 (low): if the route becomes `#/unlock/N` while the player is open by any path other than Next/auto-advance (clock offset past expiry, or typing `#/unlock/3` into the address bar during playback), the paywall opens but the video keeps playing behind it (only `advance()` pauses it).
- L-8 (info): a tap on the video moves focus to `<main>` (tabindex -1), so keyboard focus on the slider/CC is dropped after a pointer tap on the video area.
- L-9 (info): reload on a deep link `#/watch/N` starts playback without a user gesture in this pane. Real browsers usually block unmuted autoplay, in which case the AC-23 paused state applies (tested via stub).
- I-2 (info): a service worker is active with a new version (v2) waiting and old cache `r12-shell-v1` still present; fine for a network-first shell, but offline behaviour (AC-58) was not verified end to end.

## Not covered
Real-device touch, iOS Safari, screen readers, contrast/focus-ring measurements, 400 % zoom, reduced-motion emulation, `stalled` > 10 s, poster 404, service-worker offline, Lighthouse, throttled performance.
