# ROOM 12 glass design system (iOS first)
Written 2026-11-15. Code: `native/src/theme/glass.ts` (tokens + pure helpers), `native/src/components/glass/*` (components), tests `native/src/__tests__/glass.test.ts` (23 tests, written first, red then green). Dependencies: only expo-blur, expo-linear-gradient, expo-haptics, react-native-svg (already installed, MIT). Nothing here has been run on a simulator or device (NOT RUN): blur look, haptics, VoiceOver and the real Reduce Transparency toggle are unverified.

## 1. Principles
1. Glass is a surface for chrome (tab bar, sheets, buttons, cards), never for long reading text on its own: text always sits on a scrim.
2. Legibility beats beauty. The blur is decoration; contrast is computed as if the blur did nothing, over a pure white or pure black frame.
3. Depth by layers: blur, scrim, tint, specular gradient (top-left to bottom-right), 1 px hairline highlight border, soft shadow. More elevation means more blur and a longer shadow.
4. Meaning never rides on colour or on translucency: tags have a word and an icon, selected states change weight and shape, glass has an opaque fallback.
5. Dark app, so tints are dark by default. `light` is for rare emphasis surfaces; `brand` is the one red action.

## 2. Tokens (glass.ts)
| Group | Values |
|---|---|
| Blur intensity (expo-blur 1..100) | thin 24, regular 50, thick 75, ultra 95; always clamped by `clampBlur` |
| Tints (`GlassTint`) | `dark`: scrim rgba(0,0,0,.62) + tint rgba(24,24,32,.30), text #fff, muted #dcd9e2. `light`: scrim rgba(255,255,255,.60) + tint rgba(255,255,255,.35), text #0b0b0e, muted #2a2a33. `brand`: scrim rgba(0,0,0,.38) + tint rgba(214,40,47,.88), text and muted #fff |
| Border highlight | hairline 1 px: dark rgba(255,255,255,.28), light .70, brand .45; Increase Contrast: 1.5 px at .95 |
| Specular gradient | rgba(255,255,255,.30) to .02, start (0,0) end (.8,1) |
| Radii | sm 10, md 16, lg 22, xl 28, sheet 32, pill 999 |
| Spacing | 4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 (same as `sp` in tokens.ts) |
| Type scale (SF via system font, no `fontFamily`) | caption 13/18, footnote 14/19, subhead 15/20, body 17/23, headline 17/23 semibold, title3 20, title2 22, title1 28, largeTitle 34. Minimum 13. `maxFontSizeMultiplier` 2 |
| Touch | `MIN_TOUCH` = 44; buttons 52 min height; tab items 56; list rows 56 |
| Motion | fast 120, base 220, slow 360 ms; spring damping 18 / stiffness 220 |

## 3. Elevation
| Level | Use | Blur | Shadow (opacity / radius / y) |
|---|---|---|---|
| 0 | chips, inline fields, pressed buttons | 24 | none |
| 1 | cards, buttons, segmented | 50 | .18 / 8 / 2 |
| 2 | floating tab bar | 75 | .28 / 18 / 8 |
| 3 | sheets | 95 | .40 / 32 / 16 |

## 4. Motion and haptics
- Durations go through `motionDuration(ms, reduceMotion)`: 0 when Reduce Motion is on (sheet slide and press scale are skipped). State changes still happen, only the movement is removed.
- Press feedback: scale .97 plus darker overlay; opacity .5 when disabled.
- Haptics (`haptic()`, iOS only, never throws, independent of Reduce Motion): `medium` primary button; `light` secondary, ghost, card, sheet open; `warning` destructive; `selection` segmented, tabs, chips, rows. Never haptic on scroll, on focus, or on disabled controls.

