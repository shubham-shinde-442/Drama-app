# ROOM 12 app: product SPEC (Stage 1)
Status: DRAFT for owner approval (spec gate), 2026-11-14. Owner: product/architecture agent.
Code citations refer to the v0 files in `app/` as read on 2026-11-14. "Suspected" = read but not run (the v0 player and paywall flows are untested).

## 1. Goal
A phone-first web app that hosts and plays vertical (9:16) AI-generated micro-drama episodes made elsewhere by the owner: a few free episodes, then a paywall. Stage 1 proves the viewing experience, accessibility and performance at zero cost with no backend.

## 2. Non-goals
- Making or editing videos (owner does this; `pipeline/` is separate).
- Real payments, accounts, cross-device sync, analytics, ads, comments, search, multiple-series browsing (one series, "ROOM 12", is enough for Stage 1; the data model allows more later).
- Native apps. Downloads for offline viewing of videos.

## 3. Stage 1 scope (in)
1. No backend, no cost: plain static files (HTML, CSS, ES modules, JSON, mp4/jpg). No third-party scripts, fonts, trackers or CDNs.
2. Local state only: `localStorage` in the viewer's browser (progress, last episode, demo unlock, settings). Nothing leaves the device.
3. Offline-friendly PWA basics: web manifest, installable on a phone, service worker caching the app shell and catalog (not videos, see ARCHITECTURE section 7), offline page with a clear message.
4. Demo paywall: takes no payment, asks for no personal data, is labelled "Demo" on every surface that shows a plan, and unlock is a local flag only.
5. AI-generated label always visible (home, every player frame, paywall, footer, store/manifest description).
6. Terms and Privacy as clearly marked PLACEHOLDER pages reachable from the home footer and the paywall. They are not legal advice and must be replaced before any public launch.
7. Accessibility target: WCAG 2.2 Level AA (all A and AA success criteria that apply to this UI).
8. Performance budget (phone, mid-range Android over throttled "Slow 4G", unverified until measured): first interactive home screen with app shell <= 150 KB transferred (HTML+CSS+JS+catalog, excluding images/video); LCP <= 2.5 s; no layout shift from the hero (CLS <= 0.1); video starts playing <= 3 s after tap on Slow 4G when the file is <= 6 MB for the first 30 s (owner encodes; see open question Q4); JS main-thread long tasks <= 50 ms during playback; localStorage writes during playback <= 1 per 5 s.
9. Browser support (target): last 2 major versions of Safari iOS, Chrome Android, Chrome/Firefox/Safari desktop (unverified; to be confirmed in QA).

## 4. User stories
- US-1 As a viewer, I open the app and immediately see the series, an AI-generated label, and a button to start or continue.
- US-2 As a viewer, I tap an episode and it plays full-screen, vertical, with sound after my tap.
- US-3 As a viewer, I can pause, seek, mute and go back, with touch or keyboard.
- US-4 As a viewer, when an episode ends the next one starts, or I am told clearly why it cannot (locked, coming soon, finished).
- US-5 As a viewer, I resume where I stopped after closing the tab.
- US-6 As a viewer, I hit a paywall after the free episodes, understand it is a demo, and can dismiss it or unlock for the demo.
- US-7 As a viewer using a keyboard or screen reader, I can do all of the above.
- US-8 As a viewer with motion sensitivity, I am not subjected to non-essential animation.
- US-9 As a viewer on a bad connection or blocked storage, I get a clear message instead of a blank screen.
- US-10 As the owner, I add an episode by editing `catalog.json` and dropping files in `media/`, with no code change.
- US-11 As the owner, I can see that nothing is paid, tracked or sent anywhere.

## 5. Terminology
Playable episode: has a `video` field. Coming-soon episode: no `video`. Free episode: `n <= series.freeEpisodes`. Locked: playable, not free, not unlocked. Entitled: free or unlocked. "Paywall" = the dialog `#paywall` (index.html:49).

## 6. Acceptance criteria
Each criterion is verified by the method in brackets: U = unit test (node:test), M = manual on a phone-size browser, A = automated browser check if available (see ARCHITECTURE section 8), and any is acceptable unless stated.

