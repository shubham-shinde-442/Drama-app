# N1-N3 run report (2026-11-17)

## N1 - simulator re-verification: PARTIAL
- Verified: `jest` 273/273, `tsc --noEmit` clean. App bundles and launches in Expo Go on iPhone 17 (iOS 26.5); Home renders (hero, AI chip, Continue watching bar, glass tab bar).
- NOT verified: touch flows. This session had no way to send taps to the simulator (only `simctl`; no idb/maestro).
- Owner checklist (about 10 min on the simulator or a phone): Episodes sheet; Like / My List / Share; Welcome; Forgot password; Sign out; Maybe later; unlock from the paywall; Login button above the open keyboard; rail tile widths; the Pause->Play flip at about 0:23 (E2E run 3).

## N2 - review pass: RE-CHECK ONLY
Existing reviews: reviews/security.md, reviews/standards.md, qa/a11y_content.md.
- Fixed in code (checked by reading): NX-1 privacy text, NX-2 Reset demo also signs out, NQ-5 / NQ-6 settings for control auto-hide and auto-advance, NQ-7 AI chip never fades, NQ-9 hero minHeight, NQ-11 auth scrim.
- `npm audit --omit=dev`: 3 moderate, one chain (`minimatch` in expo build tooling, not shipped). `npm audit fix --force` would downgrade Expo to SDK 52: do not apply.
- Still open (needs a device): VoiceOver, Dynamic Type, Reduce Transparency/Motion, Android. Age rule and privacy law remain unverified.
- Not done: no new full review, no critic pass. Same model family as the earlier reviews.

## N3 - video: PREP ONLY (Claude cannot generate video)
Inventory (episodes/*/shots.json vs assets):
| Episode | Shots | Planned length | Clips | Still only | No asset (placeholder) |
|---|---|---|---|---|---|
| e01 | 27 | 78 s | 9 | 8 | 10 (s12 s14 s15 s16 s19 s21 s22 s23 s26 s27) |
| e02 | 22 | 61 s | 0 | 8 | 14 (s01-s04 s06 s08-s10 s12 s14 s16 s17 s20 s22) |
| e03 | no shots file | - | - | - | - (the app's ep3 is an old placeholder) |
Next for the GPU session (needs the admins' OK): stills for the 24 missing shots, best-of-N (4-8 seeds) clips for the key shots, then Track A rubric with the owner and 5 outsiders.
Free alternative to test now on the Mac: Track B (stills + camera motion + Kokoro voice + sound) for e01/e02 with the existing pipeline. Not run yet.
Day-8 decision (Track A or B) cannot be made until the rubric has been run by people.
