# Accessibility QA (WCAG 2.2 AA), ROOM 12 web app
Date 2026-11-14. Build: `app/` served at http://localhost:8080. Method: built-in browser (own tab), accessibility tree, DOM/computed-style scripts, real key presses (Tab, Enter, Esc, arrows, End). Inputs read: design/A11Y_REVIEW.md, SPEC.md (AC-9..AC-14, AC-24..AC-30, AC-41..AC-51), DECISIONS.md (A-1..A-4 accepted). Code read only to explain causes; no product file was edited.

## Summary
| Severity | Count | IDs |
|---|---|---|
| High | 2 | Q-A-1, Q-A-2 |
| Medium | 2 | Q-A-3, Q-A-4 |
| Low | 9 | Q-A-5 to Q-A-13 |
| Info | 2 | Q-A-14, Q-A-15 |

Verdict: not yet AA-conformant. The two highs are (1) the player breaks at 400 % zoom / 320 px wide and (2) no transcript or audio description (known gap, owner decision pending). Everything else I could test passed or is minor. Dialogs, focus management, labels, live region, targets and text contrast are in good shape.

## Findings
### Q-A-1 High, 1.4.10 Reflow (also 1.4.4, 2.5.8 in effect)
Player is unusable at 320x256 CSS px (400 % zoom on a 1280x1024 screen).
- Evidence (resize 320x256, route #/watch/3): `.stage` is 144 px wide, centred. `nextBtn` rect 216..260 is outside the stage (stage right edge 232) and is clipped by `overflow:hidden`; `playerBadge` (the AI-generated label, AC-14/59) is clipped (160..272); seek bar is 33 px wide; `epLabel` is 0 px wide; captions box top is -14 px (off screen). Next is still in the tab order but cannot be seen or tapped. No horizontal page scroll (`scrollWidth` 320), so the loss is hidden, not scrollable.
- Cause: style.css `.stage` uses `height:min(100dvh,960px); aspect-ratio:9/16` and the full-bleed rule only applies for `max-aspect-ratio:3/4`. Wide-and-short viewports get a narrow stage with the full control row inside.
- Repro: resize to 320x256 (or browser zoom 400 % on desktop), open episode 1.
- Fix: below a minimum stage width (about 320 px) switch to a full-width stage (`min-width:min(100vw,320px)`, video `contain`), let `.row` and `.top` wrap, drop `white-space:nowrap` on the badge, set `--cc-bottom` from the measured control height, or hide chrome in a collapsed "more" row. Re-test 320x256 and 568x320.
- Passes: home, #/terms, paywall (internal scroll), end screen at 320x256 had no horizontal overflow; paywall sheet scrolls and focus scrolls into view.

### Q-A-2 High, 1.2.3 (A) and 1.2.5 (AA) Audio description / media alternative
No transcript, description track or link slot exists (searched `app/` for transcript; nothing in catalog schema or player). Prerecorded video with action and dialogue. Already recorded as A-2 in DECISIONS (owner pending, "known AA gap"). Not a regression, but still a conformance failure until the owner decides.
- Fix: add optional `transcript` (text with scene description) per episode, link "Read episode transcript" under the player or on the home row; or document 1.2.5 as unmet in the conformance statement.

### Q-A-3 Medium, 1.4.4 / 1.4.10 / AC-46 Landscape phone player
At 667x375: stage 211 px wide; `epLabel` collapses to 5 px (episode title unreadable, only `title` attribute remains); everything else fits and all targets stay 44 px. When paused, the 72 px play mark sits on top of the 2-line caption text (screenshot: play icon over "me think it was an accident"). Same overlap at 200 % root font size (375x812).
- Fix: hide the play mark behind or below captions while paused, or move captions up when `.playing` is false; let the ep label wrap or drop to a second row in short viewports.

### Q-A-4 Medium, 1.4.3 Episode label over bright video
`#epLabel` (16 px, weight 600, white) sits in the top scrim at about 0.44 alpha. Over a pure white frame the background is #8f8f8f: contrast 3.2:1 (< 4.5). Text-shadow does not count. The current clips are dark, so this is worst case only, but the owner supplies the video. Time text (13 px) is fine (5.8:1 worst case); badge, CC, mute and Next sit on 0.72 chips (about 9.3:1).
- Fix: put the label on the same `--c-scrim-chip` background as the badge, or raise the top scrim to >= 0.72 at label height.

### Q-A-5 Low, 1.4.11 Seek track on bright video
Unfilled track `#8a8a8a` vs bottom scrim at bar height (alpha about 0.6 over white = #666) is about 1.7:1 worst case (A11Y_REVIEW assumed full 0.78 alpha). Fill and thumb are white (5.8:1) so position is still visible. Worst case only.
- Fix: darker chip behind the bar or a 1 px dark outline on the track.

### Q-A-6 Low, 2.4.3 / 4.1.3 Entering the player gives no episode context
On open, focus goes to "Back to episodes" (AC-9 ok). The hidden h1 "Episode 1, Too Late" exists and the title changes, but nothing is announced; a screen reader user hears only "Back to episodes". A11Y_REVIEW A-10 asked for a delayed polite announcement. Also on unlock the toast "Unlocked for 7 days (demo...)" is set while focus moves to Back: may be cut by focus speech (not testable here, see Not tested).
- Fix: after focus settles (about 300 ms) announce "Episode N, title" once; or give Back `aria-describedby` pointing at the h1.

### Q-A-7 Low, 4.1.2 / predictable behaviour: End key on seek slider
Focus slider, press End: time goes to 86.82 (= duration), `video.ended` stayed false, video paused, no auto-advance and no state message (re-checked 1.5 s later). May be a headless-browser quirk, but the app relies on `ended` for advance. A11Y_REVIEW A-7 suggested seeking to `duration - 0.5`.
- Fix: End seeks to duration minus 0.5 s, or explicitly call the end handler.

### Q-A-8 Low, 4.1.2 Slider value vs text rounding
`aria-valuenow` uses `Math.round`, `aria-valuetext` uses floor: now=6 with text "0:05 of 1:26"; max 87 with text "1:26 of 1:26" at the end. Cosmetic mismatch for AT that reads both.
- Fix: use `Math.floor` for valuenow and valuemax.

### Q-A-9 Low, 1.3.4 Orientation
manifest.webmanifest has `"orientation":"portrait"`. In the installed PWA, landscape is locked. In a normal browser tab landscape works (tested 667x375). Vertical video makes portrait defensible, but 1.3.4 requires essential need.
- Fix: remove the manifest field (or `any`), keep the D-2 contain rule for landscape.

### Q-A-10 Low, 4.1.2 Reset confirm dialog semantics
`#confirm` uses `role="dialog"` with `aria-labelledby=cfText`, no `aria-describedby`. A11Y_REVIEW A-5 asked for `alertdialog` (safe action Cancel focused: confirmed, focus starts on Cancel). Esc closes and returns focus to Reset demo (verified).
- Fix: `role="alertdialog"` and `aria-describedby="cfText"` (or split title and body).

### Q-A-11 Low, 2.4.2 / 2.4.3 Paywall title and initial scroll
Document title stays "ROOM 12" while the paywall is open at #/unlock/N. At 320x256 the first focus (Weekly pass) scrolls the sheet by 51 px so the heading "Keep watching" is off screen; the demo line stays visible. Dialog is described by `aria-describedby`, so SR users hear it.
- Fix: optional title "Keep watching - ROOM 12"; after open set `sheet.scrollTop = 0` and use `focus({preventScroll:true})`.

### Q-A-12 Low, 4.1.3 Loading not exposed; spinner under reduced motion
Spinner is `aria-hidden` and there is no text status while buffering (`waiting`). Under `prefers-reduced-motion` the CSS rule makes the spinner animation 0.001 ms with 1 iteration, so it shows as a static ring.
- Fix: announce "Loading" once after 1 s of buffering (polite), and make the reduced-motion spinner a pulse or text.

### Q-A-13 Low, 1.2.2 (works) / robustness: captions are an overlay, not a text track
`video.textTracks.length` is 0; captions are app-rendered from VTT (aria-hidden, not live: correct). They will not appear in native fullscreen, picture-in-picture, AirPlay or OS caption styling, and the viewer's OS caption preferences are ignored. In-page conformance is met.
- Fix (optional): also add a `<track kind="captions" default>` and hide the overlay when the native track is active.

### Q-A-14 Info, 1.4.11 Episode row boundary
`.ep` border `#26262f` vs page `#0b0b0e` is 1.31:1 and the fill 1.08:1. Rows are identified by text (number, title, status tag) so 1.4.11 is arguably met; the tag has a 1 px currentColor border (9 to 11:1). Advisory: stronger boundary helps low-vision users find the tap area.

### Q-A-15 Info, 2.4.11 Toast over seek bar
The 6 s toast covers the bottom 13 px (11 %) of the seek bar rect at 360x640 (y 564..608 vs bar 532..576). Focus ring is not fully hidden, so 2.4.11 passes; Next/CC/Mute are not covered. Worth a `bottom` bump on the player route.

## Passed (evidence)
- Language: `<html lang="en">`. Titles per route: home "ROOM 12"; player "Episode 1 - Too Late - ROOM 12"; end screen "That's the end, for now - ROOM 12"; terms "Terms (placeholder) - ROOM 12"; privacy "Privacy (placeholder) - ROOM 12". (2.4.2, 3.1.1)
- Landmarks/headings: home main + footer + nav "Legal links"; h1 "ROOM 12", h2 "Episodes". Player: section "Player" (region), sr-only h1 "Episode N, title". End screen, legal pages: single h1 (+ h2 on legal). Hidden sections use `hidden` (display none), not exposed. Note `read_page` listed hidden sections too; computed `display:none` verified from CSS `[hidden]{display:none!important}`. Skip link works (focus moves to main). (1.3.1, 2.4.1)
- Labels (2.5.3): CC visible "CC", name "CC, captions"; Next visible "Next", name "Next episode"; Weekly pass / Coins names start with visible title; "Maybe later" has no aria-label (visible text = name). Back and mute are icon-only. A11Y_REVIEW A-3 closed.
- CC: static name, `aria-pressed` true/false toggles with Enter; strikethrough + dim as non-colour cue; no toast; captions box `aria-hidden`, no live region. Mute: name swaps Mute/Unmute, no aria-pressed (single pattern). Next hidden on last episode.
- Live region `#status`: one persistent `role=status` outside the inert `#app`; text swapped once per message (observed single mutation for unlock toast), 6 s display.
- Dialogs: `role=dialog aria-modal=true`, labelled and described; `#app` gets `inert`; focus to first control (Weekly pass, Cancel); Tab and Shift+Tab wrap inside; Esc closes; focus returns to opener (episode row 3, Reset demo); `inert` removed on close; unlock moves focus to Back in player.
- Keyboard: home order is hero CTA, episode rows, footer Terms/Privacy/Reset (logical); player order Back, Play, Seek, CC, Mute, Next. No traps; Esc in player returns to home with focus on that episode row. Seek slider: tabindex 0, min 0, now/max/valuetext, ArrowRight/End work; no letter shortcuts (A-1 closed).
- Visible focus: `:focus-visible` outline 3 px #fff + 2 px offset + 5 px dark halo on every tested element (computed on rows, links, buttons, slider). White vs #15151b about 18:1. Controls auto-hide uses opacity only and focusin reveals them (idle=false after Tab). Programmatic focus after a mouse click does not show the ring (`:focus-visible` false) but keyboard users get it.
- Target size at 360x640 and 375x812: all interactive elements >= 44 px high; widths: Terms 37 x 44, Privacy 44 x 44, back 50 x 44, CC 49 x 44, mute 50 x 44, Next 90 x 44, seek 264 x 44, play 72 x 72, episode rows 336 x 98, CTA 328 x 52, plan buttons 328 x 73. All meet 24 px (AA) and 44 px (intent), except none below 44.
- Contrast (computed from getComputedStyle with alpha compositing): home/legal/end/paywall text all >= 5.0:1 (lowest: white on primary red 5.00, links #ff6a70 6.53, muted 8.61, tags 9.1 to 10.9 including the 0.85 opacity "Soon" rows). Hero text over the actual poster (pixel sample plus gradient) >= 14:1; with an all-white poster still >= 9.3:1 (A-9 closed). Paywall ring and plan button boundaries >= 3.1:1.
- Reflow/zoom: 320x256 home, terms, paywall, end screen no horizontal scroll; 200 % root font and WCAG text-spacing overrides on home: no clipped text, rows grow (246 px), tags stay inside. Player at 200 % font works (label truncates with ellipsis).
- Reduced motion: tokens.css zeroes durations and `animation-duration:.001ms`, `scroll-behavior:auto`; app.js has no smooth scroll or `scrollIntoView`. Checked CSS only (no OS emulation, see Not tested).
- Colour-only cues: status tags carry words (Free, Unlocked, Locked, Soon); CC off has line-through; mute swaps icon.
- Autoplay/audio: first episode starts only after the user click on Watch (gesture); Pause and Mute are in the first tab stops; no autoplay attribute. Reload on #/watch/N relies on the browser blocking autoplay (ends paused with Play visible).
- Orientation in browser: landscape works (see Q-A-3 for the label).

## Not tested (cannot be done here)
- Screen readers (VoiceOver macOS/iOS, TalkBack, NVDA, JAWS): announcement timing and de-duplication, rotor/landmark navigation, slider speech, whether `aria-valuetext` updating every second is chatty while focused.
- Voice control (Voice Control, Voice Access): 2.5.3 verified by string comparison only.
- Real devices and touch: pointer events with the idle state (`#player.idle .top > *, .bottom * {pointer-events:none}`) while a screen reader double-tap synthesises a click could hit the tap area and toggle play instead of the focused button. Needs a check on iOS and Android (Low risk, not filed as a finding).
- Windows forced-colors, OS prefers-reduced-motion emulation, OS text-size settings, browser zoom (I used viewport resize and root font-size 200 % via script for inspection only).
- Catalog-error screen (#catErr) and video-error group at runtime (read from markup only: `role=group` with labelledby/describedby and focus to the heading or Try again); offline/service worker.
- Contrast of burned-in "AI-GENERATED - TEST ONLY" label in the video (owner content); in the 360 px screenshot the Back button partly overlaps that label (cosmetic).

## Cleanup
Own tab (tab-2) closed and viewport reset to desktop at the end of the run. Local storage in that tab was cleared and left at demo defaults.
