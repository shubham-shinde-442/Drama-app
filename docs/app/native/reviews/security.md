# Security + privacy review: native app (Expo SDK 58), 2026-11-15

Scope: /Users/newtonuser/testapp/native (src, app.json, package.json, package-lock.json, assets). Read-only static review plus `npm audit --omit=dev`. No code edited, no Metro, no simulator, no git. Nothing was run on a device, so runtime claims (iOS password prompts, backup behaviour) are marked UNVERIFIED.

## Verdict
High findings open: NO. Medium: 3. Low: 6. Info: 5. The app has no network use, no secrets, and no real security claims; the main gaps are privacy copy that no longer matches behaviour and Reset demo not clearing the saved account.

## Findings

### Medium
**NX-1 (med) Privacy text is wrong for the native app and omits the account data.**
- File: src/data/copy.json:76 (`privacy_body`).
- Evidence: it says "This build has no accounts" and "in your browser's local storage". The native app has a mock sign-up that saves display name + email under `r12:auth:v1` (src/state/auth.ts:30), stores UI prefs under `r12:ui` (src/screens/tabs/prefs.ts:25), and uses AsyncStorage, not a browser. AUTH.md already lists this as pending ("Privacy copy must now say").
- Fix: replace the body with text that names: watch progress, demo unlock, settings, likes/My list (`r12:v1`); optional demo account name + email (`r12:auth:v1`, never the password); haptics preference (`r12:ui`); all on this device only, nothing sent; how to remove (Log out, Reset demo once NX-2 is fixed, or delete the app). Also say the data is in the device's normal app storage and may be included in device backups (UNVERIFIED, see NX-5). Remove "browser".

**NX-2 (med) "Reset demo" does not remove the saved name and email.**
- File: src/screens/tabs/Profile.tsx:25 calls only `store.resetDemo()`; src/core/state.ts:109 `resetDemo` keeps settings, likes, myList by design. Nothing calls `signOut()` there. AUTH.md ("Reset demo must clear r12:auth:v1") says it must.
- Evidence: grep for `signOut` shows only Profile.tsx:19,49 (the Log out row) and auth.ts.
- Impact: a user who resets expecting a clean slate (and the confirm text, copy.json:16, only mentions unlock and progress) still has their email on disk. Personal data left behind.
- Fix: in `reset`, also call `signOut()` (or add a separate "Delete my data" action that also clears `r12:ui`, likes and My list), and update `home_reset_confirm` to say what is cleared. Add a jest test that the auth key is removed.

**NX-3 (med) Age gate and 16+ copy are an unverified assumption, with no consent text for storing the email.**
- File: src/screens/auth/Signup.tsx:62 (checkbox), src/data/copy.auth.json:21; D-8/Q9.
- Evidence: a self-declared checkbox is the only gate; the email is written to disk with no purpose statement at the point of entry (only the generic Terms/Privacy links, which are placeholders per `privacy_title`).
- Impact: low technical risk while demo-only, but a compliance gap if the build is ever distributed (TestFlight/store). UNVERIFIED: which age and privacy rules apply; not researched.
- Fix: before any external build, add one line under the email field ("Saved on this device only") and have the owner/lawyer settle the age rule. Already tracked in AUTH.md "What Stage 2 must replace".

### Low
**NX-4 (low) Password handling: no leak found, but residual points.**
- Verified by reading: src/state/auth.ts never stores or logs the password (it is a parameter that goes only to `validateLogin`/`validateSignup`); persisted JSON is built from `{displayName,email}` only (auth.ts:30). `sanitizeStoredUser` returns only those two fields (authValidation.ts:~137). Errors are copy keys, never echoing input (auth.ts:50,55; parts.tsx ErrorSummary uses `ta(key)`). No console.* in auth code. Secure toggle defaults hidden (GlassInput.tsx:30).
- Residual: (a) the password sits in React `useState` per keystroke (Login.tsx:12, Signup.tsx:15-16) and in `StrengthHint` props; it is cleared on unmount and after success, but NOT after a failed submit, and JS strings cannot be wiped (AUTH.md admits this). (b) `passwordStrength`/`validatePassword` compare to the email local part only; irrelevant for a mock. (c) Gallery.tsx:97 has its own `pw` state, dev showcase only.
- Fix (optional): clear the password state on failure paths too; nothing else needed for a mock.

