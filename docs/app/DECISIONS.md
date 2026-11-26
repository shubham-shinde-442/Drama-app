# Decisions log (lead)

## 2026-11-14 Spec gate
- SPEC.md, ARCHITECTURE.md and adr/001-007 drafted by the product/architecture agent. All ADRs are "Proposed" until the owner approves.
- COSTS.md drafted by a research agent from official pages; figures were summarised by a small model, so they are UNVERIFIED until spot-checked.
- No hosting, payment provider, dependency or git commit has been chosen or made.
- Build beyond bug fixes is blocked until the owner approves the spec.

## Open owner questions (from SPEC.md)
Q1 demo pass expiry; Q2 coin behaviour; Q3 free episode count; Q4 video encode target; Q5 captions; Q6 letterbox vs crop; Q7 title "ROOM 12" name check; Q8 who writes Terms/Privacy; Q9 target countries/age rating; Q10 single series vs list.

## 2026-11-14 Spec APPROVED (relayed by the parent session from the owner, who is away ~30 min)
Answers: Q1 pass expires after 7 days (device clock). Q2 coins unlock only the requested episode. Q3 freeEpisodes=2 as config (5 later). Q4 720x1280 H.264+AAC faststart. Q7 "ROOM 12" working title only. Q8 Terms/Privacy placeholders. Q9 English, global, 16+ (unverified, not researched). Q10 one series.
- Q5 CHANGED: captions are a viewer preference (CC button, remembered in localStorage), WebVTT per episode, NOT burned in. App must work with or without .vtt (current placeholders still have burned-in captions). New video files arrive in out/app_media/ (read-only for us); copy into app/media/ when present.
- D-1 (assumption, pending owner confirm, reversible): captions default ON.
- Q6 CHANGED: object-fit cover on phone-shaped 9:16 viewports, contain on wide screens.
- Stop conditions kept: paid service/hosting/payment choice, git commit/push/deploy, Stage 2, rejected browser action.

## 2026-11-14 Design burst
- D-2 (supersedes SPEC AC-49 where they conflict): the owner chose cover on phone-shaped viewports (Q6). Rule: object-fit cover when viewport aspect (w/h) <= 0.75 (portrait phones, incl. tall 430x932), contain otherwise. Captions are an app overlay so cover cropping does not hide them. Reversible via one CSS media query.
- D-3: UX.md proposes single-key shortcuts (K, M, C, N): accepted only if documented in the footer and not triggered while typing or on buttons; low priority, build last.
- D-4: "Reset demo" control needs a confirm dialog (UX.md); accepted, low priority.
- D-5: video-fit rule in DECISIONS D-2 wins over VISUAL.md/UX.md bands; see DESIGN.md precedence list.

