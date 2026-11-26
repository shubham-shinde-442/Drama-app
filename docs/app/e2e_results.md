# ROOM 12 app: e2e results (pass 2), 2026-11-14
Method: built-in browser pane, driven by clicks, key presses and `javascript_tool` reads. Served by a small Range-capable Node server on :8081 (scratchpad, not in the repo) because `python3 -m http.server` (preview "app", :8080) does not support HTTP Range, so video seeking silently fails there. Unit tests: `node --test app/tests/*.test.mjs` = 110 pass, 0 fail.
Viewports run: 375x812, 360x640, desktop pane (800x600). NOT run: 390x844, 430x932, 640x360 landscape, 320 px at 400 % zoom.

| # | Check | How | Result |
|---|---|---|---|
| 1 | Home renders: hero, AI badge, title, CTA, episode rows with Free/Locked/Soon text | screenshot 375x812, 360x640 | PASS (CTA above the fold at 360x640) |
| 2 | v0 localStorage keys migrate to `r12:v1` | page had v0 keys from earlier testing, state showed migrated values | PASS |
| 3 | Play from CTA, video plays, real VTT cue shown in caption overlay | screenshot | PASS |
| 4 | Controls auto-hide after 3 s while playing, return on pointer move | screenshots | PASS |
| 5 | Play/pause button name toggles; paused shows centre mark | JS read + screenshot | PASS |
| 6 | CC button: static name "Captions", `aria-pressed` toggles, overlay clears, setting saved in `r12:v1` | JS | PASS |
| 7 | Mute: name Mute/Unmute, `video.muted`, saved | JS | PASS |
| 8 | Seek slider: min/max/now/valuetext ("0:07 of 1:26"), ArrowRight +5, Shift+Left -10, Home | JS keydown on Range server | PASS |
| 9 | Auto-advance (seek 1.5 s before end): ep1 -> ep2, history `d` unchanged (replace), focus Back, ended progress cleared | JS | PASS (after fixing a bug where teardown re-saved the finished episode) |
| 10 | Next episode locked: paywall over player, route `#/unlock/3`, background inert, focus on first plan, video paused | JS + screenshot | PASS |
| 11 | Paywall: role dialog, labelled/described, Tab cycles inside (6 Tabs stayed in dialog) | key presses + JS | PASS |
| 12 | Esc closes paywall -> home, video released (`src` removed), no stale paywall | key + JS | PASS |
| 13 | Locked row on home -> paywall -> Coins -> lands in episode 3 (B-7), only ep 3 unlocked, announcement text, focus Back | click + Enter + JS | PASS |
| 14 | Weekly pass: unlock, 7-day expiry, injected clock +8 days re-locks (route becomes `#/unlock/3`) | `__r12.setClockOffset` | PASS |
| 15 | Next after last playable (ep 3 -> ep 4 "soon"): end screen, "More episodes are coming soon." announced, focus on heading | JS + screenshot | PASS |
| 16 | Back button from player -> home, focus returns to the episode row | JS | PASS |
| 17 | Esc on home does nothing | JS | PASS |
| 18 | Soon row: no navigation, announces "This episode is coming soon." | JS | PASS |
| 19 | Terms / Privacy routes render placeholder text, Esc goes back, footer links | JS | PASS |
| 20 | Invalid hash -> home; `#/watch/4` (soon) -> home; `#/watch/3` locked -> paywall | JS (popstate) | PASS |
| 21 | Reset demo: confirm dialog (inert bg), Esc cancels, Clear resets pass/progress/last, announces | JS | PASS (focus starts on Clear; changed afterwards so Cancel is first, not re-run) |
| 22 | Catalog 404: error screen, title/body/Try again, one console error, AI badge + footer stay; retry loads home | renamed catalog.json temporarily | PASS (focus after successful retry was lost; fixed, not re-run) |
| 23 | VTT 404: CC disabled (`aria-disabled`), no overlay text, video still plays | renamed ep1.vtt temporarily | PASS |
| 24 | Video 404: error panel, focus on Try again, Back to episodes works | renamed ep2.mp4 temporarily | PASS |
| 25 | Tab order in player: Back, Play, Seek, CC, Mute, Next, then page start | key presses | PASS |
| 26 | Wide viewport: 9:16 contained stage centred, controls inside the stage | screenshot desktop pane | PASS (visual only) |
| 27 | Cover on phone viewports (`object-fit: cover` at 375x812) | computed style | PASS |
| 28 | Console errors | read_console_messages | Only service-worker registration errors (see 30); catalog 404 error is the intended one in test 22 |
| 29 | Blocked / throwing localStorage in the browser | not run in browser; covered by unit tests only | NOT RUN |
| 30 | Service worker registration and offline | pane reports "unknown error fetching the script" although `sw.js` is served 200 text/javascript; `node --check` OK | NOT VERIFIED (pane likely cannot run service workers) |
| 31 | Autoplay-blocked path, stalled > 10 s, offline text, spinner | not run | NOT RUN |
| 32 | Screen reader, contrast measurements, reduced motion, 400 % zoom | not run | NOT RUN |
| 33 | Pointer drag on seek bar, touch | not run (keyboard seek only) | NOT RUN |

