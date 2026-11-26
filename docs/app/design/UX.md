# ROOM 12 - UX design (Stage 1)
Status: DRAFT by UX designer, 2026-11-14. Inputs: SPEC.md (AC-1..68, B-1..29), DECISIONS.md (owner answers), ARCHITECTURE.md (hash routes, `r12:v1`), v0 `app/`. Tags in [brackets] point to the AC/bug served. Nothing here was run or measured; contrast numbers are computed by hand and must be re-checked (AC-45).

## 0. Decisions taken in this document (flag to lead)
- U-1 **Cover vs contain rule** (DECISIONS Q6, AC-49, B-21). Cover only when viewport aspect (w/h) is in 0.50..0.60 (9:16 = 0.5625, 360x640 = 0.5625, 412x732 = 0.563). Crop there is at most ~11% of width. Taller phones (430x932 = 0.461, 9:20) and everything else use contain, letterboxed. Reason: full cover on 9:20 crops ~19% of width, which conflicts with AC-49 (full frame visible 9:16 to 9:21). If the owner wants cover on tall phones, AC-49 must be relaxed. Implement with a CSS `@media (min-aspect-ratio:1/2) and (max-aspect-ratio:3/5)` rule; default is contain.
- U-2 **Captions are rendered by the app** into its own `#captions` element (from the VTT cue text via `track.oncuechange`, track `mode="hidden"`), not by the browser's native cue box. This keeps them inside the safe area (section 4) in both cover and contain, and lets the CC state (on/off) be the only thing that decides visibility. Native `<track kind="captions">` stays in the DOM for assistive tech and AC-48.
- U-3 **Captions default ON** (D-1), stored as `settings.captions` (new key in `r12:v1`, same migration rule as `muted`). While burned-in placeholders still exist, the CC button for such an episode is shown disabled with the name "Captions are part of this video" (no VTT, AC-48 `captions:"burned"`).
- U-4 **No double paywall copy.** Paywall shows two plans plus "Maybe later" (AC-31). Prices are not shown (demo has no money); the "Demo" pill sits on each plan button.
- U-5 Dark theme only (SPEC section 8). Tokens used below are the v0 ones in `style.css`.

## 1. Flows

### 1.1 Home (US-1, AC-1..8)
1. Load -> loading state (6.1) -> home at `#/`. Title `ROOM 12` (h1), AI label, tagline, primary button, episode list, footer.
2. Primary button label: "Watch episode 1" / "Continue episode N" / "Watch episode 1 again" (AC-2, 3). It opens `#/watch/N` (push).
3. Row tap by status: Free/Unlocked -> push `#/watch/N`. Locked -> push `#/unlock/N` over home (AC-6). Soon -> no navigation, status message "This episode is coming soon." (AC-5).
4. Returning from player: scroll to and focus the row of the episode just left, else the primary button (AC-13, 42, B-10). No full re-render of the list on return; update the row's status text in place so focus is not destroyed.

### 1.2 Watch (US-2, 3, AC-9..15)
Open -> loading spinner state (6.2) until `loadeddata` -> playing. Focus goes to Back (AC-9). The first play is always from a user gesture (tap on row or CTA), so sound is allowed. Leaving the route pauses, saves progress, releases `src` (AC-15, 16).

### 1.3 Next episode and auto-advance (US-4, AC-20..23, 37)
| Trigger | Next ep state | Result | History |
|---|---|---|---|
| `ended` | entitled, playable | starts within 1 s (AC-20). Show a 1 s "Up next: Episode N" label over the lower third; announce "Episode N, <title>" in the status region | replace `#/watch/N+1` (AC-37, B-1) |
| `ended` or Next button | locked | pause, open paywall over the player for N+1 (AC-22) | push `#/unlock/N+1` |
| `ended` or Next | soon | go home, announce "More episodes are coming soon." (AC-23) | replace with `#/` (see 1.7) |
| `ended` | none (last) | end screen (1.6) | stays `#/watch/N` until user acts |
| Next button | none | button hidden on last episode; text reason "Last episode" is in the Back/label area (AC-21) | n/a |
| play() rejected on advance | any | show paused state + large visible Play button, no error text (AC-23, B-27) | none |
On auto-advance the previous episode's progress is cleared and `last` set to it (AC-17), the new episode starts at its saved position or 0 (AC-16). Focus does not move on auto-advance (the viewer may be using the keyboard on a control); the change is announced only through the status region.

