# Auth (native, UI-only mock) - ROOM 12 working title

Updated 2026-11-15 (supersedes the password version). Governing decision: DECISIONS D-8 (UI only, local mock, no backend).
Verified by tests: `npx tsc --noEmit`, `npx jest` (pure logic and store). NOT RUN: simulator, VoiceOver, Dynamic Type, Reduce Transparency, keyboard behaviour, SMS/password-manager code autofill (lead verifies on the shared simulator).

## 1. Current mock behaviour
- Entry: one Continue screen. Equal 52 pt buttons in this order: Continue with Apple, Continue with Google, Continue with email, then a quieter Continue as guest. Legal line "By continuing you agree to the Terms and Privacy Policy" with Terms / Privacy Policy buttons (they work only if the host passes `onOpenLegal`). A demo banner is visible on every auth screen.
- Apple and Google buttons are white pills (black / dark text) with a clearly marked PLACEHOLDER glyph (`ProviderGlyph`, dashed circle with a letter). They are not trademark logos. At integration they are replaced by the official Apple button and Google's official button or SDK button (multi-colour "G", never monochrome; Google at least as prominent as the other providers: same size and weight).
- Providers are mocks in `src/services/authProviders.ts`: Apple returns a fake "Hide My Email" relay address and no name; Google returns `demo.google@example.com` / "Demo Google"; email accepts any valid address plus any 6 digits. Results are `AuthResult = { provider, subject, email?, displayName?, isNewUser }` and contain NO tokens. A registry (`getProvider`/`setProvider`) lets real providers replace the mocks without touching screens.
- Email is passwordless: email, then a 6-digit code (iOS `oneTimeCode`, numeric keypad, auto-submits on the 6th digit, progress announced, 30 s resend, 5 wrong tries lock for 60 s, one generic error text). "Demo: enter any 6 digits". Nothing is sent. The lock lives in memory for the session (a restart resets it: mock only).
- New users see a one-time sheet "I am 16 or older" (assumption D-8/Q9, 16+ is unverified and not researched) BEFORE the demo account is created; cancel creates nothing. Returning (same provider and email already signed in on this device) skip it.
- Cancelling a provider is silent (no error). A second tap during a running sign-in is ignored.
- Passkeys: feature flag `AUTH_FEATURES.passkeys = false`, not rendered anywhere.
- Profile: shows "Signed in with Google (demo)" and a masked email (`j***@example.com`, "Hidden by Apple" for relay addresses); Sign out; Delete account (confirm dialog; removes the local sign-in data only); Reset demo also signs out (finding NX-2).
- Stored on device (AsyncStorage `r12:auth:v1`): `{displayName, email, provider, ageOk: true, ageAt}`. The reader rejects wrong shapes, caps lengths, drops unknown fields. No passwords exist anywhere in the app; no tokens are kept; nothing is logged.
- Sign out, guest and Delete account all remove the entry, so signing in again later asks the 16+ question again.

## 2. Provider matrix
| Method | Needs (prerequisite) | Owner action | Packages that WOULD be added (none installed; each needs owner approval + a LICENSES.md row) |
|---|---|---|---|
| Apple | Development build (not Expo Go); the "Sign in with Apple" capability on the app's bundle id, which needs Apple Developer Program membership (paid; price UNVERIFIED, check Apple's site) | Join the program, enable capability | expo-apple-authentication |
| Google | Google Cloud project with OAuth clients (iOS client id, web client id for server verification) under the owner's Google account; development build | Create the OAuth clients | a Google sign-in library for React Native (choice not made) |
| Email code | An email service to send codes (cost, unverified) and a server to issue/verify them | Pick a sender, approve cost | none on device |
| Passkeys | Domain with associated-domains file, server WebAuthn, paid Apple team for associated domains | Decide later | expo-passkeys or platform passkey APIs (not chosen) |
| Guest | nothing | none | none |
Session tokens: expo-secure-store (Keychain) when real sessions exist. Dev builds need Xcode and CocoaPods; CocoaPods is NOT installed on this Mac.