### 6.1 Home
- AC-1 On load with a valid catalog, the home screen shows series title (single `<h1>`), tagline, the AI label text from `series.aiLabel`, hero image, primary button, and one list item per catalog episode in order. [M/A]
- AC-2 With no saved progress the primary button reads "Watch episode 1"; with a saved last episode N > 1 it reads "Continue episode N" and N must be an entitled, playable episode, otherwise it falls back to the first entitled playable episode. [U for selection logic]
- AC-3 If the last-watched episode finished (progress cleared by `ended`), the primary button targets the next entitled playable episode; if there is none, it reads "Watch episode 1 again". [U]
- AC-4 Each episode row states, in text and not by colour alone: number, title, and exactly one status among "Free", "Unlocked", "Locked", "Soon". [M/A]
- AC-5 Activating a "Soon" row does not navigate and announces "This episode is coming soon." in the status region. [M/A]
- AC-6 Activating a "Locked" row opens the paywall (AC-24) and records the requested episode number. [M/A]
- AC-7 The footer shows the AI disclosure sentence, the "Test build / demo paywall" note, and links to Terms and Privacy (AC-61). [M]
- AC-8 Home hero image has empty alt (decorative) and does not cause layout shift (width/height or aspect-ratio reserved). [M]

### 6.2 Player basics
- AC-9 Activating an entitled playable episode shows the player full-viewport, plays the video from the saved position (AC-16) or 0, and moves keyboard focus to the player Back button. [M/A]
- AC-10 Play/pause toggles by tapping the video area, pressing Space or K when focus is not on another button, and activating a labelled play/pause button whose accessible name reflects the action ("Pause" while playing, "Play" while paused). [M/A]
- AC-11 A mute button toggles `video.muted`; its accessible name is "Mute" or "Unmute" and its visible icon matches; muted state persists across episodes within the session and in the `settings` key (ARCHITECTURE section 4). [M/A]
- AC-12 Seek bar: pointer click or drag sets `currentTime` proportionally; ArrowLeft/ArrowRight seek -/+5 s; Home/End jump to start/end; the control is a `role="slider"` with `aria-valuenow` = seconds elapsed and `aria-valuetext` like "0:12 of 1:05". Seeking never produces a value outside 0..duration. [U for clamp, M]
- AC-13 The Back control (button and browser Back and Esc) returns to home with the episode list scrolled to and focus on that episode's row. [M/A]
- AC-14 A visible "AI-generated" badge is present on the player at all times while the controls are shown and when paused. [M]
- AC-15 Leaving the player (any route) pauses the video and releases it (`src` removed, `load()` called) so no background network or audio continues. [A/M]

### 6.3 Progress and resume
- AC-16 Progress per episode is saved at most once every 5 s of playback and also on pause, on `visibilitychange` to hidden and on `pagehide`. Reopening the episode seeks to the saved time if it is >= 3 s and <= duration - 3 s, otherwise starts at 0. [U for rule, M]
- AC-17 When an episode ends, its saved progress is removed and "last watched" is set to that episode. [U]
- AC-18 Switching episodes never writes the previous episode's time to the new episode's key. [U/A]
- AC-19 Progress for episode 1 survives closing and reopening the browser tab (same browser profile). [M]

### 6.4 Next episode
- AC-20 When an entitled playable next episode exists, `ended` starts it automatically within 1 s, with no extra history entry (AC-39) and a visible, announced "Episode N" label update. [M/A]
- AC-21 The "Next" button does the same as AC-20 immediately, and is hidden or disabled with a text reason on the last catalog episode. [M/A]
- AC-22 If the next episode is locked, ending or pressing Next pauses the video and opens the paywall for that episode; the player stays behind it. [M/A]
- AC-23 If the next episode is coming soon, the app returns to home and announces "More episodes are coming soon." If the current episode is the last in the catalog, it returns to home and announces "You have reached the end of the series." Autoplay-blocked by the browser (play promise rejected) shows the paused state with a visible Play button and no error. [M/A]

