# iOS Simulator E2E (ROOM 12 native) - 2026-11-14

## Result: NOT RUN. No flow was exercised on the simulator.

## What was done
- iOS Simulator runtime was missing (`simctl list runtimes` empty). `xcodebuild -downloadPlatform iOS` was run (owner approved): iOS 26.5 (23F77) arm64, 8.52 GB download, took roughly 25 minutes wall time here; installed OK. Devices then available: iPhone 17, 17 Pro, 17 Pro Max, 17e, Air, iPad models. Booted "iPhone 17" (UDID 24EBE907-0A3A-4B9D-80F6-0BB1BE90789E).
- Metro bundling verified: `npx expo export --platform ios` produced a Hermes bundle including the 16 MB of media (no errors).
- `npx expo start --ios --localhost` (Expo Go path, no login) was started; it printed "Opening exp://127.0.0.1:8081 ... on iPhone 17".

## Why it stopped (blockers)
1. `mcp__Claude_Code_iOS_Simulator__control` (attach, screenshot) returned "The user did not respond to the access request for iPhone 17". Nobody approved device access, so no tap/screenshot driving was possible. Ask the owner to approve, then rerun.
2. The freshly installed runtime's first boot stayed on the Apple boot logo for 10+ minutes (host load average about 50 from other processes); `simctl` calls began to hang. Expo Go was never confirmed installed and the app never rendered. Unknown whether Expo Go for SDK 58 is available from Expo's servers (UNVERIFIED).
3. `npx expo run:ios` (development build) would need CocoaPods (`pod` not installed); installing it would contact RubyGems/GitHub, outside the allowed hosts, so it was not attempted.

## NOT RUN (every item)
Home render; Home -> Player; play/pause tap; seek bar; mute; CC on/off; Next; Next -> locked -> paywall; weekly pass / coins unlock -> requested episode; Maybe later; end-of-series; Terms/Privacy; Back; VoiceOver; reduce motion; persistence across relaunch.

## What is verified instead
Jest unit tests (core logic, copy lookup, media coverage), `tsc --noEmit` clean, Metro iOS export succeeds. UI code has never been seen running; expect layout/behaviour bugs (e.g. expo-video event timing, resume seek, Modal focus).

## To finish (owner, ~10 min)
`cd native && npx expo start --ios`, approve simulator access for the tool, then walk: Home -> ep1 -> Next -> ep2 -> Next -> paywall(3) -> Weekly pass -> ep3 plays -> CC toggle -> Back.

## Lead run, 2026-11-14 23:2x (iPhone 17, iOS 26.5, Expo Go, Metro --localhost)
First boot of the first simulator failed ("Data Migration Failed"); device erased and rebooted (1m39s). Then:
- PASS Home renders: hero, "AI-generated fictional series" badge, title, tagline, "Watch episode 1" CTA, episode rows with Free / Locked tags (screenshot checked).
- PASS Tap "Watch episode 1" opens the Player: back button, AI-generated label + episode title, seek bar, time (0:02 / 1:26), Play/Mute/CC/Next controls, caption overlay with scrim showing the first VTT cue.
- PASS Video decodes and shows picture (first frame at 0:02).
- FINDING: burned-in label "AI-GENERATED - TEST ONLY" was cropped on the left because native/assets/media held the OLD videos; rebuilt ep1-3.mp4 were then copied in (md5 matches app/media). NOT re-verified on screen: after restarting Metro the simulator kept showing the old bundle (frozen frame, no new "iOS Bundled" log).
- NOT RUN: pause/resume label state, seek, mute, CC toggle, Next, auto-advance, locked episode -> paywall -> unlock, end screen, Terms/Privacy, resume position, reduce motion, VoiceOver.