### 1.4 Locked -> paywall -> unlock -> requested episode (US-6, AC-6, 22..34)
1. Request: from home row, or from player (Next / ended). Store `requested = N` in the route (`#/unlock/N`), not in memory only (B-7).
2. Paywall opens. Opener recorded for focus return (AC-27).
3. Outcomes:
   - Weekly pass: pass until now+7 d, all episodes (AC-31). Coins: only episode N (AC-31, B-8).
   - Both: close dialog, replace route with `#/watch/N`, start N, focus Back (AC-32, 42), status "Unlocked (demo, nothing was paid)." and it must not be overwritten by later messages for 5 s (queue messages; B-9, AC-43).
   - Maybe later / Esc / backdrop / browser Back: close only the dialog (AC-26, 29). If opened from home: stay on home, focus the opener row (AC-27). If opened from the player (Next/ended): go to home with focus on the row of the episode just finished or the Locked row N, progress of the finished episode kept (AC-28).
4. Reload on `#/unlock/N`: show home with the paywall open if N is locked, else replace with `#/watch/N` (AC-35).
5. Pass expiry: next load or next route change re-evaluates; a pass-unlocked episode turns Locked and a stale `#/watch/N` becomes `#/unlock/N` (AC-33).

### 1.5 Coming soon (AC-5, 23)
Row is `aria-disabled="true"` but still focusable (so screen readers find it) and activatable (so the message plays). Deep link `#/watch/N` to a soon episode: replace with `#/` + the same message.

### 1.6 Last episode end screen (AC-23)
Not a route. In the player, over the paused last frame: heading "You have reached the end of the series." (also announced), text "More episodes are coming soon." only if the catalog has soon rows, buttons "Watch again from episode 1" (primary) and "Back to episodes". Focus goes to the primary button. Back/Esc behave as normal (home). Progress for the last episode is cleared (AC-17), the home CTA then reads "Watch episode 1 again" (AC-3).

### 1.7 Back/forward summary (hash routes, ARCHITECTURE section 3; AC-35..40, B-1..4)
- home -> watch: push (+1). watch -> watch (Next/ended): `location.replace`. watch -> unlock and home -> unlock: push. Closing the paywall by UI: `history.back()` if the app pushed it, otherwise `replace('#/')`; use `history.state.appDepth` so we never leave the app. Browser Back from unlock closes only the dialog (AC-29, B-3).
- Coming-soon after auto-advance: the player route is replaced with `#/` so Back does not return to a dead player (AC-37, B-2).
- Esc: home = no-op (B-4); player = Back; paywall = close only (AC-40).
- Every route change goes through one `render(route)`; hidden flags never drive state (B-1..3).

### 1.8 Error flows (AC-52..58)
See section 6. Offline / blocked storage / bad catalog never produce a blank screen (US-9).

## 2. Layout: screens
Units are CSS px. `--gut` 16 px side gutter. Safe area: `env(safe-area-inset-*)` on all four sides in player, home footer and sheets (`viewport-fit=cover` is already set). Breakpoints are by viewport aspect and width, not device names.

