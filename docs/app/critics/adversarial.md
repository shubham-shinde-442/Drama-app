# Adversarial plan critique (single-seat pass)
Date 2026-11-14. Mode: plan review, ONE rigorous seat (the multi-model panel of zizi-skills:adversarial-review needs several seats I cannot provide, so no cross-attack or fact-check round happened). I did not read DECISIONS.md, design/, adr/, reviews/, qa/, FIX_NOTES.md. Read: CLAUDE.md, TEAM_AND_PROCESS, PRODUCTION_PLAN, NATIVE_PLAN, COSTS, SPEC, ARCHITECTURE, app/ code, native/ (unfinished, read-only), root LICENSES.md. Ran `node --test app/tests/*.test.mjs`: 123 pass, 0 fail. Nothing external was fetched, so every legal/store/terms statement below is from my own knowledge and is UNVERIFIED unless a file line is cited.

## Findings

### C-ADV-1 (Critical) The project has no business model that survives its own constraints
Attacked: CLAUDE.md "Zero cash cost" + PRODUCTION_PLAN.md:5 ("free tiers only") + COSTS.md quick sizing ("100 GB/month = about 4,000 full views of a 25 MB video").
Why it fails: a paywalled video app is a commercial service. Every free tier that is technically adequate either forbids commerce (GitHub Pages, Vercel Hobby, per COSTS.md) or is unverified (Cloudflare, Netlify). Video egress is the only real cost, and the growth plan (organic TikTok clips, CLAUDE.md) is exactly the traffic pattern that blows through caps: one viral clip = thousands of 20 MB streams. PRODUCTION_PLAN.md:30 admits "a small monthly cost is probable by launch" while the rules forbid it. Revenue per viewer is never estimated, so nobody knows whether one paying user covers the bandwidth of the 10 to 50 free viewers that precede them (free episodes are the funnel: every free view costs egress, no revenue).
Do: before more building, write a 10-line unit-economics sheet (free-view-to-paid rate assumption, egress per free viewer, payment fee, store fee) and have the owner decide a monthly budget ceiling, even Rs 500. "Zero" is a prototype rule, not a launch rule; label it so.

### C-ADV-2 (Critical) Native app + coins/pass is blocked by store rules the plan has not researched, and the plan's own order hides it
Attacked: NATIVE_PLAN.md:7 and "Open risks" (research "before Stage 3"); PRODUCTION_PLAN.md:11 (Razorpay/Stripe/Paddle as the payment route); ARCHITECTURE.md:6.3 `POST /v1/checkout` hosted by an external provider.
Why it fails (UNVERIFIED, my knowledge): Apple and Google generally require their own in-app purchase for digital content/consumable coins consumed inside the app, with a 15 to 30% commission; linking out to an external card checkout from an iOS/Android app is allowed only in specific regions/programs and with conditions that change often. So the architecture "web checkout via Razorpay/Paddle, entitlement on server" works for the web PWA but is likely non-compliant for the store builds in India and most regions, and "coins" are the textbook case reviewers scrutinise. Also needs a paid developer account (Apple USD 99/yr, Google one-time fee; amounts unverified) which contradicts zero cost, and the native build today can only run on a simulator, so the owner's TikTok audience can never install it. The native work (NATIVE_PLAN) therefore produces something that cannot reach a user at zero cost.
Do: research store IAP rules NOW (1 hour, official pages), because it decides whether native is worth building at all. Until then, native has no path to users: see kill list.

### C-ADV-3 (Critical) Legal seller and country undecided, yet payments, tax, age rating, AI disclosure all depend on it
Attacked: PRODUCTION_PLAN.md:3, :16-23 (blocking decisions 1, 4, 6, 7); COSTS.md:101 (Stripe India invite-only, business only).
Why it fails: an individual in India (the owner "appears to be in India", COSTS.md) selling digital content to foreign viewers faces GST/export rules, payment-gateway KYC, possible FEMA/foreign-currency receipts rules, and platform seller-entity requirements (UNVERIFIED). Merchant-of-record services may not onboard individuals from India (COSTS.md says unverified). Every downstream design choice (coin ledger, refund flow, receipts, age gate) is shaped by this, yet SPEC/ARCHITECTURE already specify a full ledger, webhooks and idempotency. That is designing Stage 3 before the Stage 3 gate. If no payment provider accepts the owner, the product is a free app.
Do: make "who can legally take money, from whom" the first decision, ahead of any more code. Cheapest test: ask 2 providers' support whether an Indian individual can onboard for digital video subscriptions. A real accountant (a few hours) beats another agent round.

