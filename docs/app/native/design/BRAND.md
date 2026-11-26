# ROOM 12 brand (logo, wordmark, icon, splash)

Status: v1, hand-authored vector, built by `native/assets/brand/build_icons.py` (Pillow + numpy, 4x supersample). **"ROOM 12" is a working title. No name-collision or trademark search has been done; do not treat the name or mark as a final trademark.** No generators, stock art, fonts or real brands were used. The mark carries no "AI-generated" disclosure; the app shows that elsewhere.

## Concept (chosen): the door with a ringing keyhole
A hallway-view door that is exactly 9:16 (the episode frame), a red keyhole at its centre, two "ring" arcs either side of the keyhole (the call), a door knob, and a red light line under the door. Colours: `tokens.text` #f3f0ee door, `tokens.primary` #d6282f for the single accent, on deep teal night (#123840 to #050b0f).
Why: it tells the premise in one glance (a door, a call, something on the other side), the door doubles as the vertical video frame, it is one accent colour like the UI, and the keyhole is the highest-contrast, largest feature, so it survives 29 pt. The number 12 lives in the wordmark, not on the door: digits on the door would be under 2% of size.

Rejected:
1. **Handset silhouette forming a door.** Clever, but a handset is a thin curved shape; at 29 pt it reads as a generic phone/call icon, loses the door, and looks like a telecom app. Fine details (earpiece/mouthpiece) fall below 2%.
2. **Plain 9:16 frame with a keyhole.** Strong and simplest, but it reads as a phone/lock-screen or a security app; with no knob or floor light it never says "door" or "hallway".
(An early draft of the chosen concept without knob/sill read as a phone with a broadcast symbol; the knob and sill fixed that.)

## Files
All in `native/assets/brand/`:
| File | Use |
|---|---|
| `logo-mark.svg` | door mark, viewBox 377.5 x 676 |
| `wordmark.svg` | ROOM 12, ROOM in #f3f0ee, "12" in #d6282f |
| `logo-lockup.svg`, `logo-lockup-stacked.svg` | mark + wordmark, horizontal and stacked |
| `*-mono-white.svg`, `*-mono-black.svg` | single-colour variants of mark, wordmark, horizontal lockup |
| `app-icon-reference.svg` | flat vector of the icon (the PNG adds blurred glow) |
| `previews/` | icon at 1024, 180, 120, 87, 60, 29 (resized and `-native` re-rendered), lockups, mono marks, wordmark |
| `build_icons.py` | single source of geometry; writes everything below and `src/components/brand/geometry.ts` |

Written to `native/assets/images/`: `icon.png` (1024, RGB, **no alpha, square corners**, full-bleed gradient + vignette; iOS rounds it), `splash-icon.png` (1024 transparent, mark only, door in #f3f0ee; shown at `imageWidth` 150 on #0b0b0e), `favicon.png` (48), `android-icon-foreground/background/monochrome.png` (512/512/432). `app.json`: `icon`, splash plugin `imageWidth`, `android.adaptiveIcon`, `web.favicon` only.

Wordmark: **font-free, stroked geometric letters I constructed** (round caps/joins, stroke 13 on a 100-unit cap height; stem, bowl and arc primitives for R, O, M, 1, 2). No system font was converted. Letters are polylines/arc approximations in the SVG paths.

Code: `native/src/components/brand/Logo.tsx` exports `LogoMark`, `Wordmark`, `LogoLockup` (props `size`, `color`, `accentColor`, `style`, `accessibilityLabel`, default "ROOM 12"; mono = pass the same colour for both) and `RingGlow`. `animated` is off by default; when on it pulses the arcs' opacity and stays static if Reduce Motion is enabled (checked at mount and on change).

## Legibility checks (viewed renders)
- Min feature: arc stroke 20/1024 units of mark = about 2.0% of door height only at mark scale; in the icon (door 740 px tall) arcs are 22 px, knob 33 px, sill 20 px, door stroke 40 px: all at least 2% of 1024.
- 1024: crisp, glow subtle, no banding seen. 180: clear. 60: door, red keyhole and sill read; arcs soften into a halo. 29: door outline plus red keyhole blob and sill dash read; arcs and knob are not individually resolved (acceptable, they are secondary).
- Single colour: reads as a door with keyhole in both white and black; the keyhole merges with the door only by colour, silhouette still reads.
Iterations: v1 (phone-like rectangle with signal arcs, small in the icon) rejected; v2 added knob, sill, sharp corners; v3 enlarged mark to 74% of height and added floor glow.

## Contrast (WCAG 2.x, calculated)
| Pair | Ratio |
|---|---|
| door #f3f0ee on door interior #04080b | 17.7 |
| door #f3f0ee on background top #123840 | 11.1 |
| red #d6282f on interior #04080b | 4.0 (graphic >= 3) |
| red #d6282f on #0b0b0e (splash, lockup on app bg) | 3.9 (graphic >= 3) |
| red #d6282f on teal top #123840 | 2.5 (below 3; the red is never placed directly on the teal in the icon, only on the dark interior and the sill glow, but the sill sits on the dark lower gradient; if it is ever placed on a lighter teal, use #ff6a70) |
| white mono on #0b0b0e | 19.7 |

## Open issues
- Name collision / trademark check not done.
- Not yet verified on a device or in the simulator (splash scaling, iOS corner mask, dark/tinted iOS 18 icon variants not produced; the transparent `splash-icon.png`/mono Android file can be reused if wanted).
- Wordmark kerning is by eye; "12" in red may need an accessible alternative if used as text (the component exposes "ROOM 12").