## Lead run 2 (same device, fresh app load with rebuilt videos), 2026-11-14
Note: screenshots from the simulator tool lag about one action behind taps; each result below was confirmed on a following screenshot.
- PASS Fresh load: Home, "Watch episode 1" -> Player autoplays, button reads "Pause" while playing.
- PASS Rebuilt ep1: burned-in "AI-GENERATED - TEST ONLY" label fully visible (previously cropped); sits just under the Back/title row, readable.
- PASS CC toggle: off state shows unfilled button and no caption; on state shows filled button and caption on a scrim. (First tap did not register; second did.)
- PASS Next: ep1 -> ep2 with toast "Now playing episode 2."; captions follow the VTT cues. ep2 shows the pipeline's placeholder frames (on-screen "S02 PLACEHOLDER" text), expected.
- PASS Next on ep2 -> locked ep3 -> paywall sheet: title "Keep watching", AI label, "Unlock episode 3", "Demo only. Nothing is charged..." notice, Weekly pass (7 days on this device) and Coins (episode 3 only), each with a Demo pill; Maybe later, Terms, Privacy links and AI line visible.
- PASS Coins -> lands in episode 3 playing (0:03 / 0:30) with toast "Episode 3 unlocked (demo, nothing was paid)."
- FINDINGS (native): (1) toasts cover the Mute/CC/Next buttons (same as web C-UX-5); (2) the Expo Go dev gear overlaps the AI badge/title in the top-right (dev-only, not in a release build); (3) the title/label row clips episode name ("Episode 3 · The..."); (4) tapping during the sheet's slide-in animation hits nothing (expected).
- STILL NOT RUN: seek, mute, Maybe later, weekly pass path, end-of-series screen, Terms/Privacy screens, resume after relaunch, Back to Home state, reduce motion, VoiceOver, landscape, other device sizes, Android.

## Lead run 3: native findings fix round, 2026-11-14
Changes (native/ only): Toast moved from bottom to top:150 so it never covers the player controls (src/components/ui.tsx); Mute/Unmute label forced to one line with font shrink (src/screens/Player.tsx). `tsc --noEmit` clean, jest 119/119.
- PASS Toast "More episodes are coming soon." now appears in the upper area, controls uncovered (screenshot).
- PASS End-of-series screen: "That's the end, for now", "Watch episode 1 again", "Back to episodes".
- PASS Persistence across app restart: Home shows "Continue episode 3" and ep 3 tagged "Unlocked" (state and unlock survived Expo Go relaunch); ep3 resumed mid-episode (0:13).
- PASS "Unmute" label on one line (screenshot after Metro restart; Metro in CI mode needs a restart plus Expo Go terminate to pick up edits).
- DROPPED finding: clipped episode title was Expo Go's dev gear overlay, not our UI (title "Episode 3 · The Key" is fully visible without it).
- OPEN, not investigated: Pause button flipped to "Play" at 0:23/0:30 between two back-to-back screenshots with no tap from the tester; possibly the tool's screenshot lag or an unexpected pause. Needs a repeat run.
- STILL NOT RUN: seek by touch, mute behaviour/persist check, weekly pass path, Maybe later, Terms/Privacy screens, VoiceOver, landscape, other device sizes, Android.