### C-ADV-4 (High) AI-generated content policy and model licences are treated as a checklist, not a launch risk
Attacked: CLAUDE.md "licence verification still open"; LICENSES.md:7-9; PRODUCTION_PLAN.md:32 ("not yet researched").
Why it fails: (a) LICENSES.md itself says HF gated terms for FLUX.1-schnell were "not readable" and Wan weight pages unread, and CLAUDE.md lists licence verification as still open; (b) character consistency is also open, i.e. the product's core asset (a watchable multi-episode series) is unproven, while the app around it is 123 tests deep; (c) TikTok/Reels/YouTube each require labelling of realistic AI content and may demote or reject unlabelled uploads (UNVERIFIED), and the growth plan is entirely on those platforms; (d) the only videos in the app are `placeholder: true` (catalog.json), so the owner has not yet shown that he can produce 3 watchable episodes; (e) copyright of pure AI output may not exist (LICENSES.md:32), so a pirate can re-upload paid episodes with no legal recourse, and a paywall with no server-side protection gives no technical recourse either (C-ADV-6).
Do: freeze app work and judge whether 3 real episodes are good enough that a stranger watches to episode 3. If not, the app is irrelevant.

### C-ADV-5 (High) The paywall is client-only theatre and the plan treats the web build as "the product"
Attacked: SPEC.md R-2 (acknowledged), app/core/entitlements.js, app/app.js:236 (`__r12` clock hook), ARCHITECTURE.md:9 (signed URLs only in Stage 2).
Why it fails: all episode files are public static URLs (`media/ep3.mp4` in catalog.json, served unauthenticated). Any viewer can fetch every "locked" mp4 by guessing/reading the catalog. This is not a Stage 1 defect (it is a labelled demo) but it is fatal for Stage 2 if hosting is "static + R2 public bucket", which is the plan's favoured combination (COSTS.md R2 section: r2.dev public URLs). Signed URLs for locked episodes need a Worker in the path, which then bills requests and may breach the CDN video clause (COSTS.md) and the 10 ms CPU limit for signing. The "server is source of truth" contract (ARCHITECTURE 6.4) is only true if media is also gated. Also: weekly pass via device clock is user-editable (fine for a demo, note it).
Do: add one line to the plan: "locked media must not be publicly addressable", and test the host option against it before choosing one.

