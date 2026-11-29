# Release runbook (web, iOS, Android)

Status 2026-11-29. Nothing here has been run against a real host, store or developer account. Items marked UNVERIFIED were not confirmed in official docs. Rule: the repo never holds signing keys, keystores, `.p8`/`.p12` files, provisioning profiles, service-account JSON or tokens (`scripts/security/scan-secrets.mjs` and the bundle gate reject them). They live in the owner's password manager / macOS Keychain / Play Console / App Store Connect, backed up offline.

Every `[OWNER: ...]` is a value only the owner can choose. Do not guess them.

## 0. Gate before any release
1. `scripts/security/run-all.sh --release` (bundle check, secret scan, node tests). It is RED while episodes 1-3 are `placeholder: true` in `app/data/catalog.json`. That is correct: placeholder media is "TEST ONLY" (CLAUDE.md) and must not ship.
2. Real episodes replace the placeholders: owner makes the videos, builds with `pipeline/build.py --publishable` only after licences are verified (`LICENSES.md`).
3. Free-launch build: `monetization` flag off, accounts flag off (`native/app.json` `extra.accountsEnabled` absent or not `true`, ADR 009).

## 1. Web

### Build
```
node scripts/build-web.mjs            # dev check: app/ -> dist/web/, no tests/, no dotfiles, no .map
node scripts/build-web.mjs --release  # same + scripts/security/check-bundle.mjs --dir dist/web --release
```
- `--out` must be a folder inside `<repo>/dist/` (default `dist/web`). `/`, the repo, `app/`, `native/`, `dist/` itself, ancestors, anything outside `dist/`, a symlink leading out of it, and an existing non-empty folder without a `BUILD_MANIFEST.txt` are refused with exit 2 before anything is deleted.
- JS ships only when reachable by imports from `app.js`, `sw.js` and the `sw.js` SHELL list; `core/fakes.js` is test-only and the build fails if the app imports it. Today this leaves out `core/accounts.js`, `core/fakes.js`, `core/ports.js` and `core/sync.js` (printed by the build). The build also fails if a SHELL entry would not ship.
- Media counts as referenced only when a RELEASED episode (one with `video`, per `validateCatalog`) uses it; captions/posters on a "Coming soon" row are refused, as is an invalid catalog. `check-bundle.mjs` uses the same rule (`scripts/security/release-media.mjs`).
- Exits 2 when `media/` holds files no released episode references; exits 1 when the release gate fails (the output folder is deleted so a failed release cannot be deployed).
- `dist/web/BUILD_MANIFEST.txt` lists file, size, sha256 (tab separated). It is written after the gate because check-bundle's allow-list does not know that file. Keep it as the release record; it may be deployed or kept out of the upload.
- `dist/` is git-ignored.

### Headers
Apply every header in `docs/app/SECURITY_HEADERS.md` (machine copy: `scripts/security/headers.example`, Netlify/Cloudflare `_headers` syntax). CSP must equal the `<meta>` CSP in `app/index.html` plus `frame-ancestors 'none'`. Start HSTS at `max-age=300`; raise after HTTPS is confirmed. Run its "Verify after choosing a host" checklist (curl headers, Range 206 on media, 404 on `/.env` and `/app.js.map`).

### Deploy
Host: [OWNER: static host, e.g. any provider with free egress or a hard cap and a budget alert; not chosen, not approved]. Domain: [OWNER: domain name]. CLAUDE.md: no paid hosting plan without asking first. Upload only the contents of `dist/web/`.
1. Build with `--release`; stop if non-zero.
2. Upload `dist/web/` to the host (host-specific, UNVERIFIED).
3. Set headers and cache rules, then run the checklist.

### Cache rules (from SECURITY_HEADERS.md)
| Path | Cache-Control |
|---|---|
| `/sw.js`, `/index.html`, `/manifest.webmanifest`, `/data/*` | `no-cache` |
| `/media/*` | `public, max-age=31536000, immutable`, Range support required; change a file by renaming it |
Bump `CACHE` in `app/sw.js` on every shell change, or returning users keep the old shell.

### Rollback
Keep the previous `dist/web/` (zip it with its BUILD_MANIFEST.txt, named by date) outside the repo. Rollback = redeploy that zip, then purge host/CDN cache for the `no-cache` paths. Because `/media/*` filenames are immutable, old media never conflicts. A service worker serves the old shell until it updates: the rolled-back `sw.js` must have a NEWER `CACHE` name than the broken release (bump it again, do not restore the old value).

## 2. iOS

Needs: a Mac with Xcode, an Apple Developer Program membership (US$99/yr, VERIFIED in RESEARCH_POLICY_VERIFIED.md; App Store Connect/TestFlight need enrollment).