## 2026-11-14 Media delivered
- Copied out/app_media/ep1-3.mp4 + .vtt into app/media/ (replaced old videos; posters kept; *_full masters ignored). Verified: ep1 is H.264 720x1280 + AAC; VTT starts with WEBVTT. Videos have NO burned-in captions but keep a small burned-in "AI-GENERATED - TEST ONLY" label (keep the app's own label too).
- Pass 2 (UI) must add `"captions": "media/epN.vtt"` to catalog entries and remove the "burned-in captions" CC-disabled special case for these episodes. VTT cue starts lead the voice by ~0.3 s (accepted).

## 2026-11-14 Accessibility design review triage (design/A11Y_REVIEW.md, A-1..A-20; docs only, no AT testing)
- A-1 (high, 2.1.4) ACCEPT: D-3 reversed. No K/M/C/N shortcuts in Stage 1. Keep only Escape, arrow keys on the focused slider, and Space/Enter on focused controls (no global Space handler that double-fires).
- A-2 (high, 1.2.3/1.2.5 audio description) PENDING OWNER: episodes are AI video with voice-over and captions but no audio description or transcript. Default: ship captions only, add a transcript-link slot in the player, and record as a known AA gap in SPEC/QA. Owner decides later whether to produce descriptions.
- A-3 (high, 2.5.3) ACCEPT: visible label must be contained in accessible name ("Maybe later"; CC button visible text "CC"). Copy fix in pass 2.
- A-4 (high, 4.1.2) ACCEPT: CC button has a static name "Captions" + aria-pressed, no toast.
- A-5..A-20 (medium/low): ACCEPT as pass-2 requirements unless a QA cycle shows conflict; the implementer reads A11Y_REVIEW.md.
- 2026-11-14 owner: 'we want to build production app' -> chose plan only, free tiers only, legal seller undecided. See PRODUCTION_PLAN.md. Stage 2 NOT started.
- 2026-11-14 owner: legal seller is a COMPANY; country/details to be provided later. Payment/tax/Terms work stays blocked until then.

## 2026-11-14 Owner question: "why plain HTML/CSS/JS for a production app?"
- Answer: ADR-001 chose dependency-free ES modules for STAGE 1 only (approved spec: zero cost, no dependencies, local state). It was a prototype-scope choice, not a production-stack recommendation.
- PENDING owner decision (D-6): production front-end stack. Recommended: TypeScript + Vite + one mainstream framework (Vue 3 or React or Svelte, all MIT, free) at the start of Stage 2, keeping the framework-agnostic, tested app/core/ logic. Needs a LICENSES.md entry and the owner's approval before any dependency is added. Nothing changed in the code.

## 2026-11-14 Owner: "I want native app"
- Owner wants a NATIVE app for production. This supersedes the web-framework recommendation in D-6 (web stays as the Stage 1 prototype and a possible PWA/marketing site). Nothing built; Stage 2 not started.
- Implications to resolve before any work (no cost or account is created by agents): Apple Developer Program and Google Play developer fees, store review rules, in-app purchase requirements and platform commission on digital content (coins/passes), AI-content disclosure in stores. Figures UNVERIFIED until researched from official pages.
- Pending: platforms (iOS/Android/both), toolchain (cross-platform vs fully native), budget for store accounts (conflicts with the zero-cost rule, needs explicit approval).
- Owner answers: platforms = BOTH iOS and Android; budget = ZERO COST (no store accounts, no store release).
- Consequence: native work is limited to local builds on simulator/emulator; no App Store/Play release, no store IAP, no real payments. A public release will need paid store accounts, so it stays blocked until the owner changes this.
- D-7 (pending, recommended default): one cross-platform codebase, TypeScript + React Native with Expo (MIT, free; local builds only, no paid EAS plan), reusing app/core/ logic and tests. Alternative: Flutter. Needs owner approval and LICENSES.md entries before any install. Prerequisites to verify: Xcode (iOS Simulator), Android Studio emulator (large free download, not installed by agents without approval).
- Flag: store rules for digital content (coins/passes) generally require the store's own purchase system; paying outside the app may be restricted. UNVERIFIED, to be researched from official pages before Stage 3.
- 2026-11-14 owner APPROVED D-7 (Expo, TypeScript). Plan in NATIVE_PLAN.md. Install/scaffold waits for the step-1 go-ahead (folder outside my allowed dirs, packages, simulator/Android downloads).
- 2026-11-14 owner: 'Yes, scaffold iOS first' => approved creating native/, installing Expo/React Native packages (free, MIT, listed in LICENSES.md), and the iOS Simulator runtime download if missing. Android deferred. No store accounts, no payments.

## 2026-11-14 Review gate result
- Standards: 3 high (S-1,S-2,S-3) FIXED and re-verified in browser; mediums S-4..S-9 fixed; see FIX_NOTES.md for deferred lows. Security: 0 high; X-3 fixed. X-1 (dev server NUL crash) fixed by lead and tested. X-2/X-10 (.DS_Store, Host header, symlinks) deferred: dev-only / outside allowed folders.
- Stage 2 security findings X-17..X-26 are design input for ARCHITECTURE.md's API contract: PENDING, to be applied before any Stage 2 build (not started).
- S-10 (resume guard 2 s vs 3 s) PENDING, default: follow SPEC AC-16 text; QA to confirm.
- Review gate: no open high findings. Tests 123/123.
- 2026-11-14 Q-C-1: pipeline moved the burned-in label inside the central 80%; ep1-3.mp4 re-copied into app/media/ (codec/size probed). Browser re-check at a tall viewport pending.

## 2026-11-14 QA gate triage (qa/functional.md, accessibility.md, content_legal.md)
Totals: functional PASS 58 / FAIL 3 / NOT RUN 7; a11y 2 high, 2 med, 9 low; content/legal 2 high, 7 med, 8 low.
- ACCEPT, fix now: AC-16 end guard = 3 s per SPEC (closes S-10); AC-27/42 focus after paywall opened by deep link; Q-A-1 player reflow at 320x256/400% zoom; Q-A-3 landscape title + play mark over captions; Q-A-4 label contrast (scrim); Q-C-2 Privacy over-claim ("sends no data anywhere"); Q-C-3 mention the service-worker cache and make Reset demo clear the app's r12-shell caches; Q-C-4 complete owner to-do lists; Q-C-5 remove the untested contract/offer assertion; Q-C-6 reword 16+ as "intended for 16+ (rating not yet reviewed)"; Q-C-7 AI disclosure wording covers images/voices and says script/music status is unverified; copy bug "Demo Demo only"; video keeps playing behind the paywall on route change; manifest orientation lock removed; aria-valuenow/valuetext consistent; reset dialog -> alertdialog + describedby.
- Q-C-1 (label crop): resolved at video level by the pipeline (re-copied); re-check in app pending.
- PENDING OWNER: Q-A-2 / A-2 audio description + transcript (WCAG 1.2.3/1.2.5). Default: known AA gap, no claim of full AA conformance anywhere.
- PENDING OWNER: Q-C-8/Q-C-9 video provenance, music/lookalike check by a human, and full read of model licence pages before any public hosting.
- DEFERRED: remaining low a11y items, Lighthouse/perf measurement (no tool in the pane), service-worker offline test (pane cannot register SW).

## 2026-11-14 Critic gate triage (critics/product.md, adversarial.md; UX critic did not finish: hit the usage limit, critics/ux.md is missing -> NOT RUN)
Caveats: critics were same-model-family single passes; product critic read only the home page of the running app; market/store/policy claims are mostly UNVERIFIED (one search only).
- C-PR-1/2 + C-ADV-4 (placeholder content, no real arc) ACCEPT: before any gating/Stage 2, owner/pipeline produce a real 8-12 episode arc; keep the web build as a private prototype. -> PENDING OWNER.
- C-PR-3/4 (free-episode count, paywall at a cliffhanger, context "episode 3 of 12") ACCEPT as backlog for web prototype; test 3 vs 5 free episodes only with real content.
- C-PR-5/6 (no path from a clip to an episode; native adds install friction) ACCEPT: recommend web-first landing page that plays ep 1 in one tap (needs hosting decision). CONFLICTS with owner's native choice (D-7) -> PENDING OWNER: confirm native stays first or becomes second.
- C-PR-7/8, C-ADV-1/2 (store IAP rules vs coins/pass; no unit economics; zero cost vs bandwidth) ACCEPT: research official Apple/Google/payment terms BEFORE more native or Stage 2/3 work; no further Stage 2/3 design. -> research task pending, no paid signup.
- C-PR-8 collapse coins + weekly pass to one offer: ACCEPT as recommendation; PENDING OWNER.
- C-PR-10 privacy-respecting aggregate analytics: backlog (Stage 2+).
- C-PR-13 AI uncanny valley / platform AI-label policy: backlog for the video session; policy research pending.
- C-ADV-3 seller country undecided while ledger/webhooks are designed: ACCEPT: freeze Stage 2/3 API design until seller country and payment route are known (already blocked).
- C-ADV-5 locked mp4s are public static URLs: ACCEPT, already X-14/X-21; gate must be server-side/signed URLs in Stage 2.
- C-ADV process points: first commit and backup of generated assets, revoke the Hugging Face token (CLAUDE.md lists it as pending): recommend to owner; NOT done by lead (commit needs owner approval). SPEC.md is stale against the code (B-24 etc.): ACCEPT, refresh SPEC bug table.
- Kill list ("pause native", "stop adding agents"): PARTIAL: no more new agents/gates after this; native is NOT paused by lead (owner approved it) but needs the owner's explicit confirmation given C-PR-5/C-ADV-2.
- 2026-11-14 owner: 'Approve, keep native' => simulator access approved; native stays first despite critics' web-first advice (C-PR-5/C-ADV-2 acknowledged, pending research of store rules). Still no accounts, no store release, no payments.

## 2026-11-14 UX critic triage (critics/ux.md, 8 findings; not tested: 430x932, real touch, offline/video-error)
- C-UX-1 (no end-of-episode beat) ACCEPT as backlog, not built now: 3 s "Next: <title>" end card with cancel; only it leads into the paywall.
- C-UX-2/3 (paywall: no price/cost, vague wording, no hook) PARTIAL: price is deliberately absent (demo, no provider/pricing decided: owner decision); ACCEPT backlog: show next-episode title and a blurred frame behind the paywall.
- C-UX-4 (swipe-up next, tap to pause, auto-hide): auto-hide already exists per the engineer's e2e (critic saw controls stay; conflict UNRESOLVED, re-check); swipe-up ACCEPT as backlog (touch unverified, native app is the gesture target).
- C-UX-5/6 (toast overlap, black frame before play on deep link): ACCEPT, small fixes for the next web round; native app should avoid both.
- Rule: no further web gates or agents now (critics' kill list); web fixes batched until the owner decides web vs native priority.
- 2026-11-14 native: iOS Simulator run succeeded (iPhone 17, Expo Go): Home and Player with captions render. Native assets/media had the OLD videos (label cropped); re-copied rebuilt mp4s from app/media.

## 2026-11-14 Owner: logo, home, login, signup, all components, iOS glassmorphism, multiple senior agents
- Scope: native/ only. Brand (logo, app icon, splash), glassmorphism design system + component library, redesigned Home, Login / Signup / Forgot password, Profile/Settings, glass player chrome, tab bar.
- D-8 (default, reversible): login/signup are UI-ONLY with a local mock (no backend, no network, no real accounts, no passwords stored or sent; a visible "demo" label). Real auth is Stage 2 and needs hosting + seller decisions (still pending). Alternative: remove auth screens until Stage 2.
- D-9: new free MIT packages from the approved Expo ecosystem: expo-blur, expo-linear-gradient, expo-haptics, react-native-svg; licences recorded in LICENSES.md.
- D-10: logo is hand-authored (SVG + Pillow), no paid generator, no real brand marks; "ROOM 12" is still a working title (name collision unchecked).
- Process: 2 agents per wave; one owner per folder.

## 2026-11-15 Glass UI wave results
- Brand (logo/icon/splash), glass library (142 tests), Home + tabs + Library/Profile/Settings, Login/Signup/Forgot/Welcome (UI-only mock, D-8), glass Player/Paywall/End built by agents; integrated by lead: tsc clean, jest 213/213.
- Simulator found a crash (GlassSurface flexGrow in auto-height parents) -> fixed by lead; see native/E2E_IOS.md run 4.
- PENDING: Privacy copy update for r12:auth:v1; Settings icon; verify paywall/login/library on simulator; review/QA/critic gates for the NEW code have NOT been run (only agents' own checks + my partial simulator run).
- 2026-11-15 owner asked to study modern micro-drama apps (screens, flows, visuals): docs/app/native/design/MARKET_UI_RESEARCH.md (web research only, UI details UNVERIFIED; apps not installed). Recommended next UI: player right-rail + episode sheet, Library My List/History, Home shelves/genre chips, series detail, search. Money screens: cost shown first, no silent spend.
- 2026-11-15 owner: 'Yes, write plan' -> docs/app/VIDEO_QUALITY_PLAN.md (plan only; Tracks A free, B style change, C paid/human = owner decisions; nothing researched on prices; nothing started).
- 2026-11-15 owner: video budget ZERO, free only => Track C parked; run Tracks A and B (VIDEO_QUALITY_PLAN.md). Hired voice actors / paid models stay off the table.
- 2026-11-15 simulator run 5 recorded in native/E2E_IOS.md (paywall, Up-next card, right rail seen; Episodes sheet and rail actions NOT run).
- 2026-11-15 owner: 'Fix the 4 UI findings' -> fixed in code (see E2E_IOS.md run 6); roadmap written in docs/app/ROADMAP.md.

## 2026-11-15 Native review gate triage (reviews/standards.md NS-*, reviews/security.md NX-*, qa/a11y_content.md NQ-*)
Totals: standards 1 high/11 med/18 low; security 0 high/3 med/6 low/6 info; a11y+content 3 high/14 med/15 low. Verdict: fine as internal demo, NOT release-ready.
- ACCEPT, fix now (Player/Root engineer): NS-1 seek-bar thumb drag (high); NS-2 loaded/readyToPlay race; NS-3 Up-next timer must cancel on sheet/paywall; NS-4/5 blur budget + re-render memoization; NS-6 global haptics switch; NS-8 await storage writes so the save-failed notice can show; NS-9 extract + test the navigation reducer and save/resume logic; NS-10 coming-soon -> Home with toast (AC-23); NS-12 video stall/timeout handling; NQ-2/NS-11 pass onOpenLegal to AuthFlow; NQ-5 player chrome must not be unreachable for Switch Control/Voice Control/Full Keyboard Access (Settings toggle 'Hide controls automatically' + never hide when switch control on); NQ-6 setting to turn off Up-next auto-advance; NQ-7/8 AI chip must not fade and must not overlap the burned-in label; NQ-9/10 Dynamic Type for Home hero and rail labels; NQ-15 AI disclosure on Library and auth; NQ-16/17 sheet focus and Terms Back; dead code removal (router.ts, unused copy keys, ui.tsx Button/Link, GlassToast).
- DONE by auth task: NX-1/NQ-1 Privacy text, NX-2/NQ-4 Reset demo signs out, passwords removed.
- PENDING auth follow-up: NQ-11/12 contrast of muted/error text and input borders on the auth poster; home_reset_confirm copy mentions sign-in data; NX-3/NQ-14 16+ claim stays UNVERIFIED (owner/legal).
- PENDING OWNER: NQ-3 audio description/transcript (known AA gap, no AA claim); age rating basis; native/LICENSE replacement and bundle id (LICENSES.md note added by lead, NX-8/9).
- DEFERRED: lows not listed above; Android; privacy manifest check; npm audit moderates are build tooling only (do NOT run npm audit fix --force: it downgrades expo).
- 2026-11-15 review-fix round + Continue sign-in verified partly on simulator (E2E_IOS.md run 7). Tagline 'Short dramas. One room. Twelve doors.' needs owner approval.
- 2026-11-15 owner: tagline for the sign-in/Continue screen APPROVED: 'Short dramas. One room. Twelve doors.' (series logline on Home stays 'Eight years ago she made one call. Tonight she hears who answered.').
- 2026-11-15 leftovers + auth polish done and partly verified (E2E_IOS.md run 8). Next: simulator pass on code screen, Apple mock, Delete/Sign out, Settings toggles, seek drag; video session started free tracks A/B.
- 2026-11-15 pipeline delivered new ep1/ep2 audio mixes; copied to app/media + native/assets/media. Measured: ep1 -14.6 LUFS TP -0.8; ep2 -14.9 LUFS TP +1.5 dBFS (clipping risk; asked pipeline for a limiter). Not listened to by Claude.
- 2026-11-15 pipeline fixed clipping (limiter); re-copied ep1-3 to app/media + native/assets/media; measured by lead (see below).
