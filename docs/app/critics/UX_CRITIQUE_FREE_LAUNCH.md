# UX critique: free launch (ROOM 12)
Date 2026-11-29. Reviewer: independent product-design critic, read-only. Not a conformance audit; WCAG notes are heuristic.

## Method and evidence labels
- [RAN] observed in Chrome on the web app (localhost:8080, one new tab, desktop-width window showing the 9:16 column). Seen: Home with saved progress ("Continue episode 2"), tap into episode 2, player with captions on, sound on, Next and CC buttons. I did not run offline, error, end-of-series or 320px states, and did not hear audio.
- [READ] inferred from source and copy files only. The native app was NOT run.
- Baseline: the owner's own STATUS.md says native play/next/end/flip is unverified on the simulator, and the content is 3 placeholder episodes.

## Findings, ranked by impact on a first-time viewer

### 1. HIGH - The first thing a viewer watches is labelled "PLACEHOLDER / TEST ONLY"
Evidence [RAN]: episode 2 shows a gradient slate with "S02", "PLACEHOLDER 3.9s", a shot description ("Jonah in the doorway, backlit...") and a burned-in "AI-GENERATED · TEST ONLY" tag, plus the app's own "AI-generated" badge top right (two AI labels on one frame). Home rows append "(sample video)" ([READ] app/app.js renderHome, native Home.tsx). Ep1 poster on Home is a real-looking still, so the promise on Home is broken one tap later.
Impact: no hook; the hero promises a thriller and delivers a slide. Anyone arriving from a TikTok clip bounces.
Fix: do not ship to outsiders until at least ep1 is a real clip; if it must ship, say so honestly on Home ("Preview build: sample footage") rather than inside the frame, and remove the duplicate badge by using only one AI label.

### 2. HIGH - Dead end after episode 3, and the series is not finished
Evidence [READ]: catalog has eps 4-6 "Coming soon" (app/data/catalog.json); `nextActionFor` returns "soon" and web `advance()` sends the viewer Home with a toast, then shows the end screen ("That's the end, for now. More are on the way.", copy.json end_title/end_body). Next button stays visible on ep3 because ep 6 is the last catalog item (player.js start(), isLast).
Impact: the viewer is told "end" while the Home list still shows three "Soon" rows; a cliffhanger with nothing to do next is the worst moment for retention. Three "Soon" rows read as unfinished product.
Fix: end card after the last playable episode with: a recap/cliffhanger line, a "Tell me when ep 4 drops" action (see 4), "Watch again", and a share/follow-socials link. Hide the "Soon" rows or collapse to one "Episodes 4-6: coming" row. Hide Next on the last playable episode.

### 3. HIGH - "Free" messaging is silent, so the later paywall will feel like a bait-and-switch
Evidence [READ]: with monetization off, all "free" wording is removed (FREE_LAUNCH_DESIGN.md section 1); the string is only in terms_body_free ("free to watch") buried in a placeholder Terms page. No sentence on Home or the store listing says "free" or "free for now". Meanwhile Terms/Privacy are labelled "PLACEHOLDER - not legal advice" and the footer asks for owner todo lists (copy.json legal_*).
Impact: viewers form a "free forever" assumption by default; a later paywall then reads as a reversal. Placeholder legal copy visible to the public also erodes trust.
Fix: decide the promise now. Option A: honest, small line on Home: "Free to watch during launch. Episodes released while we are free stay free." (grandfathering, owner decision Q3). Option B: say nothing but never lock anything that was ever free. Replace placeholder legal text before any public link.

### 4. HIGH - No way to come back: no reminder, no follow, no notification
Evidence [READ]: no notification, email-capture or "notify me" surface in web or native; Library/Continue only help someone who already returned. Soon-rows are inert (toast "This episode is coming soon").
Impact: with 3 episodes and a drip release, retention is the whole game; right now a finished viewer has no reason or path to return.
Fix (cheapest first, all zero cost): make "Soon" rows a "Remind me" that adds to the PWA/home-screen prompt or, on native, a local notification on a set release date (requires owner to publish a date); link to the TikTok/Reels/Shorts account on the end card, since growth is organic clips. Do not add email capture without a privacy decision.