**NX-5 (low) AsyncStorage data is unencrypted and likely in device backups; name + email are personal data.**
- Files: src/state/auth.ts:30, src/services/persist.ts. Matches AUTH.md "Threat notes".
- Evidence: plain `setItem` of JSON. UNVERIFIED: whether AsyncStorage's directory is included in iCloud/iTunes backups on iOS (commonly yes unless excluded; not tested here).
- Fix: Stage 2 should move identity to Keychain via expo-secure-store (a new dependency, so owner approval needed, free MIT). For the demo, accept and disclose in the privacy text (NX-1).

**NX-6 (low) No size cap on raw stored strings before `JSON.parse`.**
- Files: src/services/persist.ts:16 (`multiGet` into a Map, any size), src/core/state.ts:~75 `parse(txt)`, src/core/authValidation.ts `sanitizeStoredUser`, src/screens/tabs/logic.ts:63 `parseUiPrefs`.
- Evidence: the parsed objects are well bounded (items capped at 1000/4000, name 40 code points, email 254), and every parse is in try/catch returning defaults, but a tampered multi-MB value would still be fully read and parsed at start-up. Needs a rooted/jailbroken device or backup edit, so impact is local self-DoS only.
- Fix: `if (raw.length > 65536) return default` before parse in the three readers. Cheap.

**NX-7 (low) `progress` keys and values are not length/range limited.**
- File: src/core/state.ts:20 `sanitizeProgress` accepts any finite number >= 0 (e.g. 1e308) and keys 1..any digits string (e.g. a 4000-digit key). Capped at 1000 entries but keys are not length-limited, so the stored object could be large.
- Impact: tamper-only, local. A large `progress` could make the player seek to an absurd time (likely clamped by the player; UNVERIFIED).
- Fix: require `/^[1-9]\d{0,3}$/` for keys and clamp `t` to e.g. 86400.

**NX-8 (low) Repo hygiene: native/LICENSE is the Expo template's MIT file naming "650 Industries" as copyright holder.**
- File: /Users/newtonuser/testapp/native/LICENSE (line 3).
- Impact: wrongly attributes the app's own code to Expo; no licence statement for the project's code and assets (AI-generated media, hand-authored logo). Not a security issue but a legal-hygiene one.
- Fix: delete or replace with the owner's chosen licence/"All rights reserved"; keep Expo's licence only in a third-party notices file.

**NX-9 (low) Bundled media and logo are not covered by LICENSES.md for the native app.**
- Files: native/assets/media/ep1-3.mp4/.jpg/.vtt (about 16.7 MB), native/assets/brand, LICENSES.md (native section lists only npm packages, lines 47-73; I did not find a row for the bundled episodes).
- Evidence: root CLAUDE.md says free-tier or AI clips are "test only" until licences are verified (FLUX/Wan gated terms unread, LICENSES.md "Before removing TEST ONLY"). The native catalog has `aiLabel: "AI-generated fictional series"` (catalog.json:8), which is good. I did not play the videos, so I cannot confirm a TEST ONLY burn-in or watermark state (UNVERIFIED).
- Fix: add a "Bundled media" table to LICENSES.md (source model, licence, status), and do not submit to any store until the open items in LICENSES.md are closed.

### Info
**NX-10 (info) Entitlements are client-side demo state; nothing implies real security.**
- src/core/state.ts, entitlements.ts, store.ts: `weeklyUntil` is clamped to now + 7 days on read (state.ts:~47), episode unlocks are a capped sorted set. A user can still edit AsyncStorage to unlock, and the videos are bundled in the binary (assets/media), so they are playable by anyone with the .ipa. UI copy says demo (copy.auth demo_banner; Paywall labelled demo per SECURITY.md). Matches D-8 and SECURITY.md "forged by design". No finding beyond: nothing may be gated on `useAuth().user` (AUTH.md says the same).