## Lead run 4: glass UI (brand + glass library + Home/tabs/auth/player), 2026-11-15
Machine was under heavy load (load average 25-45, ~120 MB free RAM); some retries were load-related.
CRASH FOUND AND FIXED: Expo Go crashed back to the iOS home screen ~10 s after launch. Device log showed `ExpoLinearGradient ... Ignoring bogus layer size (75, 12986688)`. Cause: GlassSurface's inner wrapper used `flexGrow: 1`; for pill tags/chips in auto-height parents iOS laid it out at ~13 million points tall, exhausting memory. Located with a temporary onLayout diagnostic (removed). Fix in src/components/glass/GlassSurface.tsx: flexGrow only when the caller gives a definite size (height/flex/flexGrow/absolute/stretch). tsc clean, jest 213/213.
Other fixes this run: mirrored Back button in auth (scaleX -1 flipped the text) -> new chevronLeft icon; Pause label wrapped to "Pau/se" in the dock -> one-line + font shrink on all dock buttons; Continue-watching progress bar was empty because the catalog had no durationSec -> added 87/69/30 s (measured with ffprobe).
VERIFIED ON SIMULATOR (iPhone 17, iOS 26.5, Expo Go):
- PASS Home (glass): full-bleed poster hero, ROOM 12 logo lockup in header, glass AI-generated chip, glass hero card with red glass button ("Continue episode 3" / "Watch episode 1 again"), Continue watching card with working progress bar ("7 s left"), episode list in a glass card with duration + Free / Unlocked / Soon tags (icon + text), header blurs on scroll, footer AI disclosure + 16+ line.
- PASS Floating glass tab bar (Home / Library / Profile) with selected pill; Profile tab renders (Guest avatar, Demo banner, Sign in / Create account, Settings, Terms, Privacy, Reset demo, version).
- PASS Create account screen (glass, blurred cinematic backdrop, demo banner, labelled glass fields, show/hide password, 16+ checkbox, helper text).
- PASS Glass player: glass Back, two-line episode chip, glass control dock (seek bar, time, Pause/Unmute/CC/Next), captions above the dock; controls auto-hide on start.
- PASS Toast now at the top, not over controls.
NOT VERIFIED (not run): Login and Forgot password screens, signup submit/validation, signed-in profile + Sign out, Welcome screen, Library and Settings tabs, glass paywall sheet, Up-next card, end screen in glass, swipe-up next, keyboard avoidance, VoiceOver, Reduce Transparency/Motion, Dynamic Type, performance with many blur surfaces, Android.
OPEN FINDINGS: (1) Mute shows "Unmute" on first launch of a fresh run: a persisted muted setting from an earlier stray tap; check default. (2) Settings row uses an info icon (needs a gear/sliders icon). (3) Player chip overlaps the burned-in "AI-GENERATED · TEST ONLY" label while controls are visible. (4) Reset demo row did not visibly confirm in my run (tap happened, Home then showed "Watch episode 1 again": behaviour not fully checked). (5) Expo Go dev gear overlaps header (dev only). (6) Privacy copy must mention the local r12:auth:v1 name/email entry (AUTH.md); Reset demo / sign-out wiring (useAuth().signOut) not confirmed.

## Lead run 5: remaining screens + rail, 2026-11-15 (iPhone 17, Expo Go; machine under load, screenshots lag taps, many waits)
VERIFIED:
- PASS Login screen (glass fields, demo banner, "< Back" fixed, Forgot password, Log in, Create account link); typing works; Return on email moves focus to password; Log in -> Profile shows "tester / Signed in as tester@example.com" with a Sign out row (mock only, test values). iOS offered "Save Password?" (system autofill; declined).
- PASS Settings (Captions on by default, Start muted, Haptic feedback toggles; About + AI disclosure). Note: "Start muted" was ON in my run (explains Unmute on first play): check the default on a clean install.
- PASS Library (Continue watching + Unlocked episodes; Library tab selected).
- PASS Reset demo: native confirm "Clear your demo unlock and watch progress on this device?" (Cancel / Clear); after Clear, Home returned to "Watch episode 1" with no Continue card; signed-in session kept.
- PASS Player: glass Back, episode chip, dock (one-line Pause/Unmute/CC/Next); controls auto-hide with a thin progress line; a tap on hidden controls only reveals them (no accidental Next).
- PASS NEW right rail: Like, My List, Share, Episodes (icon + visible caption), above the dock, clear of captions.
- PASS Up-next card (episode end -> "Up next: The Key, Episode 3, Locked", poster thumb, countdown ring, Stay here / See options) and then the glass PAYWALL: "Keep watching", context card "Episode 3 of 3 / The Key / Locked", demo banner, Weekly pass (7 days on this device) and Coins (episode 3 only) each with a Demo tag, equal-size "Maybe later", Terms/Privacy, AI line.
FINDINGS: (1) Rail tiles are unequal width ("Episodes" wider) -> ragged edge. (2) Paywall context card shows no visible blurred poster (area looks flat dark): the designed poster backdrop is not visible. (3) Keyboard on Login hides the red Log in button until Return/dismiss (keyboard-avoidance claim not met). (4) Settings row still uses the info icon. (5) iOS "Save Password?" prompt on a demo mock sign-in. (6) Start muted default ON in my run.
NOT RUN: Episodes sheet (episode ended before my tap), Like / My List / Share behaviour and the Library My List section, Welcome and Forgot-password screens, Sign out, Maybe later / unlock from the new paywall, swipe-up next, VoiceOver, Reduce Transparency/Motion, Dynamic Type, performance, other devices, Android.