## 3. Stage 2 server requirements
- Verify the Apple identity token and the Google ID token on the server (signature, issuer, audience, expiry, nonce; PKCE for any redirect flow). The app never trusts a client-supplied email or name.
- Short-lived access token plus refresh token kept in Keychain; revocation on sign out; rate limits and lockouts enforced server-side (the client lock here is cosmetic).
- Account linking rules (same verified email across Apple/Google/email; never link on an unverified email; Apple relay addresses are separate identities until the user links them).
- Deletion endpoint with real erasure (and Apple "Sign in with Apple" token revocation on delete) plus an export path.
- Email code sending: single-use, short expiry, hashed at rest, same response whether or not the address exists.
- Age handling decided with legal advice, not a checkbox only.

## 4. Policy notes (UNVERIFIED here; verify on the official Apple and Google sites)
- App Store guideline 4.8: an app that offers a third-party or social login must also offer Sign in with Apple or an equivalent privacy-preserving login. Apple and Google are therefore offered together at equal size. Email-only would not trigger it.
- Apple expects in-app account deletion for apps that allow account creation. The Delete account row exists, but today it only removes local data.
- Google: recommended button texts are "Sign in with Google", "Sign up with Google", "Continue with Google"; follow the branding guide or use the official SDK button.

## 5. Privacy copy
`privacy_body` in copy.json now lists what is stored on this device (r12:v1, r12:ui, r12:auth:v1), that nothing is sent, that no accounts exist online, and that a host will see request data such as IP. It remains a placeholder and not legal advice. Still open for the owner: the Reset demo confirm text (`home_reset_confirm`, not in this task's files) says only "unlock and watch progress"; it should also mention sign-in data.

## 6. NOT done
- No real Apple, Google or email sign-in, no network, no tokens, no server, no email service, no passkeys, no secure storage.
- No official Apple/Google assets or SDK buttons (placeholders only).
- No packages installed, no Apple/Google accounts created, no capability configured.
- The Terms/Privacy buttons need `onOpenLegal` from the host (`Root.tsx` does not pass it yet).
- Real account deletion request flow, age verification, account linking, rate limits (all Stage 2).
- Simulator, VoiceOver, Dynamic Type, Reduce Transparency and autofill behaviour not tested.

## 7. Contract
`AuthFlow({ initialMode, onDone, onClose, onOpenLegal? })` in `src/screens/auth/index.tsx` (both modes open the same Continue screen).
`useAuth(): { user: {displayName, email, provider, ageAt} | null, ready, signInWith(id, input?), confirmAge(pending), continueAsGuest(), signOut(), deleteAccount() }`. The old `signIn(email, password)` / `signUp(...)` are removed (no passwords). Copy: `src/data/copy.auth.json` via `ta()`.

## 8. Accessibility pass (NQ-11, NQ-12, 2026-11-15)
- Contrast constants live in `src/core/authContrast.ts`, asserted in `src/__tests__/authContrast.test.ts` against a worst-case WHITE poster pixel: scrim 0.58 -> 0.76; muted `#b4b1bb` -> `#e6e3ec` (7.4:1), error `#ffb5b8` 5.6:1, text 9.4:1; banner/error summary on dark glass >= 4.5:1 over white and black frames; field border is now a solid 1.5 pt `#c4c1cd` (>= 3:1 vs field and backdrop). `Field` in `auth/parts.tsx` replaces GlassInput on auth screens (GlassInput itself is unchanged and still has the 2.12:1 border for other screens).
- Close/Back: visible text label, name starts with it, hint "Leaves sign in", header row wraps at large Dynamic Type.
- Code step: announces "Checking code" on the 6th digit; lockout is a visible panel with a full sentence, announced once (not each second); resend timer has a written note plus a hint, and "You can ask for a new code now" is announced when it ends.
- Layout: primary actions of Email/Code steps moved to the footer outside the ScrollView (KeyboardAvoidingView keeps them above the keyboard); only `minHeight`s are used. Age sheet: GlassSheet scrolls its content (not ours to change); max height 0.92.
- NOT RUN: simulator, VoiceOver, Dynamic Type, keyboard, real blur. The Age sheet's "Create demo account" can still scroll off at AX5 (GlassSheet has no footer slot).