**NX-11 (info) No network use in app code.**
- Searched src, app.json, metro.config.js for `fetch(`, XMLHttpRequest, WebSocket, Linking, `http://`, `https://`, openURL, eval, Clipboard. Only hit: src/screens/Player.tsx:130 `fetch(asset.localUri ?? asset.uri)` which reads the bundled .vtt. In a release build this is a local file URI; under `expo start` it is the Metro dev server over http on the LAN (dev only). The text is capped at 262144 chars before parsing (Player.tsx:131) and VTT parsing is local. No analytics, ads or SDKs.
- Third-party libraries could still make requests internally (e.g. Expo dev tooling in dev builds); runtime traffic was NOT captured (UNVERIFIED).

**NX-12 (info) Deep links.**
- app.json sets `"scheme": "room12"` and uses expo-router with one route (src/app/index.tsx) and `<Slot/>`. `grep` finds no use of `useLocalSearchParams`, `useURL` or `Linking` handlers, so no URL parameter reaches app logic, auth or entitlements. Any `room12://x` path would hit expo-router's default unmatched route (UNVERIFIED, behaviour not run). Another app can open the scheme (scheme hijack is possible for custom schemes), but there is nothing sensitive to receive. Fix when Stage 2 adds links: use Universal Links with associated domains, validate every parameter, never put entitlement in a URL.

**NX-13 (info) Share.share content is static, no URL, no PII.**
- Player.tsx:185 shares `player_rail_share_message` = "Watching ROOM 12 (AI-generated fictional series)" (copy.json:145). Contains no user name, email, progress or link. (Product note: no link means no growth value, not a security point.)

**NX-14 (info) Logging.**
- Only console.* call in app code: src/state/AppContext.tsx:46 `console.error("catalog:", ...)` with catalog validation errors (static bundled data). No auth, storage or user data is logged. `__DEV__`, test hooks (`window.__r12`, `?test=1` from the web prototype) and debug flags: none found in native/src. src/testing/ holds jest helpers only and is imported only from src/__tests__ (checked by grep: no import from screens/components). 57 `testID` props exist in production UI; harmless (they only help UI tests; accessibility identifier exposure is negligible).

**NX-15 (info) app.json permissions/entitlements/ATS.**
- app.json declares no iOS `infoPlist` overrides, no `NSAppTransportSecurity`, no usage-description strings (camera, mic, location, tracking), no associated domains, no push, no background modes, and no Android `permissions` array. So ATS is at its secure default and no extra permissions are requested by config. UNVERIFIED: autolinked native modules may add their own manifest entries and Apple privacy-manifest requirements (AsyncStorage uses UserDefaults/file APIs, "required-reason APIs"); not checked in a generated ios/ project because none exists. `bundleIdentifier` / `package` are `com.example.room12.dev` (placeholder; must change before any store submission). `supportsTablet:false`, `userInterfaceStyle:dark`.
- Info: dev build `expo-dev-client` is not installed; Gallery.tsx (a dev showcase with a password-type input) is exported from src/components/glass/index.ts so it is bundled although no screen mounts it (grep: no importer outside the glass folder). Consider excluding it from the barrel.

## Dependencies and licences
`npm audit --omit=dev` (contacted the npm registry, read-only), result: 3 moderate, 0 high, 0 critical, all one chain: minimatch 7.0.0-11.0.0 (GHSA-g3hv-75wg-m249, DoS via glob parts amplification) via @expo/fingerprint via expo. These are build/CLI tooling in node_modules, not code bundled into the app (UNVERIFIED by inspecting the Metro bundle, but @expo/fingerprint is a CLI package). The suggested `npm audit fix --force` installs expo@52.0.49, a downgrade from SDK 58; do NOT run it. Fix is to wait for an Expo SDK 58 patch that bumps @expo/fingerprint; track as accepted risk.
- No direct dependency is known to me to be vulnerable beyond the above (UNVERIFIED beyond what audit reports; audit only covers advisories known to the registry).
- Licences (from package-lock.json `license` fields, production packages only, 551 entries): MIT 468, ISC 33, BSD-2/3 16, Apache-2.0 5, MPL-2.0 12, BlueOak-1.0.0 3, (MIT OR Apache-2.0) 1, 0BSD 1, Unlicense 2, CC0-1.0 1, (MIT OR CC0-1.0) 2, Python-2.0 1, CC-BY-4.0 1, (BSD-3-Clause OR GPL-2.0) 1. No GPL/AGPL/LGPL-only package.
  - MPL-2.0: lightningcss and its 11 platform binaries (file-level copyleft; build-time CSS tool pulled by expo/metro, not shipped in the iOS bundle; fine unless modified and distributed).
  - CC-BY-4.0: caniuse-lite (browserslist data, build time). Python-2.0: argparse (build tooling). Neither ships in the app.
  - node-forge is (BSD-3-Clause OR GPL-2.0): choose BSD-3. Build tooling only.
  - All direct deps match the LICENSES.md native table (MIT). Lock file has no entries without a licence field (`?` count 0).