### C-ADV-6 (High) Two codebases for one solo owner, with a hand-ported core
Attacked: NATIVE_PLAN.md "port app/core/ to TypeScript"; native/src/core/*.ts vs app/core/*.js (verified: all 9 modules exist in both, line counts within 1 to 3 lines of each other, e.g. entitlements 44 vs 43), native/assets/media duplicates app/media (16 MB each), native/src/data/catalog.json is a byte-for-byte copy of app/data/catalog.json.
Why it fails: any rule change (pass length, free count, entitlement logic, resume rule) must now be made, tested and reviewed twice, by a solo owner who cannot read either. Drift is silent: no test asserts the two cores agree. The native dependency set is large and ahead of anything I can verify (Expo ~58, React Native 0.88.1, React 19.3.0, TypeScript ~6.0.3 in native/package.json; I cannot confirm these exist or are stable: UNVERIFIED, and NATIVE_PLAN says Expo versions were never checked on docs.expo.dev). `native/node_modules` is 668 MB, there is no commit yet, and the Expo SDK has a rapid release/deprecation cadence, so the native project rots while it waits for payments approval.
Do: either (a) make the core a single shared package (plain JS + JSDoc types, consumed by both) with one test suite, or (b) stop native until web has real users. I recommend (b), see kill list.

### C-ADV-7 (High) Nothing is in version control; the whole artefact set is one disk failure from gone
Attacked: git status in the task header (no commits on `master`; every file untracked); TEAM_AND_PROCESS.md:68 "permission for any git commit" listed as an owner approval; .gitignore excludes assets/stills, assets/clips and out/ (the actual generated media: 62 MB assets + 208 MB out, none backed up).
Why it fails: the "Definition of done" requires a `CHANGELOG.md` and review gates, but there is no history, no diff for reviewers to review ("security reviewer on the diff", TEAM line 38), and no backup. Generated stills and clips took GPU time (and a second GPU session still has unreleased cost/tokens, CLAUDE.md). Also main branch is `main` but current branch is `master` with zero commits.
Do: make the first commit today (owner approval needed, it is a one-line yes), and back up assets/out outside the repo (any free cloud drive).

### C-ADV-8 (High) Agent-written code, agent reviewers, agent critics: independence is overstated
Attacked: TEAM_AND_PROCESS.md:5, :31-33, :38-41 ("independent review", "adversarial critic who has not seen the author's reasoning").
Why it fails: reviewers and critics are the same model family reading the same specs written by the same family, so correlated blind spots (e.g. all agents assume store rules and legal are "later") pass every gate. A gate where the author, test writer, reviewer and QA are all agents is a consistency check, not assurance. The 123 passing tests were written by the code's authors against SPEC bugs they themselves listed (SPEC §7 lists 29 "suspected" bugs from reading, none run); the SPEC is stale against the code (SPEC B-24 says no manifest/service worker/CSP; app/ now has sw.js, manifest, meta CSP at index.html:6; TEAM says frontend owns `app/web/` and backend `app/api/` but the code lives in `app/`). Stale specs make acceptance criteria meaningless as gates. The owner cannot read code, so there is no human gate except playing the app.
Do: replace "7 gates" with a small number of owner-verifiable checks: owner plays 3 episodes on his own phone; one real screen-reader pass by a person if a11y is a claim; a human (even a paid hour) for legal/payments. Update or delete SPEC §7 so the spec matches code. State plainly in docs that the review is automated.

### C-ADV-9 (Medium) Security claims are partly paper
Attacked: ARCHITECTURE.md §9; app/index.html:6.
Why it fails: the Stage 1 CSP (default-src 'none'; media-src 'self') is a decent default, and the meta CSP correctly drops frame-ancestors (the doc says meta CSP cannot do it). But: (a) the "no network request outside own origin" claim (AC-62) was a manual check, not a test; (b) service worker `sw.js` serves shell network-first with cache fallback for a fixed list, which is safe, but a stale-cache bug in a SW is the classic way to brick every installed copy and there is no kill-switch/versioning check beyond a hand-edited `v2` string and a hand-maintained 20-item list that must match files (a missed file = silent offline break); (c) every Stage 2 control (rate limits, webhooks, idempotency) is a design with zero implementation: "security claims" for Stage 2/3 are only claims; (d) `window.__r12` test hook is gated on hostname localhost (app.js:235) which is fine on a hosted site but exposes state editing if someone serves it from localhost; low risk.
Do: don't count Stage 2/3 security as progress until code exists; add a test that SHELL list == files actually imported (cheap, real).

### C-ADV-10 (Medium) Hosting choice assumptions are unverified and one is probably wrong
Attacked: COSTS.md "Best technical fit" claim for Cloudflare in PRODUCTION_PLAN.md:27; COSTS.md header ("summarised by a small model, not read raw").
Why it fails: the recommendation chain rests on summaries by a small model, not official text; "commercial restriction not found" is treated as "OK" in the comparison table although it only means not found. The CDN video clause (COSTS.md) is explicitly a grey area and R2's card requirement is unverified (Cloudflare usually requires a payment method to enable R2; UNVERIFIED but likely). Firebase Spark (360 MB/day) is useless for video, and Supabase pauses after 1 week idle, which kills a launch-and-wait app.
Do: the owner (not an agent) reads the ToS of exactly one chosen host, and asks its support the video-serving question in writing. Keep the answer in the repo.

### C-ADV-11 (Medium) Solo-owner capacity and agent-usage cost are unaccounted for
Attacked: TEAM_AND_PROCESS.md roster (about 20 agent roles) and "More agents means more usage on the owner's Claude plan".
Why it fails: the process spends the owner's only real scarce resource (Claude usage, plus his own review time) on app polish while the actual unknowns (episode quality, character consistency, producing 20-30 episodes, a payment route) remain open. The owner is also the video producer (CLAUDE.md: "the owner makes the videos"), a manual GPU workflow with leftover cleanup debt (CLAUDE.md: ~69 GB on the GPU machine, HF token not revoked). Production throughput, not app features, decides whether there is a series to sell. Nothing in the plans estimates hours per episode.
Do: measure one real episode end-to-end (hours, GPU cost, retries) before more app work. Revoke the HF token and clean the second GPU session now (security debt, CLAUDE.md).

### C-ADV-12 (Medium) Process theatre: gates, documents and tests with no cost-benefit
Attacked: TEAM_AND_PROCESS.md Workflow 1 to 9, "Documentation produced" list (SPEC, ARCH, adr/, DESIGN, TEST_PLAN, reviews, qa, critics, DECISIONS, SECURITY, COSTS, CHANGELOG).
Why it fails: a one-series static app with ~950 lines of JS carries 12+ doc types and 7 reviewer/QA roles; the docs outnumber the code. The risk-reducing work that matters (legal, payments, store, content quality) is "later". The WCAG 2.2 AA target with 68 acceptance criteria is a real-quality goal but is a gold-plated bar for an unlaunched demo.
Do: keep SPEC (corrected), COSTS, DECISIONS, and one risk register. Stop writing new doc types.

### C-ADV-13 (Low) Demo labels will rot into production
Attacked: copy.json:70-72, catalog.json `placeholder: true`, "Reset demo" control (SPEC AC-34).
Why it fails: the demo paywall, placeholder legal pages and TEST labels are cheap now and become launch-blocking toggles later, with no checklist tying each to a release gate.
Do: one `LAUNCH_BLOCKERS.md` list: placeholder legal, demo paywall, placeholder videos, TEST ONLY label, HF/model terms, store rules, seller entity.

## Ordering mistakes
1. Native app (NATIVE_PLAN, steps 2 to 7) is scheduled before store-rule research, seller decision and any real episode.
2. Stage 2 API contract (ARCH §6) is detailed before the host/legal decisions that define its shape.
3. Review/QA/critic gates run on a spec that no longer matches the code.
4. Visual polish and WCAG sweep precede the question "do 3 real episodes retain a stranger?".
Missing steps: unit-economics sheet; store/IAP research; seller-entity decision; episode production time measurement; first git commit and media backup; written host-support answer on video; platform AI-label policy check; takedown/abuse contact and age gate (a thriller series with 16+ rating is an unresearched assumption, PRODUCTION_PLAN.md:20); data-protection basics if device IDs ever exist (Stage 2).

## What would make the whole project fail (ranked)
1. Episodes are not good enough or too slow to produce at series scale (no evidence yet: placeholders only, consistency open).
2. No lawful, cheap way for this seller to take money (C-ADV-3).
3. Store rules make coins/pass unusable in native, and the web build has no audience without them (C-ADV-2).
4. Viral clip drives video egress above any free cap and the site goes dark or bills (C-ADV-1).
5. Platform AI-content/disclosure or model-licence problem removes the acquisition channel or the right to sell (C-ADV-4).

## Kill list (cut or pause now)
- Native app (native/): pause. No path to users at zero cost, duplicates the core, large unverified dependency set, 668 MB. Revisit after a payment route and store rules are known.
- Stage 2 and Stage 3 detailed design (ARCH §6, ledger, webhooks, idempotency): freeze as notes; do not extend.
- Separate roles: UX writer, visual designer, a11y designer, content/legal QA, product critic: collapse to the owner's playtest plus one reviewer pass per release.
- WCAG AA as a per-AC 68-item gate: reduce to a short checklist; keep captions, keyboard, contrast.
- New doc types (SECURITY.md, CHANGELOG.md, ADRs for trivia).
- "Frontend/backend engineer" ownership split of folders that do not exist (`app/web/`, `app/api/`).

## Owner decisions / stop doing now
Decide: (1) monthly budget ceiling; (2) seller identity and country; (3) web-only first (recommended); (4) one host, read its ToS yourself; (5) whether you will produce 3 real episodes in the next month.
Do today: first commit; back up assets/ and out/; revoke the Hugging Face token; clean the second GPU session.
Stop: building more app features; adding agent roles; running more gates on placeholder content.

## Verdict
The engineering is competent and the tests pass (123/123), but the plan is back-to-front: it hardens the cheapest, most reversible part (a static demo player) while the existential questions (can this seller legally charge, do store rules permit coins, can the owner produce episodes people finish, can bandwidth be paid for) are all open and mostly unresearched. Do not proceed to native, backend or payments. Proceed only with: (a) one week of risk research with a human on legal/payments, (b) producing and playtesting 3 real episodes, (c) hosting the existing static web build privately for a few testers. Reassess after those.
Unverified throughout: store commissions/rules, India payment/tax rules, host ToS, platform AI-label policies, Expo/RN version stability, whether R2 requires a card.
