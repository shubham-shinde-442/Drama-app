# ROOM 12 visual design (Stage 1)
Companion to `tokens.css` (same folder). Dark only, system font stack, no external assets, no dependencies. Status: proposal for the lead; nothing in `app/` was edited.

## 1. Rationale and theme decision
Mood: a dim hotel corridor with one red light. Near-black surfaces (`--c-bg` #0b0b0e), warm off-white text, one signal red used for the primary action only, so the eye always lands on "Watch". Hierarchy comes from size, weight and spacing, not extra colours. Status colours (green, pink, sand, blue) appear only as small text labels and always with a word and an icon.

Dark only, because: (1) the content is cinematic video with black letterbox bars and black player; a light UI would flash between screens and glare in night viewing, the main use case on a phone; (2) one theme halves the contrast matrix to verify, and every pair below is verified; (3) Stage 1 scope (SPEC section 8) excludes a theme switch. `color-scheme: dark` is set so native controls and scrollbars match. Revisit only with a real user need; light tokens would be a second set of the same names.

Type: system stack. Hero title uppercase-feel via letter-spacing 0.08em at `--fs-hero` (36-44 px, large text). Body 16 px. Never below 13 px. Section labels 15 px uppercase with 0.12em tracking.

## 2. Contrast (calculated)
Method: WCAG 2.x relative luminance, `(L1+0.05)/(L2+0.05)`, computed with a Python script over the hex values in `tokens.css`. Translucent fills were composited onto the WORST case background (pure white video frame) first, so the pair holds on any video. Thresholds: text 4.5:1 (3:1 if large: >=24 px, or >=18.66 px bold), UI boundary/graphic 3:1.

| Pair | Ratio | Need | Pass |
|---|---|---|---|
| text #f3f0ee on bg #0b0b0e | 17.32 | 4.5 | yes |
| text on surface #15151b / surface-2 #1e1e26 | 16.03 / 14.59 | 4.5 | yes |
| muted #b4b1bb on bg / surface / surface-2 | 9.31 / 8.61 / 7.84 | 4.5 | yes |
| white on primary #d6282f | 5.00 | 4.5 | yes |
| white on primary-pressed #a8141b | 7.55 | 4.5 | yes |
| accent #ff6a70 on bg / surface / surface-2 | 7.06 / 6.53 / 5.95 | 4.5 | yes |
| Free #79d68f on bg / surface | 11.07 / 10.24 | 4.5 | yes |
| Locked #ffb5b8 on bg / surface | 11.75 / 10.87 | 4.5 | yes |
| Soon #e8d28a on bg / surface | 13.12 / 12.14 | 4.5 | yes |
| Unlocked #8fd0ff on bg / surface | 11.82 / 10.94 | 4.5 | yes |
| Demo badge text #1a1300 on #ffd479 | 13.14 | 4.5 | yes |
| Demo #ffd479 on bg (if used as text) | 13.99 | 4.5 | yes |
| Toast #111 on #f3f0ee | 16.64 | 4.5 | yes |
| Hero tagline #e6e3e8 on bg (shade ends at bg) | 15.46 | 4.5 | yes |
| Caption/badge/icon white on scrim 72% black over white video (#474747) | 9.29 | 4.5 | yes |
| Badge text #f3f0ee on same worst case | 8.19 | 4.5 | yes |
| Caption white on 78% scrim worst case (#383838), bottom gradient | 11.73 | 4.5 | yes |
| Border #6b6a76 on bg / surface / surface-2 | 3.70 / 3.42 / 3.11 | 3 | yes |
| Primary #d6282f boundary on bg / surface | 3.93 / 3.64 | 3 | yes |
| Focus ring white on bg / surface / primary | 19.65 / 18.18 / 5.00 | 3 | yes |
| Focus ring vs dark halo (over bright video) | 15.13 | 3 | yes |
| Progress fill white vs track #8a8a8a | 3.45 | 3 | yes |
| Track #8a8a8a vs worst scrim (#383838) | 3.4 | 3 | yes |
| Icon ring rgba(255,255,255,.7) on chip black | 9.90 | 3 | yes |

### v0 pairs that FAIL (in `app/style.css`) and the fix
| v0 pair | Ratio | Fix |
|---|---|---|
| `.cta` / `.plan` text #f3f0ee on red #d6282f (17 px bold is not large) | 4.40 | text `--c-on-primary` #ffffff (5.00) |
| `.cta:active` text on #ff4a52 | 2.91 | pressed fill `--c-primary-pressed` (7.55) |
| `.tag.free` / `.tag.lock` borders #2d5a3a / #5a2d30 on bg | 2.47 / ~1.9 | border = `currentColor` (text colour, >=10:1). Tags are not controls, but the shape cue is kept |
| `.ep .th` and `.plan.alt` border #26262f | 1.31 / 1.21 | `--c-border` for controls (3.1+); `--c-divider` only decorative |
| `#barFill` #ff4a52 on translucent track | 2.81 | white fill on #8a8a8a track (3.45) |
| `.badge` #ddd on rgba(0,0,0,.35) over bright video | 1.79 | scrim .72 (8.19+) |
| `.ep[aria-disabled]` opacity .55 on muted text | 2.98 | no opacity; Soon rows use full-contrast `--c-soon` text plus a dashed thumb |
| `.badge` border white 35% | 3.13 (borderline) | white 70% ring (9.9) |
Passing and kept: #f3f0ee text, muted (lifted #a29fa8 to #b4b1bb for headroom, old was 7.54 ok), free/lock text colours, focus colour concept.

## 3. Components
Layout: single column, `--app-max-width` 480 px, centred; 20 px side gutters (`--sp-5`); safe-area insets honoured on all edges (`--safe-*`).

### Hero
Aspect 9:13, max-height 78svh, image `object-fit: cover`, reserved by `aspect-ratio` (no CLS). `--hero-shade` fades to `--c-bg` at the bottom so text sits on a solid colour. Stack bottom-up: primary button, tagline (max 34ch), h1 (`--fs-hero`, tracking 0.08em, semibold 700), AI badge. Missing poster: show `--c-surface` block with the title, no empty `src`. Primary button: full width, min-height 52 px, radius 14, `--c-primary` fill, white bold 17 px label.

### Buttons
- Primary: above. Pressed `--c-primary-pressed`. Focus: ring (section 5). Disabled is not used; hide or explain instead.
- Secondary (`.plan.alt`): `--c-surface-2` fill, 1 px `--c-border`, text colour, min-height 56 px.
- Text button ("Maybe later", "Try again"): `--c-accent` or underlined `--c-text-muted`, min 44x44 hit area.
- All targets >= 44 px (`--hit-min`).

### Episode row
Min-height `--hit-row` (56 px, thumbnail 64x96 sets actual height). Layout: thumbnail | meta | status tag. Meta: line 1 bold "Episode N", line 2 title (muted 14 px). Row is a `<button>` (or `li > button`), radius 14, hover/focus fill `--c-surface`. Status tag is always TEXT + ICON (inline SVG 14 px, `aria-hidden`), border `currentColor`, pill, 13 px, padding 3x9. The word is in the DOM text, so screen readers read it; the shape differs too.

| State | Text | Icon (shape) | Colour | Extra non-colour cue |
|---|---|---|---|---|
| Free | "Free" | play triangle | `--c-free` | thumbnail plain |
| Unlocked | "Unlocked" | open padlock | `--c-unlocked` | plain thumbnail |
| Locked | "Locked" | closed padlock | `--c-locked` | 45% black veil + centred padlock on thumbnail |
| Soon | "Soon" | clock | `--c-soon` | dashed thumbnail border, no thumbnail image, `aria-disabled="true"`, NO opacity dimming |
Row accessible name = "Episode N, title, status". A Soon row stays focusable (AC-5 announces on activate).

### Badges
- AI-generated: pill, 12 px, 0.04em tracking, text `--c-text`, fill `--c-scrim-chip`, 1 px `--c-on-video-ring`, leading 12 px "sparkle" SVG (aria-hidden). Home size 12 px / 3x10 padding; player size 11 px / 2x8. Text is always the literal "AI-generated" (SPEC AC-14, AC-59). Never dismissible, never opacity below 1.
- Demo: pill, fill `--c-demo`, text `--c-demo-text`, 12 px bold uppercase "DEMO". Shown next to every plan and in the footer. Inverted fill so it reads as a label, not a status.

### Paywall sheet
Bottom sheet, max 480 px, radius `20px 20px 0 0`, `--c-surface`, 1 px top border `--c-border`, `--shadow-sheet`; scrim `--c-overlay`; z `--z-sheet`. Enter: slide up `--dur-slow` `--ease-out`, fade of scrim `--dur-base` (instant under reduced motion). Content: h2 24 px, one-line copy (muted), Demo badge, two plan buttons (primary weekly, secondary coins; each: bold name + 14 px description + price/duration text), demo disclaimer 13 px muted, "Maybe later" text button. Padding bottom `20px + safe-b`. Focus trapped; initial focus on the first plan; Esc closes.

### Toast
Persistent live region (`role="status"`), text changed not toggled (AC-43). Pill, `--c-toast-bg` fill, `--c-toast-text`, 14 px, `--shadow-toast`, max-width 90%, centred above `bottom: calc(24px + safe-b)`; when the sheet or controls are open, sits above them (`--z-toast`). Visible >= 5 s (or until dismissed); fade `--dur-base`. A leading 16 px info icon; no colour-only meaning (no red/green toasts). Errors use the same style with the word "Error:" or a warning icon.

### Player chrome
Top bar: scrim `--c-scrim-top`, padding `12px + safe-t`; Back (44x44 icon button) | episode label (semibold, white, single line ellipsis) | AI badge. Bottom cluster: scrim `--c-scrim-bottom`; seek bar then a row with Mute, CC left and Next right. Controls auto-hide after 3 s of playback only if the AI badge remains (badge never hides; AC-14). Pause mark: 52 px white glyph with scrim disc, no fade under reduced motion.

Icon buttons: 44x44 minimum (`--player-btn`), radius pill, fill `--c-scrim-chip`, 1 px `--c-on-video-ring`, 24 px glyph in `--c-on-video`. Toggle buttons use `aria-pressed` plus a changed glyph (not just colour); pressed adds a 2 px white underline bar under the glyph.

Seek bar: touch height `--bar-hit` 44 px, visible track 4 px (6 px on focus/drag), fill white over `#8a8a8a`, 14 px white thumb with 2 px black ring. `role="slider"` with `aria-valuetext` "1:05 of 1:30".

### Icons (inline SVG, 24x24 viewBox, `fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`, `aria-hidden="true" focusable="false"`; the BUTTON carries the name)
| Control | Glyph | Button accessible name | State |
|---|---|---|---|
| Back | arrow pointing left (`M19 12H5 M11 6l-6 6 6 6`) | "Back to episodes" | |
| Mute | speaker with sound waves (`M4 9v6h4l5 4V5L8 9z M16 9a4 4 0 010 6 M18.5 6.5a8 8 0 010 11`) | "Mute" | `aria-pressed` false |
| Unmute (muted state) | speaker with an X (`M4 9v6h4l5 4V5L8 9z M16 9l5 6 M21 9l-5 6`) | "Unmute" | swap `aria-label` and glyph; do not rely on `aria-pressed` and a changing label together |
| CC | rounded rect 20x14 with "CC" as two C arcs (`rect x2 y5 w20 h14 rx3` plus two arcs `M10 10a2.5 2.5 0 100 4`, `M17 10a2.5 2.5 0 100 4`) | "Captions" | `aria-pressed` true/false; Off state draws a diagonal slash `M4 20L20 4` over it |
| Next | skip-forward: triangle then bar (`M6 5l9 7-9 7z M18 5v14`) | "Next episode" | when no next episode: remains focusable, toast explains (no disabled dim) |
| Play/Pause mark | two bars / triangle | decorative; the tap area carries "Play or pause" | |
v0 used emoji and arrow glyphs (B-29); replace with these so rendering is identical on every device. Under `forced-colors`, `currentColor` keeps glyphs visible.

## 4. Captions overlay (WebVTT, rendered by the app or `::cue`)
Readable on any video: white text `--cc-color` on a 72% black rounded box `--cc-bg` (9.29:1 worst case) and no reliance on a text-shadow. Font `--cc-font-size` = `clamp(1rem, 4.2vw, 1.25rem)` (16-20 px), semibold 600, line-height 1.35, centred, max width `min(86%, 34ch)`, padding 4x10, radius 6. Position: horizontally centred, `bottom: --cc-bottom` = controls height 120 px + safe-b + 12 px, so captions never sit under the seek bar or the home indicator; while controls are hidden, drop to `--cc-bottom-controls-hidden` (safe-b + 32 px). Transition of the offset is `--dur-base` (instant under reduced motion). Max 2 lines; longer cues wrap into the max width rather than shrinking. Captions default ON (D-1), toggle via CC button, remembered. If an episode still has burned-in captions (placeholders), the app overlay is hidden for that episode (catalog `captions: "burned"`) to avoid double text; the pipeline must keep burned-in text above the `--cc-bottom` line.

## 5. Focus ring
`:focus-visible` only: 3 px solid white outline, 2 px offset, plus a 5 px dark halo (`box-shadow`) so the ring is visible over bright video and over the red button. Ratios in section 2 (>= 5.00 on every background, 15.13 against the halo). WCAG 2.4.11 / 2.4.13 satisfied: ring area exceeds a 2 px perimeter and the element is never obscured (sticky chrome does not overlap focused rows because rows scroll with `scroll-padding-top`). Under `forced-colors` the ring switches to the system `Highlight` colour.

## 6. Motion
| Token | Value | Use |
|---|---|---|
| `--dur-fast` | 120 ms | press feedback |
| `--dur-base` | 200 ms | toast, scrim, controls fade |
| `--dur-slow` | 320 ms | sheet slide |
All three become 0 ms under `prefers-reduced-motion: reduce`, and a global rule forces animation/transition durations to ~0 and `scroll-behavior: auto`. Nothing flashes (SC 2.3.1). Motion never carries meaning on its own.

## 7. Video fit rules
- The player fills the viewport (`position: fixed; inset: 0`), capped at `--app-max-width` and centred on desktop.
- Phone-shaped viewports (aspect ratio between 9:16 and about 9:19.5, i.e. `max-aspect-ratio: 10/16` and above `min-aspect-ratio: 9/21`): `object-fit: cover` (decision Q6). Crop is at most about 8% of width on a 9:19.5 phone, so the pipeline keeps the action and captions in the central 9:16 safe zone (outer 4% each side empty).
- Wide viewports (aspect ratio wider than 10:16, including landscape phones, tablets, desktop): `object-fit: contain`, black bars (`--c-black`), controls laid over the video area, safe-area left/right insets applied. No cropping of the frame.
- Ultra-tall (taller than 9:21): `contain`, so the video is never cropped by more than the owner expects.
- Suggested CSS: `#video{object-fit:contain} @media (max-aspect-ratio:10/16) and (min-aspect-ratio:9/21){#video{object-fit:cover}}`.
- Poster and hero images always `cover`; episode thumbnails `cover` in their 64x96 (2:3) box.
- Captions and badges are positioned against the viewport, not the video box, so they stay in the same place whichever fit applies.

## 8. Handoff notes for implementers
- Link `design/tokens.css` before `style.css`; v0 variable names (`--bg`, `--text`, `--muted`, `--red`) map to `--c-bg`, `--c-text`, `--c-text-muted`, `--c-primary`. `--red-2` is retired.
- Meta `theme-color` stays #0b0b0e. The design adds no images or fonts.
- Re-run the contrast script whenever a colour token changes; the table in section 2 is the checklist.
- Unverified: appearance on real devices and in Safari/Firefox; the SVG path data is a sketch to be checked visually.