### Local (Xcode) vs EAS
- Local: `cd native && npx expo prebuild --platform ios` generates `native/ios/` (documented at docs.expo.dev/guides/local-app-development, read 2026-11-29). Then open the `.xcworkspace` in Xcode, set Team, Product > Archive, Distribute App > App Store Connect. `expo run:ios --configuration Release` is documented as unsigned and not submittable, so use Xcode Archive for uploads. Prerequisite per Expo: Xcode set up locally.
- EAS Build: docs.expo.dev/billing/plans says Free accounts get "a limited quantity of low-priority builds", reset monthly; the page gives NO numbers. Exact Free-tier limits: UNVERIFIED (see expo.dev/pricing). Project rule: no paid EAS plan. `eas build --local` is mentioned by Expo but its page was not read: UNVERIFIED. Recommended path: local Xcode, no EAS.
- `native/ios/` and `native/android/` are generated. Do not commit them if they hold signing settings; decide when first generated (currently git-clean: they do not exist).

### Owner-only steps
1. Enroll in the Apple Developer Program. Team ID: [OWNER: 10-character Team ID from developer.apple.com > Membership].
2. Choose identifiers: Bundle ID [OWNER: reverse-DNS bundle identifier, final, cannot change after release]; App name [OWNER: store name, 30 chars max (UNVERIFIED limit)]; SKU [OWNER: any unique string]; primary language and category [OWNER].
3. Create the App record in App Store Connect with that Bundle ID. Fill privacy answers (app collects nothing in the free build, no accounts; confirm against the real code), support URL [OWNER], privacy policy URL [OWNER] (drafts: `LEGAL_AND_STORE_DRAFTS.md`), age rating, AI-content disclosure per `RESEARCH_POLICY_VERIFIED.md`.
4. Signing: let Xcode "Automatically manage signing" with the Team. The distribution certificate and profiles stay in the owner's Keychain / Apple account. Never export `.p12` or `.p8` into this repo. Back up the certificate [OWNER: where].
5. Apply the config changes from section 4 (the repo has the `.dev` bundle id today), prebuild, Archive, upload.
6. TestFlight: after processing, answer export-compliance (encryption) in App Store Connect (UNVERIFIED which answer applies; the app uses only OS HTTPS), add internal testers [OWNER: emails], later external testers (needs Beta App Review). TestFlight tester caps: UNVERIFIED.
7. Submit for review with screenshots [OWNER], review notes (free, no login). Apple 4.2 minimum-functionality is the main rejection risk (RESEARCH_POLICY_VERIFIED.md).

## 3. Android

Needs: Android Studio (SDK, emulator or device), Google Play Console account (US$25 one-time, VERIFIED), Java/Gradle via Android Studio.

### Build (AAB)
1. `cd native && npx expo prebuild --platform android` -> `native/android/`.
2. Upload key: the owner generates it ONCE on their machine, outside the repo: `keytool -genkeypair -v -storetype PKCS12 -keystore [OWNER: path outside the repo] -alias [OWNER: alias] -keyalg RSA -keysize 2048 -validity 10000` (standard JDK tool; flags UNVERIFIED against current docs). Passwords go in the owner's password manager. Gradle reads them from `~/.gradle/gradle.properties` (outside the repo), never from the repo. Back the keystore up offline: losing it blocks updates unless Play App Signing key reset is available (UNVERIFIED).
3. Enroll in Play App Signing when creating the app in Play Console (Google holds the app signing key; yours is the upload key). Details UNVERIFIED here.
4. `cd native/android && ./gradlew bundleRelease` -> `app/build/outputs/bundle/release/app-release.aab`. Play requires AAB for new apps (UNVERIFIED in this pass).
5. Target API 36 or higher (VERIFIED: required from 2026-08-31, RESEARCH_POLICY_VERIFIED.md). Confirm the generated `targetSdkVersion` after prebuild; the SDK 58 default is UNVERIFIED.