## 5. Accessibility contract
1. **Text contrast >= 4.5:1 over the worst-case frame.** Every text-bearing surface stacks `[scrim, tint]` above the blur. `contrastTable()` composites those layers over pure white and pure black (blur counted as no help) for every tint, in glass mode, Increase Contrast mode and solid mode, for normal and muted text. The unit test fails if any row is below 4.5; a second test proves the scrim is needed (tint alone over white gives < 4.5 for dark and brand).
2. **Reduce Transparency.** `useGlassA11y()` reads `AccessibilityInfo.isReduceTransparencyEnabled` and subscribes to `reduceTransparencyChanged` (one shared listener). When on, `GlassSurface` renders no BlurView or gradient, only an opaque fill (dark #1e1e26, light #f3f0ee, brand #d6282f) with a border at >= 3:1 against the fill. Per-surface prop `reduceTransparency` forces it.
3. **Increase Contrast.** iOS: `isDarkerSystemColorsEnabled` plus `darkerSystemColorsChanged`; Android: `isHighTextContrastEnabled` (no change event, read once). Effect: scrim +0.2 alpha, border 1.5 px at .95 alpha. Ratios never go down (tested).
4. **Reduce Motion:** `reduceMotionChanged`, see section 4.
5. **Dynamic Type.** `GlassText` allows font scaling up to 2x; no component sets a fixed `height` (only `minHeight`); labels wrap (`flexWrap`, `flexShrink`); the sheet content scrolls; tab labels wrap to 2 lines and cap at 1.5x so the bar stays usable.
6. **Touch targets** >= 44 x 44 pt everywhere (chips only when pressable; the secure toggle and sheet handle are 44).
7. **VoiceOver / label in name (WCAG 2.5.3).** The accessible name always starts with the visible text (`a11yLabel(visible, extra)`, checked by `labelContainsVisible`). List rows read "title, subtitle, Tag". Icons are hidden from assistive tech; meaning lives in text. Toggle state uses `accessibilityState` (selected, busy, disabled), never a changing name plus a state. Secure toggle name: "Show password" / "Hide password" (icon-only control). Sheet: `accessibilityViewIsModal`, escape gesture closes, handle is a Close button.
8. **Not colour only:** tags = word + icon + colour; selected segment/tab = fill + weight; errors = icon + text.
9. **Ghost button and bare `GlassText`** take colours from the nearest surface (default = app dark background, #f3f0ee). Do not put them over video without a surface.

## 6. Computed contrast (script: `contrastTable()`, run via jest on 2026-11-15; ratio is text colour vs composite surface)
| Tint | Mode | Surface over white frame | Text / muted | Surface over black frame | Text / muted |
|---|---|---|---|---|---|
| dark | glass | #4b4b4d | 8.70 / 6.24 | #07070a | 20.12 / 14.43 |
| dark | increase contrast | #27272a | 14.89 / 10.69 | #07070a | 20.12 / 14.43 |
| dark | solid | #1e1e26 | 16.55 / 11.87 | same | same |
| light | glass | #ffffff | 19.65 / 14.21 | #bdbdbd | 10.46 / 7.57 |
| light | increase contrast | #ffffff | 19.65 / 14.21 | #dedede | 14.61 / 10.57 |
| light | solid | #f3f0ee | 17.32 / 12.53 | same | same |
| brand | glass | #cf363c | 4.95 / 4.95 | #bc2329 | 6.16 / 6.16 |
| brand | increase contrast | #c93036 | 5.30 / 5.30 | #bc2329 | 6.16 / 6.16 |
| brand | solid | #d6282f | 5.00 / 5.00 | same | same |
Minimum across all 36 rows: 4.95 (brand glass over white). Tag colours (Free #79d68f, Locked #ffb5b8, Unlocked #8fd0ff, Soon #e8d28a, Demo #ffd479) are tested >= 4.5 on dark glass over white (surface #4b4b4d). Destructive button text (#ffb5b8) is the Locked colour, so covered. The brand muted colour equals the text colour on purpose (no lighter red-safe grey exists at 4.5).
Limits: this is a model (blur ignored, backgrounds white/black only). A real mid-tone video can only be better than the white-frame case for light text on dark glass. Light-tint text over a bright frame is covered by the scrim being white. Gradient highlight (max .30 white) is not in the model for the dark tint: it adds at most about +0.3 of lightness over the highlight corner, ratio there is still >= 7 (hand estimate, not scripted).

## 7. Components (`native/src/components/glass`, import from the folder index)
| Component | API |
|---|---|
| GlassSurface | `tint` (dark/light/brand), `intensity`, `radius`, `elevation` 0-3, `reduceTransparency`, `contentStyle`, ViewProps. Provides surface text colours to children |
| GlassCard | GlassSurface props + `onPress`, `accessibilityLabel`, `padding`, `outerStyle` |
| GlassButton | `label`, `onPress`, `variant` primary/secondary/destructive/ghost, `icon`, `disabled`, `loading`, `accessibilityLabelSuffix`, `accessibilityHint`, `haptics` |
| GlassInput | TextInput props + `label` (also the name), `error`, `helper`, `secure` (eye toggle), focus ring |
| GlassSegmented | `options [{value,label,icon?}]`, `value`, `onChange`, `accessibilityLabel` (tab roles) |
| GlassChip / GlassTag | Chip: `label`, `icon`, `color`, `onPress`, `selected`. Tag: `kind` free/locked/unlocked/soon/demo (`tagSpec`) |
| GlassSheet | `visible`, `onClose`, `title`, `maxHeightRatio`; Modal, safe-area bottom padding, drag handle, scrollable body |
| GlassTabBar | `items [{key,label,icon}]`, `selected`, `onSelect`; absolute, floats above the home indicator |
|  | `message`, `kind` info/success/error, `onDismiss`, `duration` (default 5000, 0 = sticky) |
| GlassListRow | `title`, `subtitle`, `icon`, `tag`, `trailing`, `onPress`, `disabled` |
| GlassIcon | `name` (home search library profile lock unlock check play pause close eye eyeOff mail key clock flask chevronRight info alert), `size`, `color`, `strokeWidth` |
| GlassText | `variant` (type scale), `muted`, `color` |
| useGlassA11y / GlassA11yOverride | system accessibility flags; override provider for gallery/tests/in-app setting |
| Gallery.tsx | dev only, `GlassGallery`, every state over a gradient with white and black bands plus switches that override the three flags. Not exported, not routed |

## 8. Usage notes for screen authors
- `GlassTabBar` and `GlassSheet` call `useSafeAreaInsets`: a `SafeAreaProvider` must be above them (expo-router supplies one; `GlassGallery` adds its own).
- Put text only inside a Glass surface or on the app background. Do not place `GlassText` directly over video.
- Android: BlurView does not blur by default (expo-blur `blurMethod` none) so Android gets scrim + tint only; contrast holds, look is flatter. Not tested.
- `GlassSurface` prop `blur` (default `true`): `false` renders tint-only (scrim + tint + hairline border, no `BlurView`). Contrast is identical because the contrast model ignores blur. Use `blur={false}` for chips, tags, small tiles, rows and cards inside a sheet.
- Blur budget (NS-4/5): at most 4 `BlurView`s on the Player and at most 5 on Home, counting the tab bar and any open sheet. Anything beyond that must pass `blur={false}`. Cost on an M-class sim is fine; older devices not measured.
- `GlassSheet` moves VoiceOver focus to its title on open (after about 450 ms, `sheetFocus.ts`); the handle Close button and any "Maybe later" control stay reachable. Pass a `title` to every sheet.

## 9. Open issues
- NOT RUN: simulator/device (blur rendering, shadow under translucent fill, haptics, VoiceOver, Reduce Transparency, Dynamic Type at AX5, sheet drag, tab bar over the home indicator).
- No component render tests (`react-test-renderer` is not installed, and installing is out of scope); the logic is tested through the pure helpers only. Type checking covers prop shapes.
- iOS shadow draws under a translucent fill, a faint dark halo shows through the blur at elevation 2-3. Acceptable; revisit if it looks muddy.
- Sheet: no focus return to the opener and no keyboard avoidance yet.
- Existing screens still use `ui.tsx`/`tokens.ts`; migration is for the screen authors.

## Liquid Glass (iOS 26+), 2026-11-17 (follows Apple's "Adopting Liquid Glass")
`GlassSurface` renders native Liquid Glass (`GlassView`, `expo-glass-effect`, MIT, declared dependency) when `isLiquidGlassAvailable()`. Android, older iOS and Reduce Transparency keep the old BlurView/scrim glass.
Rules applied (from Apple's guide):
- Glass = the controls/navigation layer only: tab bar (capsule), profile button, buttons, player controls, sheets. No scrim, tint, gradient, border or shadow of ours on top ("reduce custom backgrounds"). Primary button = glass with `tintColor` red.
- Content is NOT glass: cards, list rows, form fields, paywall plans render as flat panels (`CONTENT_FILL`) in Liquid mode. `GlassCard` defaults to this.
- No glass on glass: a surface inside a Liquid surface renders flat (`GlassContext.liquid`).
- Sheets: inset 8 pt from the screen edge, lighter dim (0.3).
Open / not done: contrast was NOT re-measured (no scrim now: check text over bright areas, paywall, auth, player); Liquid Glass can misrender under a parent with opacity < 1 (Player chrome fade, UNVERIFIED); native tab bar (needs expo-router native tabs, a navigation restructure), tab-bar minimize on scroll, scroll-edge effect, `GlassContainer` grouping/morphing, touch-reactive (`isInteractive`) glass are not implemented. Player, sheets, paywall and auth screens not looked at in this change.
