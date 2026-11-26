# STATUS (lead, 2026-11-14)

## One-line summary
Stage 1 web prototype passed its review, QA and critic gates (no open high review findings, QA fixes applied). The owner then chose a NATIVE iOS+Android app (Expo, zero cost); the iOS app runs on the simulator and its main flow works. Nothing is committed, hosted, paid for or signed up for. The project is NOT production-ready: see "Blockers".

## What exists
| Area | Where | State |
|---|---|---|
| Spec, architecture, 7 ADRs, Stage 2 API contract | SPEC.md, ARCHITECTURE.md, adr/ | Approved (web scope); API contract is design only, security findings X-17..X-26 not yet folded in |
| Design set + accessibility design review | DESIGN.md, design/ | Done |
| Web prototype (plain ES modules) | app/ | Built, reviewed, QA'd, fixed; 123/123 node tests |
| Native iOS app (Expo SDK 58, TypeScript) | native/ | Scaffolded; 119/119 jest tests; main flow verified on iPhone 17 simulator |
| Costs, production plan, native plan | COSTS.md, PRODUCTION_PLAN.md, NATIVE_PLAN.md | Written; figures UNVERIFIED |
| Reviews, QA, critics | reviews/, qa/, critics/ | All gates run; triage in DECISIONS.md |
| Dev server with Range support | tools/serve.mjs, .claude/launch.json | Done (python http.server cannot seek video) |

## Verified, and how
- Web: `node --test app/tests/*.test.mjs` = 123 pass (re-run by me); browser checks of player, next-episode and paywall flows on phone sizes by the engineer and QA (QA: 58 of 68 ACs pass, 3 fail fixed after, 7 not run); QA fixes re-verified in the browser (320x256 reflow, landscape, label on all 3 episodes at 390x844, deep-link focus).
- Native: `npx jest` = 119 pass, `tsc --noEmit` clean (re-run by me). On the iOS simulator I saw: Home, autoplay, rebuilt-video label fully visible, CC on/off, Next ep1->ep2, locked ep3 -> paywall (demo notice, weekly pass 7 days, coins = this episode only) -> Coins -> lands in ep3, toast above controls, end-of-series screen, state kept after relaunch ("Continue episode 3", ep3 Unlocked). Details: native/E2E_IOS.md.
- Security review: 0 high; X-3, X-4, X-5, X-6, X-8, X-9 fixed; dev-server NUL crash fixed and tested.

## NOT verified / not run
- Web: service worker and offline (browser pane cannot register one), Lighthouse/perf, throttled network, reduced-motion emulation, 400% zoom in a real browser, 430x932 and real-touch gestures, Safari/Firefox, any real device, screen readers, voice control. Hidden-controls tap and S-5/S-6 were checked indirectly.
- Native: touch seeking, mute persistence, weekly-pass path, Maybe later, Terms/Privacy screens, resume after relaunch beyond what was seen, VoiceOver, landscape, other sizes, Android (not set up), a physical device. One unexplained Pause->Play flip at 0:23 (possible screenshot-tool lag) needs a repeat run.
- All cost, hosting-terms, store-fee and payment figures (COSTS.md was summarised by a smaller model from official pages): spot-check before relying on them.
- All legal points (marked "not legal advice"): age rating 16+, privacy, AI-disclosure rules by country, consumer-law wording, store rules for digital goods.
- Videos: nobody has watched/listened for music, lookalike faces, brand marks; model licence pages not fully read.

## Open findings by severity
- HIGH (accessibility): no audio description or transcript (WCAG 1.2.3/1.2.5), pending owner. No claim of full AA conformance anywhere.
- HIGH (product/plan, from critics, unverified market claims): only 3 placeholder episodes + 3 "Coming soon"; no real content arc; zero-cost rule vs video bandwidth and paywall hosting terms; store in-app-purchase rules likely conflict with the coins/pass design; seller country undecided. These are business decisions, not code bugs.
- MEDIUM: Stage 2 security gaps X-17..X-26 (device identity, returnUrl redirect, webhook replay, atomic unlocks, signed video URLs, cookies/CSRF/CORS, rate limits); locked mp4s are public static URLs (demo only); paywall has no price/hook and episodes have no end card (UX critic backlog); videos lack provenance metadata; 20 px play-mark/caption overlap at 320x256 while paused (web).
- LOW: deferred review items in FIX_NOTES.md; missing PNG icons for PWA installability; toast/other small UX items; native has no auto-hide controls or swipe gestures.
- Process: no git commit exists; 62 MB assets and 208 MB out/ are gitignored/unbacked; critics and reviewers were the same model family.

## Blockers for "production"
1. Real content: a finished episode arc (video session).
2. Owner decisions: legal seller country/entity (company, country TBD), payment route, hosting, budget ceiling (currently zero), audio-description plan, web-first vs native-first (critics advise web-first landing page; owner chose native first).
3. Research from official sources before any build of Stage 2/3: Apple/Google developer fees and IAP rules, hosting terms for a paywalled video app, platform AI-label policies, model licences.
4. A first git commit and backup of generated assets (needs the owner's approval; I have not committed anything).
5. Revoke the Hugging Face token (CLAUDE.md lists it as pending owner action).

## What I need from the owner
- Company country and whether it is registered; web-first or native-first.
- Approval to make the first `git commit` (and what to exclude).
- Decide: audio description/transcript; free-episode count (config says 2, plan says 5); captions default ON (D-1, assumption).
- Whether to spend anything (store accounts, hosting, domain). Until then: simulator/local only.

## Decisions pending (see DECISIONS.md)
D-1 captions default ON; D-6/D-7 stack (owner chose Expo; web prototype stays as reference); A-2 audio description; Q-C-8/9 video provenance and licence read; C-PR-8 one offer instead of coins + pass; critics' kill list (pause native?).

## How to run
- Web: `preview_start name app` (node docs/app/tools/serve.mjs 8080 app) ; tests `node --test app/tests/*.test.mjs`.
- Native: `cd native && npx expo start --ios --localhost` (needs a booted simulator; Metro in CI mode does not hot-reload: restart Metro and terminate/reopen Expo Go after edits); tests `npx jest`.

## Rules followed
No paid service, account, store program or payment provider was used or created. No remote machine was contacted. Edits stayed in app/, docs/app/, native/ (owner-approved), .claude/launch.json and appended rows in LICENSES.md. Nothing in episodes/, scripts/, pipeline/, assets/, out/ or shots*.json was changed.
