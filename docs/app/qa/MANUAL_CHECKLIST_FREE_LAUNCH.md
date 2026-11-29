# Manual checks the agents could not do (free launch, 2026-11-29)
Run on a physical iPhone unless noted. Mark each PASS/FAIL with the date. Nothing here has been run.

## Native flows (simulator is fine; no tap tool installed)
1. Off mode: Home has no Free/Locked tags (only "Soon"); play ep1, Next to ep2 and ep3, end-of-series screen; no paywall anywhere; Library has no "Unlocked" section; Profile has no "Demo" tag; Reset keeps entitlements.
2. Set `monetization` to "demo" in native/src/data/catalog.json, restart Metro: Free/Locked tags, paywall on ep3, unlock works. Restore "off".
## VoiceOver
Swipe through Home, Player, Library, Profile, Settings, auth: each control announces a role and a name starting with its visible text. Episodes sheet: focus lands on the title, two-finger Z closes it. Toast is spoken once. Up-next card and Cancel announced.
## Reduce Motion / Reduce Transparency / Increase Contrast
Home: no hero parallax. Player: controls appear/disappear without fade. Up-next: no ring animation. Sheet: no slide. No press-scale. Logo on auth screen does not pulse. With Reduce Transparency: surfaces solid, borders visible, text legible; repeat with Increase Contrast.
## Dynamic Type
Largest Accessibility size on every screen incl. Player chrome and tab bar: nothing clips or overlaps, text wraps, controls stay at least 44 pt.
## Performance
Xcode Instruments (Core Animation FPS, Metal System Trace), release build on the oldest target iPhone: scroll Home, Profile, Library, open Player. Target at least 55 fps.
## iOS 26 Liquid Glass path
Check panels and nested surfaces look right (tests check contrast only).
## Web (real browser)
Install the PWA, go offline, reload: app loads (cache r12-shell-v4). Walk the demo paywall (open, focus, close) with `monetization: "demo"`. Safari and Firefox smoke test.