### 5. MEDIUM-HIGH - Fake sign-in exists in native although nobody needs an account
Evidence [READ]: native has a Profile tab with Sign in / Create account, Apple and Google buttons that are MOCKS, a mock email code and a 16+ age sheet (screens/auth/index.tsx header comment, copy profile_signin/profile_signup). Profile banner (free) says "Nothing is saved online. Your sign-in details stay on this device." Web has no accounts at all (privacy_body: "no accounts").
Impact: a free launch with local-only state gives accounts no value; offering "Sign in with Apple/Google" that does nothing is deceptive UX and a store-review risk. It also breaks web/native parity.
Fix: remove the Sign in/Create account rows from Profile at launch; keep "Guest" with Settings, Reset progress and legal. Add real accounts only when there is a server feature (cross-device continue, purchases).

### 6. MEDIUM-HIGH - Sound and autoplay on first run are untested and the default is unmuted
Evidence [RAN]: tapping the Home CTA starts playback immediately with captions on; settings default `muted: false, captions: true` (app/core/state.js:9). [READ] native Player sets muted from store the same way and the Settings toggle is called "Start muted" with no first-run explanation. Web does not autoplay on open; the viewer must tap the CTA (good for browser policy, but one extra step versus a vertical-drama feed).
Impact: from a tap the user gets sound, which is fine; but a viewer who opens the link in a quiet place has no discoverable first-time prompt, and a non-tap deep link `#/watch/2` may be blocked from autoplay. [READ] the player handles blocked play by showing the play mark, which is acceptable.
Fix: keep captions ON by default (right for silent viewing; make D-1 official). Show a small one-time "Sound on. Tap to mute" hint on first play. Make the deep-link fall-back state ("tap to play") an explicit, tested state.

### 7. MEDIUM - Discoverability: one series, but the Home is built like a catalog
Evidence [READ]: Home = hero + CTA + episode list + footer; native adds a Library tab, a Profile tab, an "About this series" button and Search/Shelves components that auto-hide with one series (STATUS: WP4). Library with one series is largely "Continue" and a My List card for the same show.
Impact: three tabs and an About page for one show is navigation weight with no payoff; the useful things (resume, next ep) are fine, but a first-timer sees empty-feeling tabs.
Fix: for launch ship a single-screen experience (web already is one): hero, episodes, footer; drop the tab bar or keep only Home/Settings until the second series. Revisit chips/search at 3+ series.

### 8. MEDIUM - Rows of "Soon" episodes and "(sample video)" in the episode list add noise
Evidence [READ]: app.js renderHome shows thumbnails plus "Soon" tag on eps 4-6 with `aria-disabled` (not `disabled`), so they remain focusable and announce a toast on activation. Episode label pattern "Episode 1 / Too Late (sample video)".
Fix: remove "(sample video)" once real content exists; give Soon rows a release date or "Remind me"; keep them non-interactive for pointer users or give them a meaningful action.

### 9. MEDIUM - AI disclosure is present but scattered and partly unverified
Evidence: badge "AI-generated" in the player top bar [RAN] and "AI-generated fictional series" chip above the title [RAN]; footer ai_footer on web says "Who or what wrote the script and music is not yet confirmed" ([READ] app copy.json) while native ai_footer says "All characters, voices and images are AI-generated" (different claims; the web line is an honest unknown, the native line asserts more). age_note differs too: web "No age rating has been reviewed yet", native "For ages 16 and up".
Impact: placement is good (always visible in the player, on Home and end screen). Inconsistent wording is a trust and legal risk; the owner has not confirmed script/music provenance.
Fix: one canonical disclosure string used by both clients; resolve provenance (owner) before publishing; do not show a 16+ claim that no one has reviewed.