### 2.1 Phone, 360x640 to 430x932 (portrait)
Home (single column, scrolls, max-width 480 centered):
| Zone | Spec |
|---|---|
| Hero | aspect-ratio 9/13, max-height 78svh (reserved, no CLS, AC-8). Image alt "" (AC-8). Gradient scrim so text is >= 4.5:1 (AC-45). At 360x640 hero is 360x520: CTA must still sit fully on screen above the fold at 640 high (hero max-height 78svh = 499 px; title 40 px). Reduce h1 to 36 px below 400 px width |
| AI badge | Top of hero text block, first thing above h1; text from `series.aiLabel`; 13 px min (AC-1, 59) |
| CTA | Full width minus gutters, min-height 52 px, 17 px bold (AC-44) |
| Episodes h2 | "Episodes" 15 px caps |
| Row | min-height 96 px (thumb 64x96), whole row is one button, padding 10; status tag at right, 13 px, text always (AC-4); title wraps, never truncated to hide status |
| Footer | AI disclosure sentence, "Test build / demo paywall" note, links Terms, Privacy (each target >= 44 px high, AC-7, 61), "Reset demo" (AC-34) |
Player (position fixed, inset 0, `100dvh`, background #000):
- Video: cover in the 0.50..0.60 aspect band, contain otherwise (U-1, AC-49).
- Top bar: Back 48x48 at left (gut 12 + safe-top), episode label ("Episode 2 · Title", 1 line, ellipsis allowed because the full text is in the `title`/aria), AI badge fixed at right (never overlaps; label ellipsizes first) (AC-14).
- No right-edge action rail (no like/share in scope). Controls stay top and bottom so thumbs reach the bottom.
- Bottom stack, from bottom: safe-bottom + 12 px; control row (CC, Mute, Next) 48 px high; 8 px gap; seek bar (hit area 44 px high, 4 px visual track, 12 px thumb); time text "0:12 / 1:05" 13 px at the seek bar's right end; captions sit above the whole stack (section 4).
- Tap area: the video minus the top bar and the bottom stack. Single tap = play/pause (AC-10). No double-tap seek in Stage 1 (reduces mistaps).
- 360x640 check: top 64 + bottom ~ 130 leaves 446 px of tappable video; captions zone 2 lines (~56 px) fits.
Paywall on phone: bottom sheet, full width, radius 20 top, max-height 90dvh with internal scroll (400% zoom, AC-46), scrim rgba(0,0,0,.6). Contents order: h2 "Keep watching", one sentence naming what is requested ("Unlock episode 3."), "Demo only. No real payment is taken." (visible, 14 px, high contrast, AC-30), AI label line, plan buttons (min-height 64), "Maybe later" (min-height 48), links Terms and Privacy (AC-61).

### 2.2 Phone landscape, e.g. 640x360 (AC-46)
Contain, video centered 202x360-high with side bars. Controls move into the side bars when the bar is >= 120 px wide, otherwise overlay the video top/bottom as in portrait. Captions stay inside the video rectangle, font reduced to 14 px. Paywall becomes a centered dialog (max-width 420, max-height 90dvh, scrolls). Home becomes the same single column (max-width 480) - no two-pane layout in Stage 1.

### 2.3 Wide desktop (contain mode, >= 768 px wide or aspect > 0.75)
- App column: 480 px max centered, body #000 behind. The player is NOT fullscreen-stretched: a 9:16 stage of height min(100dvh, 960 px), width = height*9/16, centered, video `object-fit: contain`, all overlays positioned inside that stage (not the window), so controls never float in black bars (AC-49).
- Pointer devices: controls fade in on mouse move/keyboard focus and hide after 3 s of inactivity while playing; they are always visible while paused, on focus within, and when the video has an error. Touch devices: controls shown on tap, hidden after 3 s while playing, tap on the video toggles play and shows controls.
- Paywall: centered dialog 420 px wide over the stage + scrim covering the whole window.
- Fullscreen button: out of scope.

## 3. Player controls (US-3, AC-10..14, 44)
All controls are `<button>` elements (except the seek slider), visible focus ring 2 px `--red-2` + 2 px offset (3:1 vs both the dark scrim and the video, AC-41). Hit area >= 44x44 (primary) with >= 8 px gap between targets (AC-44, WCAG 2.5.8 / 2.5.5 target).
| Control | Position | Size | Name / state | Notes |
|---|---|---|---|---|
| Back | top-left | 48x48 | "Back to episodes" | Icon arrow + no text; same as Esc and browser Back (AC-13, 40) |
| Episode label | top-center | text | n/a | Not a button |
| AI badge | top-right | 28 high | text "AI-generated" | non-interactive, always rendered, never auto-hidden (AC-14, 59, section 9) |
| Play/Pause | tap area + visible center button when paused | 72x72 | "Play" / "Pause" (name changes; no `aria-pressed`) | center button visible only when paused or on autoplay-block (AC-10, 23, B-27) |
| Seek | above control row, full width minus gutters | 44 high hit | `role="slider"`, label "Progress", `aria-valuenow` = seconds, `aria-valuemax` = duration, `aria-valuetext` "0:12 of 1:05" (AC-12, B-19) | Pointer events with capture for tap and drag/scrub, touch-action: none on the bar; keyboard below |
| CC | bottom row, left | 48x48 | "Captions on" / "Captions off" with `aria-pressed` and visible text label "CC" (not icon only) | toggles `settings.captions` (U-3) |
| Mute | bottom row, center-left | 48x48 | "Mute" / "Unmute"; icon is inline SVG, not emoji (B-29) | persists (AC-11) |
| Next | bottom row, right | min 48x48 with text "Next" | "Next episode"; hidden on last episode (AC-21) | When next is locked, label stays "Next"; paywall explains |
Seek keyboard (AC-12): Left/Right = -/+5 s, Shift+Left/Right or PageDown/PageUp = -/+10 s, Home/End = 0/duration, all clamped and `preventDefault`ed. Global shortcuts when focus is not in a dialog and not on a text-like control: Space or K = play/pause (never when the paywall is open, B-6), M = mute, C = captions, N = next. Shortcuts are listed in a small "Keyboard" disclosure in the home footer (SC 2.1.4: single-character shortcuts only active on the player screen and documented).
Tab order in player: Back, Play (when visible), Seek, CC, Mute, Next. The tap-area is NOT in the tab order (tabindex -1, `aria-hidden`); Space handles play/pause and the real Play/Pause is the center/bottom control (removes v0's hidden duplicate button).
Control auto-hide never hides a focused control.

## 4. Safe area and captions placement
- Insets: top bar padding-top = safe-top + 8; bottom stack padding-bottom = safe-bottom + 12; left/right = max(16, safe-left/right) (landscape notch).
- Caption box: horizontally centered, max-width 88% of the stage, bottom offset = bottom stack height + 12 px (so captions never overlap the seek bar or control row), font 18 px at 360 wide up to 22 px at 430+ wide, white text on rgba(0,0,0,.72) box, line-height 1.3, max 2 lines (clip at 3 and keep the rest of the cue for next cue). Contrast >= 4.5:1 (AC-45). When the bottom stack auto-hides, the captions drop to safe-bottom + 24.
- Burned-in placeholder videos: the app's captions are not drawn for episodes with `captions:"burned"` (avoids double captions) (AC-48).
- Captions text is `aria-hidden` (video audio is the primary channel; announcing every cue would double the screen reader output). The CC button name carries the state.

## 5. State machines

### 5.1 Player
States: `idle` -> `loading` -> `ready/playing` <-> `paused` -> `ended`; plus `buffering`, `error`, `blocked`, `endscreen`, `gated` (paywall open).
| From | Event | To | Effects |
|---|---|---|---|
| idle | route `watch/N` entitled | loading | set src, poster, restore time if 3 s <= saved <= dur-3 s (AC-16), show spinner after 400 ms, focus Back |
| loading | `loadeddata` + play() ok | playing | hide spinner |
| loading | play() rejected (NotAllowedError) | blocked | paused state, big Play button, no error (AC-23, B-27) |
| loading/buffering | `error`, or `stalled`/`waiting` > 10 s with no `timeupdate` | error | message + Try again (AC-54, B-11) |
| playing | `waiting` | buffering | spinner after 400 ms; back to playing on `playing` |
| playing | pause (user/tap/Space) | paused | save progress (AC-16), show center Play, controls pinned |
| playing/paused | `ended` | ended | clear progress, set last (AC-17), compute `nextAction()` -> play/gated/home/endscreen |
| any | `visibilitychange`=hidden / `pagehide` | paused | save progress only; no autoplay on return (viewer presses Play) |
| any | route leaves watch | idle | pause, save, `removeAttribute(src)`, `load()` (AC-15) |
| error | Try again | loading | reuse same episode; if offline add text (AC-58) |
Never: a `timeupdate` from the old src writes to the new episode (guard with an epoch counter, AC-18, B-15).

### 5.2 Paywall
States: `closed` -> `open(N, opener)` -> `closing` -> `closed`; or `open` -> `unlocking` -> `closed` + route `watch/N`.
- Enter: push `#/unlock/N`, set app root `inert`, remember opener, pause video, `aria-modal` dialog, focus first control (section 8).
- Exit variants: unlock -> replace route to `#/watch/N`; dismiss -> pop route; always remove `inert`, then restore focus (section 8). If `N` is not locked at entry (race, other tab), skip the dialog and go to `watch/N` (B-26).
- Plan buttons disable themselves for 300 ms after press (no double-unlock).

### 5.3 Captions
States: `unavailable` (no VTT / burned-in / track failed) | `off` | `on`. Setting `captions` boolean (default true) is global and persists; `unavailable` is per episode and overrides display only. VTT load failure -> `unavailable`, CC button disabled with name "Captions are not available for this episode", no error toast (a one-time status message is allowed). Toggle announces "Captions on"/"Captions off" via the status region. Captions state survives episode change and reload. Corrupt stored value -> default true (AC-57).

## 6. Empty, loading and error states
| State | Where | Content | Focus / a11y |
|---|---|---|---|
| Catalog loading | Home | Skeleton: hero block with reserved size, 3 gray rows, `aria-busy="true"` on the main region, visually hidden "Loading". Only after 300 ms; faster loads show nothing extra | none |
| Catalog error (AC-52, B-12) | Home area; footer and AI label remain | h2 "Can't load ROOM 12", p "Check your connection and try again.", button "Try again", AI line | focus Try again; message in `role="alert"` once |
| Offline first visit w/o cache | Same | Add "You appear to be offline." (AC-58) | same |
| Zero episodes (AC-53) | Home | Hero kept, list replaced by "No episodes yet." | no CTA |
| Missing poster (AC-55, B-28) | Hero/rows | Neutral panel with `--panel` fill, same aspect; never `src=""` | alt "" |
| Video loading | Player | Centered spinner after 400 ms over poster; text "Loading episode" in the status region | none |
| Buffering | Player | Same spinner, controls remain usable | polite status "Buffering" once per 10 s max |
| Video error (AC-54, B-11) | Player, over poster | h2 "This episode could not be played.", optional "You appear to be offline." (AC-58), buttons "Try again" (primary), "Back to episodes" | focus Try again; `role="alert"` |
| Autoplay blocked | Player | Big Play button, no text | focus stays on Back |
| Storage unavailable (AC-56) | Status region, once per session | "Progress can't be saved in this browser." persists 8 s then clears; also a muted line in the footer | polite |
| Corrupt data (AC-57) | silent | defaults used | n/a |
Spinner is a 2 px ring; under reduced motion it becomes a static ring with the word "Loading" (section 10).

## 7. Status messages (AC-43, B-20)
One persistent `<div role="status" aria-live="polite" aria-atomic="true">` present from first paint, visually either empty or a toast. Update its text (never toggle `hidden` on the live region itself; a child toast element may fade). Messages queue; each stays >= 5 s, with a close button (44x44) while visible, and is not removed on hover/focus (WCAG 2.2.1). Position: bottom, above the control stack in player (bottom offset = stack height + 12), above safe-bottom on home; never over the seek bar or captions (captions win; toast sits above captions). Errors that need action use `role="alert"` inside their own region, not the toast.

## 8. Focus management (AC-9, 24..27, 41, 42; B-5, B-10)
1. One `focus.js` rule set; every screen change calls `focusTarget(route, cause)`.
2. Home first load: focus stays on `<body>` but skip link "Skip to episodes" is the first tab stop; no auto-focus (avoids on-screen keyboard/scroll jump).
3. Home -> player: focus Back (AC-9). Player -> next episode (auto): focus unchanged. Next button press: focus stays on Next (hidden on last: move to Back).
4. Player -> home: focus the row of the episode left; if that row is gone, the primary CTA (AC-13, 42). Do not rebuild the list (B-10); `scrollIntoView({block:"center"})` with `behavior:"auto"` when reduced motion.
5. Paywall open: set `inert` on `#app` children except the dialog host (fallback if `inert` unsupported: `aria-hidden` on siblings + keydown trap on Tab/Shift+Tab); move focus to the dialog heading's first interactive control, i.e. "Weekly pass" (AC-25). Esc, backdrop tap, "Maybe later" close (AC-26). Focus returns to the saved opener; if the opener no longer exists (unlock path, auto-advance) go to the rules in 1.4 (AC-27, 32).
6. Player error: focus "Try again". Endscreen: focus "Watch again".
7. Route announcements: update `document.title` per screen (AC-47) and set an `aria-live` message for episode changes; do not move focus for announcements.
8. Focus ring never removed; `:focus-visible` only; ring color tested on video frames (use 2 px dark outer + 2 px light inner ring for 3:1 on any background, AC-41).
9. After Esc closes the paywall, focus is explicit (opener), never `<body>` (B-6).

## 9. AI label and demo label: always visible (AC-14, 30, 59, 60)
- Home: badge above h1 in the hero (not removable), footer sentence (AC-7).
- Player: top-right "AI-generated" badge, 11 px min and 4.5:1 contrast on its own dark chip so it works on any frame; the badge is exempt from auto-hide and remains while paused, buffering, in error and endscreen states. In landscape/contain it sits in the video stage corner. Count: it is in the DOM as plain text (not an image) so screen readers read it once on entering the player.
- Paywall: line "AI-generated fictional series" under the heading and "Demo only. No real payment is taken." right above the plan buttons, both visible without scrolling at 360x640 (sheet content is limited to ~300 px; if the sheet scrolls, those two lines are the first two). Each plan button carries a "Demo" pill. The dialog scrim is at most 60% opaque so the badge behind stays visible (AC-30).
- Demo marker: persistent small "Demo build" chip in the home hero top-left and in the unlock status message "Unlocked (demo, nothing was paid)."; "Reset demo" in the footer asks confirmation in a small dialog with the same focus rules (AC-34).
- Never hide labels via media queries or controls auto-hide; test at 320 px and 400% zoom (AC-46).

## 10. Reduced motion (AC-50, 51, B-22)
`@media (prefers-reduced-motion: reduce)`: `*, *::before, *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important }`. Specific behaviour: controls auto-hide becomes an instant toggle, "Up next" label and toast appear/disappear without fade, pause mark is shown statically, spinner is a static ring, sheet appears without slide, hero has no parallax. Autoplay: first episode only starts after a user gesture in all modes; auto-advance between episodes remains (it is the product), but the "Up next" label is shown for 1 s without transition. No UI element flashes (AC-51); the only change at 1 Hz or slower.

## 11. Touch and pointer targets (AC-44, WCAG 2.5.8/2.5.5)
- Primary player controls 48x48 (min 44). Seek bar hit area 44 px tall, full width. Plan buttons >= 64 high. Episode rows >= 96 high. CTA >= 52.
- Footer links: min-height 44, inline links separated by >= 8 px.
- Minimum spacing between adjacent targets 8 px. No target smaller than 24x24 anywhere (AC-44), including close "x" in the toast (44x44).
- Seek: the 4 px visual track grows to 6 px on focus/drag; thumb 14 px visible, but hit-test is the full 44 px strip. Use `touch-action: none` on the strip only while dragging; vertical page scroll is not needed in the player.
- Avoid edge conflicts: keep hit targets >= 16 px from the left screen edge on iOS (back-swipe). The Back button is inset by gutter 16.

## 12. Contrast and typography notes (AC-45, B-29)
- Muted text `#a29fa8` on `#0b0b0e` ~ 7:1; on `--panel #15151b` ~ 6.4:1 (hand estimate, verify). Tag text colours (`#79d68f`, `#ffb5b8`) on `--bg` are > 4.5:1 estimated; tag borders `#2d5a3a`/`#5a2d30` fail 3:1 as non-text contrast but the text conveys the state (AC-4), so borders are decorative.
- Text over video/hero: always on a scrim (>= 0.55 black) or an own chip. Do not rely on video frames for contrast.
- Body 16 px, min 13 px for tags/footers, line-height 1.45; text scales with browser font size up to 200% without loss (use rem for text; px only for hit areas).
- Status words (Free/Unlocked/Locked/Soon) have an icon (check/lock/clock) in addition to colour (AC-4).
- Emoji glyphs are replaced by inline SVG icons with `aria-hidden` and `currentColor` (B-29).

## 13. Copy table (short, plain; wording owner-editable)
| Place | Text |
|---|---|
| Primary | "Watch episode 1" / "Continue episode N" / "Watch episode 1 again" |
| Soon | "This episode is coming soon." |
| End of catalog | "You have reached the end of the series." |
| Soon after last | "More episodes are coming soon." |
| Paywall title | "Keep watching" ; body "Unlock episode N." |
| Weekly | "Weekly pass" / "All episodes for 7 days" (+ Demo) |
| Coins | "Coins" / "Unlock this episode only" (+ Demo) |
| Demo | "Demo only. No real payment is taken." |
| After unlock | "Unlocked (demo, nothing was paid)." |
| Video error | "This episode could not be played." ; offline add-on "You appear to be offline." |
| Catalog error | "Can't load ROOM 12" / "Try again" |
| Storage | "Progress can't be saved in this browser." |
| Captions | "Captions on" / "Captions off" / "Captions are not available for this episode" |

## 14. Verification checklist for QA (derived)
Keyboard-only pass of every flow in section 1; 360x640, 412x915, 430x932, 640x360, 1280x800; 320 px at 400% zoom; reduced-motion emulation; offline; blocked storage; broken mp4; VTT 404; locked-deep-link; double unlock; pass expiry via injected clock; 5-episode sequence then one Back press (AC-37). Each result recorded against the AC id.
