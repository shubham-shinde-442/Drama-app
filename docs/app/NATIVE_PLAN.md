# Native app plan (approved by the owner 2026-11-14: React Native + Expo, TypeScript; iOS + Android; ZERO COST)
Status: PLAN. No native code, folder or package exists yet. Nothing was installed.

## Constraints
- Zero cash cost: simulator/emulator only. No Apple/Google developer accounts, no store release, no paid Expo/EAS plan, no payment provider.
- Dependencies: only free, permissively licensed; each listed in root LICENSES.md before install (owner asked to approve non-trivial ones).
- No real payments: the paywall stays a labelled demo until the owner approves store/payment costs.

## Machine check (read-only, 2026-11-14)
- Xcode 26.6 installed. `simctl` listed 0 available iPhone simulators (iOS Simulator runtime may need downloading in Xcode; UNVERIFIED).
- Node 24.15.0, npm 11.12.1 present. `java` exists at /usr/bin/java (may be only a stub; unverified). No Android SDK, adb or emulator: Android Studio would be a large free download needing owner approval.
- 152 GiB free disk.

## Architecture
- One Expo (managed, TypeScript) project; reuse app/core/ logic by porting it to TypeScript with its 110 tests (node:test -> keep as-is where possible or move to the Expo-default Jest, which is a dependency to approve).
- Screens: Home, Player (expo-video), Paywall (demo sheet), Terms/Privacy placeholders, End-of-series. Captions drawn from the same .vtt files by our own overlay; CC preference persisted (AsyncStorage). Progress/entitlements in local storage (same r12:v1 shape).
- Accessibility: native a11y props mirroring A11Y_REVIEW.md (labels containing visible text, modal focus handling, slider with adjustable actions, reduced-motion support).
- Distribution: Expo Go / development build on simulator and emulator only.

## Steps (each ends in tests + a simulator check; reviews/QA/critics per TEAM_AND_PROCESS)
1. Decision gate (owner): approve folder location (proposal: `/Users/newtonuser/testapp/native/`, outside the allowed edit folders of this session, so it needs explicit go-ahead), approve package list, approve iOS runtime download and Android Studio install.
2. Scaffold + port core logic with tests.
3. Player + captions + progress. 4. Paywall demo + entitlements. 5. a11y + legal placeholders. 6. Review, QA, critics. 7. Owner demo on simulator.

## Open risks
- Store rules for digital goods and AI-content disclosure (unverified; research before Stage 3).
- Expo SDK versions/limits must be checked on docs.expo.dev before pinning (not done).
- Video streaming format (mp4 vs HLS) and hosting remain undecided (zero-cost, see COSTS.md).