### Owner-only steps
1. Create the Play developer account: legal name, government ID, credit card, Android device verification (VERIFIED requirements). Account ID [OWNER].
2. Choose: Application ID / package [OWNER: reverse-DNS, permanent once uploaded]; app name [OWNER]; developer contact email [OWNER]; privacy policy URL [OWNER].
3. Create the app, complete Data safety form, content rating, target audience, ads declaration (none), and the in-app AI-content reporting mechanism Google requires (RESEARCH_POLICY_VERIFIED.md).
4. Closed testing, personal account created after 13 Nov 2023: at least 12 testers opted in continuously for at least 14 days before you can apply for production (VERIFIED). Recruit [OWNER: 12+ testers' Google accounts], add them to a closed-testing track, upload the AAB, share the opt-in link. Start the 14-day clock as early as possible; it is the longest lead item.
5. Apply for production access, then roll out (staged rollout recommended, UNVERIFIED).

## 4. Native release-config audit (read-only, state of 2026-11-29)

Files read: `native/app.json`, `native/package.json`, `native/assets/`, grep of `native/src`. No edits were made to `native/`.

| # | Item | Found today | Result | Required change for store builds |
|---|---|---|---|---|
| 1 | iOS bundleIdentifier | `com.example.room12.dev` | FAIL | Set to [OWNER: final bundle id]; `com.example` is a placeholder domain and `.dev` is a dev suffix |
| 2 | Android package | `com.example.room12.dev` | FAIL | Set to [OWNER: final application id] |
| 3 | App name / slug | name `ROOM 12`, slug `room-12` | UNVERIFIED | [OWNER: confirm store name; trademark and name availability not checked] |
| 4 | version | `1.0.0` | PASS | Fine for first release; bump per release |
| 5 | ios.buildNumber | absent | FAIL | Add `"buildNumber"` (string, must increase every upload) |
| 6 | android.versionCode | absent | FAIL | Add integer `versionCode` (must increase every upload). Expo may default it, UNVERIFIED |
| 7 | Permissions | none declared; deps (expo-video, haptics, blur, async-storage, linking) | PASS (provisional) | After prebuild, inspect the merged `AndroidManifest.xml` and `Info.plist` for unexpected permissions/usage strings. No camera/mic/location is used (SECURITY_HEADERS also forbids them on web). Add nothing |
| 8 | iOS usage strings | none | PASS | Not needed unless a permission-gated API is added |
| 9 | Apple privacy manifest (`PrivacyInfo.xcprivacy`) | not configured in app.json | UNVERIFIED | AsyncStorage and RN use required-reason APIs; Apple requires a manifest for such APIs. Whether SDK 58 packages ship their own and what the app must add was not verified. Check after prebuild and in Xcode's Privacy Report |
| 10 | ios.supportsTablet | `false` | PASS | Keep false unless iPad screenshots/layouts are done |
| 11 | Orientation / UI style | portrait, dark | PASS | none |
| 12 | Icon | `icon.png` 1024x1024 | PASS (size) | Owner to confirm it is final art, no alpha for iOS (UNVERIFIED rule) |
| 13 | Android adaptive icon | fg 512x512, bg, monochrome present | PASS (provisional) | Owner to judge art; `assets/expo.icon` (iOS 26 icon) exists but is not referenced in app.json |
| 14 | Splash | `expo-splash-screen` plugin, 1024px image, `#0b0b0e` | PASS | none |
| 15 | New architecture | no `newArchEnabled` key; RN 0.88 | UNVERIFIED | Believed to be the only mode in this RN version; confirm in the Expo SDK 58 changelog before relying on it |
| 16 | Expo SDK / RN / React | expo ~58.0.25, RN 0.88.1, React 19.3.0 | UNVERIFIED | Confirm SDK 58 is current stable and meets the Play target API 36 and Xcode requirements. Apple's minimum Xcode/SDK for uploads: UNVERIFIED |
| 17 | Node version | no `engines` in package.json; dev machine runs Node v24.15.0 | FAIL (undocumented) | Record the supported Node range from the SDK 58 docs (UNVERIFIED) in package.json `engines` or README |
| 18 | expo-dev-client | not a dependency | PASS | Do not add it; use a Release configuration/AAB `bundleRelease` |
| 19 | Dev menus / dev-only code | no `expo-dev-client`; `__DEV__` use not exhaustively audited | PASS (provisional) | Release/bundleRelease builds disable the RN dev menu (standard RN behaviour, UNVERIFIED for 0.88). Never ship a Debug build |
| 20 | "TEST ONLY" label in release | grep of `native/src` finds no "TEST ONLY" string; `native/assets/media/ep1-3` mirror the web placeholders | FAIL | The label is burned into placeholder media by the pipeline, not code. Replace `native/assets/media/ep1-3.*` with publishable episodes; build with `--publishable` |
| 21 | Demo paywall wording / mock auth | `src/core/entitlements.ts` "Demo entitlements", `resetDemo`, `Paywall.tsx` | FAIL (provisional) | Free launch must not show demo strings (PRODUCTION_READINESS_PLAN item 5). Another engineer is editing native/src; re-check after their work |
| 22 | Accounts flag | `expo.extra.accountsEnabled` not set -> OFF | PASS | Keep absent/false for the first release |
| 23 | Scheme | `room12` | PASS (provisional) | [OWNER: confirm deep-link scheme] |
| 24 | Signing material in repo | none found; `native/android`, `native/ios` do not exist | PASS | Keep it that way |
| 25 | `private: true`, scripts | `reset-project` script references `./scripts/reset-project.js` which does not exist | FAIL (cosmetic) | Remove the dead script; not a store blocker |
| 26 | EAS config | no `eas.json`, no `extra.eas.projectId` | PASS (by design) | Local build path chosen; add only if the owner picks EAS (cost UNVERIFIED) |
| 27 | Media size in the binary | `native/assets/media/*` bundled | UNVERIFIED | Real episodes may bloat the app; stores cap binary size (limits UNVERIFIED). Consider remote hosting (needs a host decision) |

Summary: 8 FAIL (1, 2, 5, 6, 17, 20, 21, 25), 5 UNVERIFIED (3, 9, 15, 16, 27), the rest PASS or provisional PASS.

## 5. Order of work
1. Owner: pick host, enroll Apple ($99) and Google ($25) accounts, choose all `[OWNER: ...]` ids.
2. Owner: start the 12-tester / 14-day Play closed test as soon as a signed AAB exists (this gates Android production).
3. Agent: apply section 4 FAIL items to `native/app.json` once identifiers exist.
4. Owner: real episodes replace placeholders; `build-web.mjs --release` and `run-all.sh --release` go green.
5. Deploy web, upload TestFlight / closed-test builds.