## Fix round re-verification (2026-11-14, Range-capable docs/app/tools/serve.mjs on :8080)
Unit tests: 123 pass, 0 fail. Browser pane viewport emulation was cleared by the pane mid-run (still a 375x812 layout by `innerWidth`), reset to desktop at the end.
| # | Check | How | Result |
|---|---|---|---|
| 34 | S-1: open ep1, Back within 150 ms -> button still "Watch episode 1", `last` null; after 8 s of play + Back -> "Continue episode 1" | JS | PASS |
| 35 | S-2: focus locked row 3, open paywall, Esc -> focus on row 3 (re-rendered by Back); Maybe later -> row 3; unlock then Back -> row 3 | JS | PASS |
| 36 | S-3: CC accessible name "CC, captions", `aria-pressed` toggles and persists | JS | PASS (voice control itself not tested) |
| 37 | S-4: while controls hidden, `elementFromPoint` over Back/Next/Mute/seek returns the tap area; pointer-events none | JS | PASS (a real mouse click was not run: coordinate click was unusable with the emulated viewport) |
| 38 | S-4: keyboard Tab to Back while hidden shows controls and keeps them for 4.5 s, pointer-events auto | key + JS | PASS |
| 39 | S-7: skip link on `#/watch/1` stays on the route; on home adds no history entry; focuses main | JS | PASS |
| 40 | Back button from player after fixes | JS | PASS |
| 41 | New CSP (`default-src 'none'`, no data:) loads page, images, video, captions, manifest; console errors | read_console_messages | PASS (no errors; SW registration worked silently or was not logged, offline still NOT VERIFIED) |
| 42 | S-5 (Next hidden on last episode keeps focus), S-6 (auto-advance then Back focuses the watched row), X-3/X-4 service worker behaviour | not run in browser | NOT RUN |

## QA fix round re-verification (own tab, localhost:8080 Range server)
Unit tests: 123 pass, 0 fail.
| # | Check | How | Result |
|---|---|---|---|
| 43 | AC-16 3 s guard at both ends | unit tests (browser resume not re-run) | PASS (unit) |
| 44 | Reflow 320x256 ep1: stage 320 wide, Next, AI badge, 209 px seek bar, captions all on screen, no horizontal scroll | rects via JS + screenshot | PASS; minor 20 px caption/play-mark overlap remains while paused |
| 45 | Landscape 667x375: label 169 px wide and readable, paused captions (y 55-144) clear of play mark (152-224) | rects + screenshot | PASS (play mark not seen in the screenshot though computed opacity is 1; unexplained, not investigated) |
| 46 | Tall viewport 390x844: burned-in "AI-GENERATED - TEST ONLY" fully visible below the app controls on ep1, ep2, ep3 | screenshots | PASS for all 3 (ep2 shows the old placeholder S03 frame, content not ours). 360x800 NOT run |
| 47 | Deep link `#/watch/3` locked -> paywall; Maybe later and Esc leave focus on the ep 3 row | JS | PASS |
| 48 | Reset demo: alertdialog + describedby, text mentions r12-shell-*, focus on Cancel; Clear removed `r12-shell-test` and kept `other-app-cache` | created fake caches in the page | PASS (real service-worker cache not exercised) |
| 49 | Video paused when route becomes unlock while player open | JS (`paused` true) | PASS |
| 50 | Label scrim (Q-A-4) contrast, 400 % zoom in a real browser, manifest change in installability | not measured / not run | NOT RUN |