### 6.5 Paywall (demo)
- AC-24 The paywall is a modal dialog (`role="dialog"`, `aria-modal="true"`, labelled by its heading). While open, the rest of the page is inert (`inert` attribute or equivalent) and not reachable by Tab or screen reader. [M/A]
- AC-25 On open, focus moves to the dialog's first control; Tab and Shift+Tab cycle only within the dialog. [M/A]
- AC-26 Esc, the "Maybe later" button, and a backdrop tap each close the dialog. [M/A]
- AC-27 On close without unlocking, focus returns to the element that opened it (episode row, Next button, or the player Back button if opened by auto-advance). [M/A]
- AC-28 Closing the paywall that was opened from the player by auto-advance or Next returns the viewer to home (not to a paused frame of the old video) and does not lose the current episode's progress. [M/A]
- AC-29 The browser Back button closes the paywall (one press) and does not leave it displayed over another screen. [M/A]
- AC-30 The paywall text includes, visible and not hidden behind interaction: "Demo only. No real payment is taken." and the AI label is still visible on the page behind or inside it. [M]
- AC-31 Plan buttons: "Weekly pass" unlocks all episodes for 7 days from the device clock; "Coins" unlocks only the requested episode. Both are demo actions that take no input other than the button press (no card, name, email). Copy states exactly what each does. [U for entitlement logic, M]
- AC-32 After a demo unlock the paywall closes, the viewer lands in the episode they requested (not home), focus goes to the player Back button, and an announcement "Unlocked (demo, nothing was paid)." is made. [M/A]
- AC-33 Entitlement persists after reload. After the weekly demo pass passes its expiry (tested by injecting a clock), the episode becomes Locked again and nothing breaks. [U]
- AC-34 A "Reset demo" control (settings area on home, or footer) clears pass, coins unlocks and progress after a confirmation. [M]

