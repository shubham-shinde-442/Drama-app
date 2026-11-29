# Production readiness plan (lead, 2026-11-29)
Inputs: ADR-008/009, critics/CRITIC_PRODUCTION_READINESS.md, critics/UX_CRITIQUE_FREE_LAUNCH.md, reviews/SECURITY_STAGE2_DESIGN.md, reviews/REVIEW_FREE_LAUNCH.md. All store/legal/price facts are UNVERIFIED unless a file says otherwise. Nothing here spends money; each "OWNER" line needs the owner.

## Definition: "production-ready" for the FIRST public release (free, no accounts)
Gate A (first stranger) must all be true. Status today in brackets.
1. Content: 8+ real episodes, rated by 5 outsiders at 3.5+ (critic's bar). [3 placeholders, TEST ONLY slate. OWNER]
2. Licences: FLUX, Wan, Kokoro read in full and recorded; AI-label rules of Apple, Google, TikTok, Instagram, YouTube read. [unread. Agents can research; OWNER confirms]
3. Legal: real Terms + Privacy (reviewed by a qualified human), contact address, takedown path, age rating answered in the store questionnaires. [placeholders. OWNER]
4. Product: end-of-series dead end fixed, free promise line, Retry on error, copy parity. [DONE 2026-11-29, tests only]
5. No mock auth in native; no demo/test strings in store builds. [TODO, agent]
6. Quality: native flows driven on a simulator and a real device; VoiceOver, Dynamic Type, Reduce Motion pass (docs/app/qa/MANUAL_CHECKLIST_FREE_LAUNCH.md). [not run. OWNER + tap tool]
7. Hosting: video host chosen, terms read, bandwidth cap or alert set. [none chosen. OWNER approval]
8. Release mechanics: Apple Developer account (approved), App Store Connect record, privacy labels, TestFlight build; Google Play account ($25 not approved), Android emulator or device. [OWNER]
9. Housekeeping: back up assets/ and out/, GPU cleanup, revoke Hugging Face token. [OWNER]
Gate B (charging) is separate: demand evidence, seller entity/country, enforcing backend, payment route in test mode, reviewed legal text, grandfathering rule, one offer instead of coins + pass (critic). Do not market a paid tier before it (public mp4 URLs).

## Work packages (agents, $0, in order)
| WP | Role | Work | Depends on |
|---|---|---|---|
| P1 | Native engineer | Remove/hide mock Sign in / Create account and Profile auth rows when accounts are off; keep code behind an `accounts` flag for Phase B; tests | none |
| P2 | Release engineer | Production build config: app.json (bundle id, version, icons, permissions), strip demo strings/TEST ONLY from release builds, `eas`-free local build steps via Xcode; document in docs/app/RELEASE.md. No paid EAS plan | OWNER: bundle id/name |
| P3 | QA lead | Turn the manual checklist into a scripted run once a tap tool is approved; add Maestro/XCUITest flows (free); regression matrix off/demo x web/iOS/Android | tap tool approval |
| P4 | Android engineer | Android emulator setup, glass fallbacks (no real blur), run all flows | OWNER: Android Studio download approval |
| P5 | Security engineer | Phase A hardening from SECURITY_STAGE2_DESIGN.md: headers, deploy-bundle check (no unreleased files), secret scan, dependency audit in CI | none |
| P6 | Research analyst | Read official AI-label, IAP, privacy-label, Data safety pages and the three model licences; update RESEARCH_STORE_FEES.md; list what only a lawyer can settle | web access |
| P7 | Content/legal drafter | Draft Terms, Privacy, store listing text (plain language); owner/lawyer reviews | OWNER entity/country |
| P8 | Backend (Phase B) | Accounts, progress sync, deletion, per-design schema | OWNER: free-tier vendor approval |

## OWNER decisions and actions (nothing proceeds without them)
Enrol in Apple Developer Program yourself (identity + payment; approved). Decide Google Play $25. Approve Android Studio download and a free tap tool. Pick the video host and read its terms. Seller country/entity. Episodes 4+ and a numeric quality bar. Free promise scope ("for now" is used today) and grandfathering. Backup, GPU cleanup, token revocation.

## Kill / pivot (critic's thresholds, opinion; owner to confirm)
After 8+ episodes and 8+ weeks of clips: continue if 150+ ep1 viewers via clip links, 30%+ finish ep1, 25%+ of finishers start ep3, 10%+ reach ep6. Pivot once if viewers start but do not finish. No payment code until the ep3 threshold is met.

## Update 2026-11-29 (after P1, P5, P6)
- P1 done: accounts flag `accountsEnabled()` (off); mock sign-in hidden in native. P5 done: scripts/security/run-all.sh passes; `--release` bundle gate is RED until real episodes replace placeholders and `tests/` is excluded from the deploy. P6 done: docs/app/RESEARCH_POLICY_VERIFIED.md.
- Verified by P6 (official pages): Apple $99/yr and Expo Go/dev builds on a physical iPhone need it; Google $25 one-time, 12 testers for 14 days on personal accounts, target API 36 from 2026-08-31; Google 2026 fee changes cover US/EEA/UK/AU/JP only; Apple 4.2 (minimum functionality) is the real rejection risk, 5.1.1(v) allows no accounts; Google needs an in-app report mechanism for AI content and a Data safety form; FLUX.1-schnell, Wan 2.2, Kokoro read as Apache-2.0 (gated FLUX click-through and Kokoro training data still open).
- Still UNVERIFIED: TikTok and Meta AI-label pages (owner must read), Cloudflare R2 video terms, Apple standard commission, Video Partner Program, Stripe/Razorpay figures, whether Google's 12-tester rule applies to this account.
- Real episode size is about 6 MB (not 15): about 48 MB per viewer for 8 episodes. Monthly hosting at 1,000 / 10,000 viewers (estimates): R2 $0 / $0 (video terms unverified), Backblaze B2 $0.48 / $4.80, Bunny about $1 / $4.80, Firebase $5.60 / $70.

## Update 2026-11-29 (after P2a, P7, P9)
- Done: web release build `scripts/build-web.mjs` (+ `docs/app/RELEASE.md`, native release audit: 8 FAIL / 5 UNVERIFIED, mostly owner identifiers), legal and store drafts (`LEGAL_AND_STORE_DRAFTS.md`, needs human/lawyer review), in-app "Report this episode" (mailto, both clients, placeholder address `report@example.invalid`, gate `scripts/security/check-placeholders.mjs`, wired into run-all.sh).
- Verified by the lead: web 177 pass; native tsc clean, jest 364 pass (30 suites); `run-all.sh` ALL OK; `run-all.sh --release` is RED as intended (placeholder episodes, placeholder report address; `.DS_Store`/`tests/` are removed by build-web.mjs).
- Not verified: anything on a simulator, device or real browser; mailto handoff; VoiceOver/TalkBack.
- Needs OWNER: bundle id/app name, report/contact/takedown address, real episodes, entity/country, host, Apple enrolment, Google $25 decision, Android Studio + tap tool approval, commit approval.