## Lead run 6: UI fixes, 2026-11-15
Code changes (tsc clean, jest 226/226): (1) rail tiles fixed width 68 (Player.tsx); (2) paywall poster blur 22 -> 6, scrim unchanged at 0.62 (worst-case white text contrast ~6:1) (Paywall.tsx); (3) auth primary buttons (Log in / Create account / Send) moved into a pinned footer outside the ScrollView (AuthShell `footer` prop) so the keyboard cannot cover them; (4) new "settings" (sliders) icon for the Profile > Settings row. Finding 5 (Start muted ON) is NOT a code default: state.ts default is muted false; the ON in my run came from earlier testing.
VERIFIED ON SIMULATOR: Settings row shows the new sliders icon; the Log in button is pinned at the bottom of the Login screen, outside the scrolling form.
NOT RE-VERIFIED: the Log in button above the OPEN keyboard (the harness keyboard toggle was flaky: the keyboard did not appear in my screenshots), rail tile widths, paywall poster visibility, Signup / Forgot footers.

## Lead run 7: after review fixes + new Continue sign-in, 2026-11-15 (tsc clean, jest 267/267)
VERIFIED ON SIMULATOR:
- PASS Home renders after the blur-budget/memoization refactor; Continue watching bar shows real progress ("42 s left").
- PASS Profile -> "Sign in or create account" opens the NEW Continue screen: logo lockup, tagline, demo banner, equal-size white pills "Continue with Apple" and "Continue with Google" (marked dashed placeholder glyphs), glass "Continue with email", quieter "Continue as guest", "Demo buttons: the real Apple and Google buttons come with the real sign-in", legal line with Terms and Privacy Policy buttons (Root now passes onOpenLegal). Close "X" top right is partly covered by the Expo Go dev gear (dev only).
- PASS Continue with email: field auto-focuses, "Send code" button sits directly under the field (not behind the keyboard), subtitle "No password needed. In this demo nothing is sent."
FINDINGS: (1) new tagline "Short dramas. One room. Twelve doors." was written by the agent; owner should approve brand copy. (2) Close/dismiss X label overlapped by dev gear (dev only). (3) Simulator shows a first-run keyboard tip ("Speed up your typing...") that covers the keyboard until dismissed (simulator, not the app).
NOT RUN: the 6-digit code screen, resend timer and lockout, age sheet, Apple/Google mock flows, Delete account, Sign out result, Settings new toggles (hide controls, auto-play next), seek-bar thumb drag fix, Up-next with autoplay off, stall/timeout screen, coming-soon -> Home, AI chip on the player, Dynamic Type, VoiceOver, Reduce Transparency/Motion, Android.

## Lead run 8: leftovers + auth polish, 2026-11-15 (tsc clean, jest 273/273)
VERIFIED ON SIMULATOR: (1) Continue screen now has higher contrast (scrim 0.76, lighter muted text): readable; X close still under the Expo Go dev gear (dev only). (2) Continue with Google (mock) -> age sheet "One last thing" with checkbox "I am 16 or older", honest wording "intended for people aged 16 and over (rating not yet reviewed)", "Create demo account" -> Profile shows "Demo Google / Signed in with Google (demo) / Email: d***@example.com" (masked), Sign out, Delete account, Settings (sliders icon), Terms, Privacy, Reset demo.
NOT RUN: email 6-digit code screen, resend timer/lockout, Apple mock, Delete account result, Sign out result, new Settings toggles (hide controls, play next), seek-bar thumb drag fix, Up-next with autoplay off, stall/timeout screen, sheet VoiceOver focus on title, Dynamic Type, VoiceOver, Reduce Transparency/Motion, Android. Known limit: Age sheet's primary button can scroll off at the largest text sizes (GlassSheet has no footer slot).