- LICENSES.md "Native app dependencies" table does not mention the transitive MPL/CC-BY packages; add a one-line note (build-time only).

## Privacy copy vs real behaviour
| Data | Where | Privacy text says? |
|---|---|---|
| progress, last, unlock, likes, My list, settings (`r12:v1`) | AsyncStorage | Partly: mentions progress, unlock, settings; omits likes and My list; says "browser's local storage" (wrong) |
| display name + email (`r12:auth:v1`) | AsyncStorage | NO. Text says "no accounts" (NX-1) |
| haptics pref (`r12:ui`) | AsyncStorage | NO (minor) |
| password | never stored | not mentioned; should be stated |
| network | none | "sends no data anywhere": accurate for app code (NX-11) |
| Reset demo | clears pass/progress/last only | text says Reset demo removes the data; account and prefs stay (NX-2) |
Gaps to close: browser wording, accounts, email storage, likes/My list, haptics key, backups note, how to delete, data controller (owner to-do already present in copy.json:77-78), age rule (NX-3).

## What I tried
- Read SECURITY.md, AUTH.md, DECISIONS.md D-8, ARCHITECTURE.md section 5-6 (Stage 2 contract: server-side gating, signed URLs; none of it exists in native), LICENSES.md. D-8 confirmed consistent with code: no network, no password persistence.
- Read in full: src/state/auth.ts, src/core/authValidation.ts, src/core/state.ts, store.ts, services/persist.ts, screens/auth/Login.tsx, Signup.tsx, parts.tsx, tabs/prefs.ts, tabs/logic.ts (prefs), data/media.ts, copyAuth.ts, app/_layout.tsx, index.tsx, metro.config.js, app.json, package.json. Partly read: Player.tsx (share, caption fetch), Profile.tsx, AppContext.tsx, GlassInput.tsx.
- Auth input checks: control/bidi/zero-width characters stripped from names (authValidation.ts:14-17), name capped 40 code points, email regex with local 64 / total 254 limits, passwords capped by `maxLength={128}` at the field only (validators have no upper bound, so a programmatic call could pass any length; UI-only so ok). Error messages are fixed copy keys. `ta()` uses `hasOwnProperty`, so `__proto__`-style keys can't read prototype members.
- iOS autofill (UNVERIFIED, not run): Login uses `textContentType="password"`/`autoComplete="current-password"`, Signup uses `newPassword` on both password fields. On a real device this can trigger the "Strong Password" suggestion and, after submit, the "Save Password?" prompt, which stores whatever fake credentials the tester typed into iCloud Keychain. Without associated domains (none configured) iOS typically ties saved entries to no website, so the prompt may be limited; behaviour not observed. Because this is a mock, consider `textContentType="none"` on the sign-up password fields or leave it and state it in the test plan so a tester does not save a real password into a demo. Email fields autofill the user's Contact email, acceptable.
- Ran `npm audit --omit=dev` and parsed package-lock.json licences with node (read-only).
- Not done: runtime traffic capture, ios/ prebuild inspection, privacy manifest check, binary/asset metadata inspection of the mp4s (EXIF/watermarks), simulator or device runs, `tsc`/jest runs.

## Fix order
1. NX-1 and NX-2 (copy plus one `signOut()` call and a test).
2. NX-8, NX-9 (licence files), then NX-6/NX-7 (cheap parse caps).
3. Before any external build: NX-3, bundle id, privacy manifest check, Stage 2 items in SECURITY.md (X-14..X-26).