### 6.6 History and back button
- AC-35 Navigation uses URLs: home is `#/`, player is `#/watch/N`, paywall is `#/unlock/N`; the scheme is in ARCHITECTURE section 3. Reloading on `#/watch/N` re-opens that episode if entitled, else shows home (and paywall if locked). [U for route parsing, M]
- AC-36 Starting at home, opening ep 1, then Back returns to home in one press and a second Back leaves the app (or does nothing at the browser's first entry). [M/A]
- AC-37 Auto-advance and Next replace the current history entry, so after watching episodes 1 to 3 in sequence one Back press returns to home. [M/A]
- AC-38 Back while the paywall is open closes the paywall only (AC-29). Forward does not reopen a closed player or paywall unexpectedly with stale state. [M]
- AC-39 History length increases by at most 1 per open of the player from home and by 0 for episode-to-episode transitions. [A]
- AC-40 Esc on home does nothing. Esc in the player returns to home (equivalent to Back button); Esc in the paywall closes the paywall only. [M/A]

### 6.7 Keyboard and screen reader
- AC-41 Every control is reachable and operable by keyboard in a logical order; no keyboard trap other than the intended paywall modal; visible focus indicator with contrast >= 3:1 against adjacent colours (WCAG 2.4.7, 2.4.11, 1.4.11). [M]
- AC-42 Focus is never lost to `<body>` after a screen change: on entering the player focus goes to Back; on returning home focus goes to the originating row or the primary button. [M/A]
- AC-43 Status messages (toast) use a persistent live region whose text is changed, not a region that is shown/hidden, and auto-dismiss is not shorter than 5 s or is dismissible. [M]
- AC-44 All interactive targets are at least 24x24 CSS px (WCAG 2.5.8), and the player primary controls at least 44x44. [M]
- AC-45 Text contrast >= 4.5:1 (normal) and >= 3:1 (large) for all UI text, including tags, badge and muted text, in all states (1.4.3). [M with a contrast tool]
- AC-46 Page is usable at 320 CSS px width, 400% zoom, and in landscape without loss of content or function (1.4.4, 1.4.10). On landscape phones the player shows the video letterboxed without cropping captions. [M]
- AC-47 Language is declared (`lang="en"`), page title reflects the screen (home: series title; player: "Episode N - title - ROOM 12"). [M]

### 6.8 Captions and media
- AC-48 Every playable episode has captions: either burned in (open captions, pipeline overlay) or a WebVTT `<track kind="captions">`. The catalog field `captions` records which (`"burned"` or a VTT path). An episode without it is flagged in a catalog validation test. [U/M]
- AC-49 Video is displayed with the full frame visible (no cropping of burned-in captions) on any viewport aspect ratio from 9:16 to 9:21. [M]

### 6.9 Reduced motion
- AC-50 Under `prefers-reduced-motion: reduce`: no CSS transitions or animations run, no auto-scrolling smooth behaviour, and the toast and pause mark appear without fade. Autoplay still requires a user action to start the first episode. [M with emulation]
- AC-51 Nothing flashes more than 3 times per second in UI chrome (2.3.1); episode content is the owner's responsibility. [M]

### 6.10 Error states
- AC-52 Catalog fetch fails (network error, non-2xx, invalid JSON, or schema validation failure): the page shows a heading, a plain-language message, and a "Try again" button; the AI label and footer links remain; console shows one error, not a thrown exception. [U for validator, M with blocked request]
- AC-53 Catalog with zero episodes shows "No episodes yet." without exceptions. [U]
- AC-54 A video that fails to load or decode (`error` event, or `stalled` for > 10 s with no progress) shows in the player "This episode could not be played." with "Try again" and "Back to episodes" buttons; focus moves to "Try again". [M with broken file]
- AC-55 Video and poster 404s do not break the home list; a missing poster shows a neutral placeholder and keeps layout. [M]
- AC-56 `localStorage` unavailable or throwing (blocked cookies, private mode, quota): the app works for the session using in-memory state; a one-line notice "Progress can't be saved in this browser." is shown once per session in the status region. No uncaught exception. [U with a throwing storage stub, M]
- AC-57 Corrupt stored data (invalid JSON, wrong types, unknown version) is discarded for that key and defaults are used, without exceptions. [U]
- AC-58 Offline with the service worker active: home loads from cache; starting an uncached episode shows the AC-54 message with the extra text "You appear to be offline." [M]

### 6.11 AI disclosure and legal placeholders
- AC-59 The text "AI-generated" appears in the home hero badge and on the player (AC-14), and the footer sentence in AC-7 is present; none can be dismissed. [M]
- AC-60 The manifest `description` and the page `<meta name="description">` contain "AI-generated". [U/M]
- AC-61 Terms and Privacy pages exist, are linked from home footer and from the paywall, state "PLACEHOLDER - not legal advice - to be replaced before launch", and the Privacy placeholder states what Stage 1 does (no accounts, no data sent, local storage only). [M]
- AC-62 No network request goes to any origin other than the app's own (checked with the Network panel on a full session: load, play 2 episodes, paywall, unlock). [A/M]
- AC-63 CSP header or meta (ARCHITECTURE section 9) is present and the app functions with it; no CSP violations in the console in a full session. [M]
- AC-64 No cookies are set and nothing is written to storage other than the keys in ARCHITECTURE section 4. [M]

### 6.12 Quality gates
- AC-65 All unit tests pass with `node --test` and no dependencies installed. [U]
- AC-66 Zero console errors or warnings in a full session on Chrome desktop emulating a phone. [M]
- AC-67 Lighthouse (or equivalent) accessibility score >= 95 and no WCAG 2.2 AA failures found by manual audit. [M] (Lighthouse is a free tool; availability unverified.)
- AC-68 Performance budget in section 3 item 8 met and recorded in `docs/app/qa/`. [M]

## 7. KNOWN BUGS AND RISKS in v0 (found by reading)
Severity: H high, M medium, L low. All are "suspected" unless stated, because the player and paywall flows have not been run.

| # | Sev | Finding | Where | Maps to |
|---|---|---|---|---|
| B-1 | H | `history.pushState` on every `openEpisode`, including auto-advance and Next, so a stack of N entries builds up. Back then fires `popstate` -> `closePlayer`, which is a no-op once the player is hidden, so further Back presses appear dead and the viewer needs several presses to leave. | app.js:64, :79, :108, :100 | AC-36..39 |
| B-2 | H | `closePlayer` called directly (last episode, coming-soon, "Maybe later") never pops the entry pushed at :64, leaving a stale forward/back entry. | app.js:69, :75, :77, :107 | AC-36, 37 |
| B-3 | M | `popstate` only closes the player. It never closes the paywall, so Back while the paywall is open (from the player) hides the player but leaves the paywall over home. Forward never reopens anything. | app.js:108, :82-83 | AC-29, 38 |
| B-4 | M | Esc on home calls `history.back()`, which can navigate the viewer out of the app (to the previous site). | app.js:110 | AC-40 |
| B-5 | H | Paywall: focus moved to `#planWeek` but no focus trap, background not `inert`, no focus return on close; Tab reaches the player controls behind. `aria-modal` does not enforce this in all browsers. | app.js:82-83, index.html:50 | AC-24..27 |
| B-6 | M | Space shortcut can fire while the paywall is open if focus is on `<body>` (after Esc or a click on the backdrop), toggling the video underneath. | app.js:111 | AC-10, 24 |
| B-7 | H | Unlock flow: if the paywall was opened from home (`cur === -1`) the requested episode is not opened; home just re-renders and the viewer must tap again. The requested episode number is never stored. | app.js:84-86 | AC-32 |
| B-8 | M | Both plan buttons call the same `unlock()`, and the flag is a permanent boolean. "Weekly pass for 7 days" never expires; "Coins: one episode at a time" unlocks everything. Copy and behaviour disagree. | app.js:84-86, :106; index.html:53-54 | AC-31, 33 |
| B-9 | M | After unlock the "Unlocked (demo...)" toast is overwritten by the next-episode flow if that goes to "coming soon". Minor, but the demo label is lost. | app.js:85-86, :77 | AC-32 |
| B-10 | H | `closePlayer` re-renders home (rebuilds the list), destroying the focused element; focus falls to `<body>`. On entering the player focus is also not moved. Keyboard and screen reader users lose position. | app.js:67-71, :56-58 | AC-9, 13, 42 |
| B-11 | M | No `error`, `stalled` or `waiting` handlers on the video: a bad file leaves a black screen with no message. Only `play()` rejection is handled. | app.js:63 (only catch), no listener | AC-54 |
| B-12 | M | Catalog failure handler replaces the whole `#home` content with text, deleting the elements other code looks up by id; no retry; no `r.ok` check so a 404 HTML page gives a JSON parse error and the same generic message. | app.js:114-115 | AC-52 |
| B-13 | M | Catalog with zero episodes throws at `first.poster` (`cat.episodes[0]` undefined). No schema validation of catalog fields (e.g. `freeEpisodes` missing => `n <= undefined` is false, everything locked). | app.js:21, :13 | AC-52, 53 |
| B-14 | M | Writes to `localStorage` on every `timeupdate` (about 4 per second), synchronous main-thread work, battery cost, and the `progress` object is rewritten whole. | app.js:94 | AC-16 |
| B-15 | M | Stale `timeupdate`/reset-to-0 on `src` change can overwrite the new episode's saved progress with 0 before leaving (event ordering not verified). Resume restore is only set by `onloadedmetadata` and skipped if saved time is within 2 s of the end. | app.js:59-62, :89-95 | AC-18 |
| B-16 | L | Progress is not saved on pause, `visibilitychange` or `pagehide` (only on `timeupdate`), and `r12_last` is set on open, not when finishing. "Continue episode N" after finishing N replays N from 0 instead of offering N+1. | app.js:56, :27-29, :96 | AC-3, 16, 17 |
| B-17 | M | Stored values are trusted: if `r12_progress` parses to `null` or a non-object (storage tampering/other app), `progress[e.n]` throws and playback never starts. `r12_last` can point to a locked episode index after a reset (resume path does not re-check entitlement before label; open does). No key versioning. | app.js:8, :26-28, :60 | AC-57 |
| B-18 | L | Player is not cleaned up: `v.src` stays set after close, so the browser may keep buffering; `v.onloadedmetadata` is overwritten on every open (OK) but never cleared. | app.js:67-71 | AC-15 |
| B-19 | M | Seek bar: click only (no pointer drag, no touch-drag scrub), keyboard handler lacks Home/End/Page keys and `preventDefault`, `aria-valuenow` is a percentage with no `aria-valuetext`; `.bar::before` is absolutely positioned with no positioned ancestor of its own (renders relative to `#player`). Layout correctness not verified. | app.js:103-105; style.css:48-49; index.html:41 | AC-12 |
| B-20 | M | Toast is a live region that is toggled with `hidden`; display-none to visible changes are often not announced by screen readers. Auto-dismiss at 2.2 s is below the 5 s guidance. | app.js:15-18; index.html:59 | AC-43 |
| B-21 | M | `object-fit: cover` on the video crops the frame on viewports taller or wider than 9:16 and can cut burned-in captions; no landscape handling. | style.css:40 | AC-46, 49 |
| B-22 | L | Reduced motion rule disables only `transition`; nothing in v0 animates, so the rule is correct but incomplete for future `animation` and smooth scroll. | style.css:64 | AC-50 |
| B-23 | L | `meta.innerHTML` is used with `e.n`; safe today because `n` is trusted numeric catalog data, but a pattern that turns into XSS if catalog data ever comes from a server or user. Other fields use `textContent`. | app.js:38 | ARCH section 9 |
| B-24 | M | No manifest, no service worker, no icons, no offline handling, so "offline-friendly PWA" is not met. Placeholder videos are 4 to 8.5 MB each (ep1.mp4 8,483,814 bytes), over the performance budget for the first 30 s on slow links. | app/ listing; index.html (no manifest link) | AC-58, 68 |
| B-25 | M | No CSP, no terms/privacy pages, no meta description, no per-screen title, no deep links (pushState has no URL, so reload always returns to home and state `{ep}` is never read). | index.html:3-9; app.js:64, :108 | AC-35, 47, 61, 63 |
| B-26 | L | Unlocked flag is shared by all tabs but never synced (`storage` event not handled); two tabs can disagree. | app.js:8, :85 | low priority |
| B-27 | L | Autoplay chaining (`ended` -> `next` -> `play()`) relies on the first user gesture; some browsers (iOS Safari) may block unmuted play on auto-advance. The `catch` only shows the pause mark, with no Play button and no explanation. | app.js:63, :96 | AC-23 |
| B-28 | L | `src=""` on hero image when poster missing; empty `src` can trigger a request in some browsers. `catalog.json` `note` field is internal text shipped to clients. | app.js:25; catalog.json:9 | AC-55 |
| B-29 | L | The "Next" button label in markup (index.html:44) uses an arrow glyph and the Mute button an emoji (index.html:43) as text content; emoji rendering differs per device and mute is re-set with `textContent` (app.js:102). Visual consistency, not a blocker. | | |
| R-1 | Risk | Burned-in captions: if captions are burned in by the pipeline they cannot be resized or translated; WCAG 1.2.2 is met by open captions but 1.4.4 resize does not apply to them. Decide per Q5. | | |
| R-2 | Risk | Any real use of a pass/coins without a backend is trivially bypassed (edit localStorage). Acceptable only because the paywall is a labelled demo. | | |
| R-3 | Risk | Hosting free tiers may not allow serving many MB of video. See `docs/app/COSTS.md` (written by another agent). Not assessed here. | | |

## 8. Out of scope
- Stage 2 (backend spike; contract only in ARCHITECTURE section 6): accounts or anonymous device sessions, server-side entitlements, progress sync, signed video URLs, admin upload.
- Stage 3 (monetisation; owner approval, test mode only): payment provider, coins purchase, weekly subscription billing, receipts, refunds, taxes, age and identity checks.
- Stage 4: analytics, encoding ladder/HLS, backups, moderation, notifications.
- Localisation beyond English, dark/light theme switch (app is dark only in Stage 1; contrast requirements still apply).

## 9. Open questions for the owner
- Q1 Weekly pass in the demo: expire after 7 days by device clock (recommended, shows the real behaviour), or never expire?
- Q2 "Coins" in the demo: unlock only the requested episode (recommended) or show a fake balance with a price per episode (more realistic, more code)?
- Q3 Free episode count: the catalog says 2 for testing and 5 planned (catalog.json:8-9). Which value ships in Stage 1?
- Q4 Video format target: file size/bitrate per episode, 720x1280 H.264 + AAC with `faststart`? Without HLS, a 60-90 s episode at ~2 Mbps is ~15-23 MB; is that acceptable for the host chosen? (Hosting is an owner decision, see COSTS.md.)
- Q5 Captions: keep burned-in captions only, or also supply WebVTT for every episode (better accessibility, translatable, needs extra work)?
- Q6 Is `object-fit: contain` (letterboxed) acceptable on non-9:16 screens, or should the app crop (cover) and the pipeline keep captions inside a safe zone?
- Q7 Series naming/branding: is "ROOM 12" the final public title? Any name collision check is unverified.
- Q8 Terms and Privacy: will you provide text or a lawyer-reviewed template later? Stage 1 ships placeholders only.
- Q9 Target countries/age rating (affects Stage 3 payments and AI-disclosure rules; not researched here, unverified).
- Q10 Should Stage 1 remain a single series, or should the home become a list of series now?