### 10. MEDIUM - Accessibility gaps that a first-time viewer with a disability hits
Evidence: no audio description or transcript (owner-known, WCAG 1.2.3/1.2.5) - STATUS HIGH. Captions are a custom overlay hidden from assistive tech (`aria-hidden="true"` on #captions, app/index.html) so a screen-reader user hears audio only; there is no transcript alternative. The seek slider is custom (role slider, keyboard-handled, good). Controls auto-hide after 3 s but stay focusable (good). Touch targets and contrast were not measured by me. Native VoiceOver, Dynamic Type, Reduce Motion all unverified per STATUS.
Fix: publish a text transcript/synopsis per episode (cheap, covers blind and deaf-blind users partially and helps SEO); schedule the manual VoiceOver pass before store submission; do not claim AA.

### 11. MEDIUM - Error, offline and loading states exist in copy but were not run
Evidence [READ]: video stall after 10 s shows "This episode could not be played" with Retry/Back; offline variant exists on web ("You appear to be offline"), native copy has no offline variant ("Something went wrong loading this episode"). Catalog failure shows a retry screen; native CatalogError has no Retry button (Simple.tsx: only title/body/caption). Spinner appears after 400 ms. Service worker caches shell only, not video, so offline viewing of any episode fails.
Fix: add a Retry to native CatalogError; port the offline wording to native; set the expectation in copy ("Episodes need a connection"). Test throttled network, because free means more bandwidth load on unverified hosting.

### 12. LOW-MEDIUM - Copy tone is functional, a little cold for a thriller
Evidence [READ]: "That's the end, for now. You have watched every episode we have." (good plain tone) vs "Keep watching / The free episodes are over" paywall strings (unused now) and a footer full of disclaimers ("Suggested for ages 16 and up. No age rating has been reviewed yet."). Home reset says "Reset progress" in the footer of a viewing page.
Fix: keep plain language, but move legal/age to a single line; add one atmospheric line to the end card; do not show "Reset progress" as a footer peer of Terms and Privacy (move to Settings on both clients).

### 13. LOW-MEDIUM - Web vs native parity gaps
Evidence [READ]: native has tabs, Profile/auth, Library, series page, swipe-up for next, up-next countdown with auto-advance setting, autohide setting. Web has none of these (single page; next only by button; no countdown). Copy files differ (ai_footer, age_note, error wording, reset confirm mentions "sign-in details" on native only). Native: Back from player returns Home, not series page (STATUS).
Fix: pick one source copy file and diff in CI (the design already plans shared fixtures); decide which behaviours are launch scope per platform (see owner decisions).

### 14. LOW - Paywall introduction later (plan, not a defect)
Evidence [READ]: paywall copy exists ("Keep watching", weekly pass, coins) with no price shown, and locked mp4s are public static URLs, so nothing can be enforced (STATUS, FREE_LAUNCH_DESIGN risk 9). `freeEpisodes: 2` in the catalog now has no meaning under "off".
Fix to preserve trust: announce on Home one release ahead; only gate episodes released after the switch (never re-lock what has been free); show price and what the pass includes before the first lock; keep a free ep per new batch; do not market a paid tier before a backend exists.

### 15. LOW - Small observed layout/polish notes
Evidence [RAN]: on a desktop-width window the app is a narrow centered column with large dark margins (acceptable for a phone-first product, but there is no desktop framing or QR/"open on phone" prompt). The two "AI" labels overlap the burned-in tag area on the same frame. Known open issue: 20 px play-mark/caption overlap at 320x256 (STATUS).
Fix: fine for launch; remove the duplicate label (see finding 1).

## Top 5 for production
1. Replace placeholder video with at least one real episode and remove "PLACEHOLDER/TEST ONLY" and "(sample video)" from user-facing paths (1).
2. Build a real end card and fix the dead end: hide Next on the last playable episode, add a follow/remind action (2, 4).
3. Decide and state the free promise; replace the placeholder Terms/Privacy before any public link (3, 12).
4. Remove the mock sign-in from native (or hide Profile auth) and unify the disclosure/age/error copy across clients (5, 9, 13).
5. Accessibility minimum: per-episode transcript, VoiceOver and error/offline manual pass, native Retry on catalog failure (10, 11).

## Needs owner decision
- Is the promise "free forever", "free for now" or "free episodes stay free"? Grandfathering rule for launch-period viewers.
- Web first (PWA, $0) or native first? This decides whether findings 5, 7, 13 are in scope.
- Captions default ON (D-1): confirm.
- Audio description/transcript plan and who writes it.
- Release cadence and dates for eps 4-6 (needed for "remind me").
- Who wrote the script and music, and the age rating, so the AI-disclosure and 16+ lines can be made factual.
- Which off-platform account (TikTok/Reels/Shorts) is the follow target on the end card.
