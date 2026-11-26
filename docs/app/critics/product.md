# Product / retention critic: ROOM 12

Reviewer: independent product critic. Inputs: running app at localhost:8080 (home read only), SPEC.md goals/scope, CLAUDE.md goal, PRODUCTION_PLAN.md, NATIVE_PLAN.md, COSTS.md, app/data/catalog.json, media file sizes. I did not read DECISIONS/design/adr/reviews/qa/FIX_NOTES.
Skills design-skills:ux-strategy and zizi-skills:marketing were listed but not loaded; this is my own analysis.
Evidence limits: my web search quota ran out after one search. Market claims below are from general knowledge and are marked UNVERIFIED unless cited. The only sourced claim is the store commission item (vendor blogs, not Apple/Google docs, and they conflict).

## Bottom line
The team is building a distribution and payments stack (PWA, hardened a11y, 110 tests, native Expo port, legal seller, store accounts) before any evidence exists that a stranger will watch episode 1 of this series, finish it, and want episode 3. Content is three placeholder videos ("sample video" in titles) of one unmade series. The riskiest assumptions are about the content and the clip-to-viewer path, and nothing built so far tests them.

## Findings

### C-PR-1 (Critical) No evidence the content converts; all effort is on the container
Evidence: catalog.json has 3 placeholder episodes (titles say "(sample video)"), 3 "Coming soon" rows. Home shows 3 pending episodes as "Locked/Soon". Tests, a11y and native planning are extensive; no step in any plan is "show episode 1 to 10 strangers and measure".
Recommendation: freeze app and native work. Make 3 real episodes and run the validation plan below.

### C-PR-2 (Critical) The funnel as designed ends at a dead end after one paid episode
Evidence: freeEpisodes = 2, ep3 locked, eps 4-6 are "Coming soon" (no video). A viewer who pays for the weekly pass or coins gets one more episode, then "More episodes are coming soon." That is a refund request, a bad review, and a demonstration to testers that the paywall works but the product does not.
Recommendation: never gate before you have the content behind the gate. Release a full arc first (market norm is long series; UNVERIFIED but widely reported that leading apps carry dozens of episodes per series). Realistic solo target: 10-12 episodes of 60-90 s for one complete arc, with the paywall at 3-4, only when 8+ are ready.

### C-PR-3 (High) Free episode count and cliffhanger placement are untested guesses
Evidence: Q3 in SPEC leaves "2 or 5" open; code ships 2. Genre convention (UNVERIFIED, general knowledge of ReelShort/DramaBox style apps): the first several episodes are free, with the paywall landing on a cliffhanger after the viewer is emotionally invested, often around episodes 5-10 in 1-2 min formats. With 2 free at 60-90 s the viewer has seen about 2-3 minutes, which is likely too little for investment, and the paywall may land mid-scene rather than on a peak.
Recommendation: treat free count as a parameter in catalog (already is) and test 3 vs 5 with real viewers. Write the cliffhanger of the last free episode first; have the paywall appear after the end beat finishes, with the next episode's first frame or 3-second teaser behind it, not before.

### C-PR-4 (High) The paywall is a modal over a dead stop, with no pull
Evidence: the paywall copy is demo-first ("Demo only. No real payment is taken."). The mechanism triggers when the next episode is locked. There is no teaser of episode 3, no "what happens next" line, no price anchor, no progress sense ("episode 3 of 12").
Recommendation: paywall screen = last frame blurred + next-episode title + one-line hook + single primary action + "Maybe later". Show total count of episodes so the price is relative to a known finish line. Prefer one default offer; keep the coin option for later.

### C-PR-5 (High) No path from a social clip to an episode (the entire growth plan)
Evidence: growth = organic TikTok/Reels/Shorts clips (CLAUDE.md). Gaps: no landing page designed for link-in-bio traffic; deep links exist only in the web build (`#/watch/N`, per SPEC AC-35) and not in any native plan; no share button; no episode-specific preview/OG image (the hash route cannot carry per-episode OG metadata for crawlers, which read the base page); no "clip start time" parameter. Also TikTok/Instagram/YouTube do not allow clickable links in most organic posts except the profile bio (UNVERIFIED, check each platform's current rules), so the funnel is clip -> profile -> bio link -> landing -> episode 1: four steps, each losing most viewers.
Recommendation: (a) A single-purpose landing page: the 9:16 trailer autoplaying muted, one button "Watch episode 1 free" going straight to the player (no home list in between). (b) Share button using Web Share API with a per-episode URL. (c) Path-based URLs (`/e/1`) not hash, so previews work. (d) In the clip, end card or caption saying "full episodes, link in bio" plus the series name. Measure the bio-link click rate before anything else.

### C-PR-6 (High) Native Expo plan puts the web funnel's weakest link first
Evidence: NATIVE_PLAN has no install path from a clip. Viewers from TikTok to an app store listing to install to open to find the episode is a deep funnel; without deferred deep linking (which typically needs a paid or complex service: UNVERIFIED) the viewer lands on the home screen, not the episode they saw. A web player has none of that friction. The plan also says the paywall stays a demo until the owner approves costs, so a native build cannot yet make money.
Recommendation: stay web-first until there are real viewers; native only for retention (push, store presence) once web proves demand. A store app is optional for 100 viewers.

### C-PR-7 (High) Store economics are unverified and may kill the coin model
Evidence (sourced, weak): vendor blogs say Apple's Small Business Program gives 15% on under $1M proceeds but you must enroll, else 30%; Google 15% on first $1M and 15% on subscriptions; one 2026 source claims Google restructured fees in UK/EEA/US on 30 June 2026 (20-25% above $1M for non-recurring purchases), which I could not confirm. Sources: https://appbot.co/blog/app-developers-apple-google-small-business-programs/, https://www.revenuecat.com/blog/growth/enroll-app-store-small-business-program/, https://magora-systems.com/app-store-small-business-program/. Not from Apple/Google documents. From general knowledge (UNVERIFIED, check): digital video content sold in an iOS app generally must use Apple in-app purchase; developer programs have yearly/one-time fees (Apple roughly 99 USD/year, Google roughly 25 USD one-time), which contradicts "zero cost until approved" at launch time, and Apple's review requires a working demo account, privacy policy and age rating.
Implications: with a 15% store cut plus any payment provider fee, and the web route avoiding the store cut (web payments for web users), margin favours the web. PRODUCTION_PLAN lists Razorpay/Stripe fees (2-3%) on web versus 15-30% in-app.
Recommendation: verify on developer.apple.com and Google Play docs before writing native paywall code. Decide web-first monetisation. Do not build coins until the weekly pass proves anyone pays.

### C-PR-8 (High) Coins model adds complexity and refund/regulatory risk for no evidence of benefit
Evidence: SPEC Q2 coins-per-episode; production plan needs a ledger, refunds, idempotency, receipts. For a catalogue of one series, coins and weekly pass are two ways to buy the same thing. Known category pattern (UNVERIFIED): coin bundles with bonus and unlock-per-episode drive spend in the big apps, but those have hundreds of titles and heavy advertising. Consumer-protection scrutiny of virtual currencies, children's access and "dark pattern" practices exists in several jurisdictions (UNVERIFIED, depends on country: Q9 unanswered).
Recommendation: one product: "Unlock the full series: one price" or a single weekly pass. Test with a payment link or a manual method before building a ledger (see validation plan).

### C-PR-9 (Medium) Retention loops are absent
Evidence: Resume and next-episode autoplay exist (AC-16, AC-20). Missing: reminder/notification when new episodes drop (web push is possible but permission rate and iOS PWA support are UNVERIFIED and iOS requires home-screen install), email/newsletter capture, "notify me for episode 4" button (cheapest option, needs a place to put the address, which conflicts with the no-backend rule), series catalogue depth (one series only), daily release schedule, social follow cross-link.
Recommendation: replace "Coming soon" rows with a "Tell me when episode 4 drops" action that links to the owner's social follow or a free form/newsletter. Drip release: 1 new episode per day is a retention mechanism (and matches the clip cadence), using a "Coming tomorrow" countdown rather than a dead-end.

### C-PR-10 (Medium) Analytics gap makes every funnel question unanswerable
Evidence: SPEC non-goals: no analytics; Privacy placeholder says no data sent. You cannot know clip -> visit -> play -> finish ep 1 -> reach paywall -> tap pay. Without those numbers there is nothing to iterate on.
Recommendation: privacy-respecting, cookieless counters. Minimum event set (aggregate counts only, no identifiers): landing_view, play_ep(n), complete_ep(n), paywall_view, paywall_cta, share_tap, plus `utm_source` of the clip (tiktok/reels/shorts and clip id). Options that cost nothing (check terms/limits on their pages, UNVERIFIED): Cloudflare Web Analytics, Plausible self-host (effort), or a tiny Worker counting into D1 (D1 free limits per COSTS.md). Add a one-line disclosure in Privacy. Important metric: ep1 completion % and ep2 start % (pull), not just views.

### C-PR-11 (Medium) Video bandwidth versus zero cost is a hard contradiction
Evidence: episodes are 4.2-8.5 MB for placeholders (ep1 8,487,587 bytes). COSTS.md: one 20 MB episode x 750 views = 15 GB; Firebase Spark 360 MB/day = about 14 full views/day; Netlify about 15 GB/month = 750 episode views; Cloudflare Pages 25 MiB per file; R2 egress free but video-on-CDN terms grey. The target is "first 100 viewers": 100 viewers x 3 episodes x 15 MB = 4.5 GB, so a first test fits any free tier. 10,000 viewers does not. A single viral clip can bring more than 100.
Recommendation: encode aggressively (720x1280 at ~1 Mbps is about 7-11 MB per 60-90 s; verify quality for AI video with grain), keep each episode below 10 MB, host on R2/Pages, and accept that a viral spike breaks the free tier: decide now what the "spike" plan is (pause the paywall link? cap with a "queue"?). Also: the clip itself lives on TikTok/Reels bandwidth for free; keep the clip as the bulk of the viewing and the app as the continuation.

### C-PR-12 (Medium) Commercial-terms blockers could invalidate the host choice at launch
Evidence: PRODUCTION_PLAN: GitHub Pages and Vercel Hobby forbid commercial use per their terms; Cloudflare CDN video clause grey; legal seller unresolved. For the validation test (no money taken) this is irrelevant; at the moment you add real payments it is decisive.
Recommendation: run the free demand test with no payment; resolve hosting terms only once there is a reason.

### C-PR-13 (High) AI-generated drama: audience trust, quality and policy risks
Evidence/Reasoning (UNVERIFIED unless noted):
- Quality: AI video of 20-30 s still shows identity drift, odd hands/mouths, and lip-sync issues (CLAUDE.md itself records open "character consistency" and untested lip-sync). Micro-drama viewers are used to human actors with high-emotion close-ups; the uncanny valley hits exactly where the genre lives (faces, tears, slaps, reveals). Mitigation in prompts v2 (framing that hides faces/mouths) trades away the genre's main pleasure.
- Trust: the app labels "AI-generated" everywhere, which is right ethically and for platform rules, but the label sits in front of the hook. Expect some share of viewers to bounce on the label; test it, don't hide it.
- Platforms: TikTok, YouTube and Meta each have synthetic-media labelling/disclosure requirements and reduced-reach or demonetisation rules for repetitive or low-effort AI content (YouTube's "inauthentic content" policy updates, TikTok AI-generated content labels): check each current policy page before posting; I could not verify them here. Apple App Review can ask for disclosure of generative content and requires moderation controls for UGC only, which does not apply.
- Legal: no real people's faces/voices and no copyrighted characters (already in rules) is right; commercial licences of the video models (Wan 2.2, FLUX.1-schnell) must be verified (LICENSES.md open item).
- Monetisable quality bar: paying for an AI drama requires a plot that works without visual realism: dialogue-driven audio thrillers (a phone call, a locked room, voices) are the best fit, and ROOM 12's premise (a call, a voice answering) fits that. Lean into audio and text, not faces.
Recommendation: validate quality with strangers before any paywall work (see validation plan, step 2).

### C-PR-14 (Medium) Series name and brand with no collision check
Evidence: SPEC Q7. "ROOM 12" is a common phrase (Room 12 titles likely exist). Searching handle/domain availability on the three social platforms is free.
Recommendation: check handle availability now; pick a name you can own across TikTok/IG/YouTube.

### C-PR-15 (Medium) Home screen and first impression
Evidence (observed): home shows title, tagline (strong hook), button "Watch episode 1", then a list that immediately shows Locked and Soon rows, and episode titles marked "(sample video)". The viewer sees the paywall and the emptiness before the first frame.
Recommendation: for a social-clip viewer, skip home: auto-start/one tap play on episode 1. Show the episode list only after episode 1 or in a menu. Remove "Locked" visual emphasis until the viewer finishes ep 2.

### C-PR-16 (Low) Test-mode honesty versus conversion data
The "Demo only" paywall is the right ethical position but yields zero conversion data. A fake-door pricing test (a button that records intent and says "payments not live yet, we will email you") is honest and measures willingness to pay, if you capture the intent count (needs C-PR-10 counter).

## Top 3 assumptions most likely wrong
1. "People will pay after 2 free episodes of a single AI series." Likely wrong: too little investment, too little content behind the wall, unknown quality tolerance.
2. "Organic clips will drive viewers into the app." The path clip -> bio link -> landing -> player loses most people; the plan has no landing/deep-link/preview and no measurement. Reach on organic short video is also volatile (UNVERIFIED), and AI content may be down-ranked or label-penalised.
3. "Native iOS+Android via Expo is a growth step." It adds install friction, store fees (15-30%, unverified), review risk and cost, while the web has none of these. Native helps retention (push) only after viewers exist.

(Honourable mention: "zero-cost hosting will carry video." True for 100 viewers, false at the first spike.)

## Cheapest validation plan (no code changes beyond a landing page; all $0)
Order matters; stop at the first failure.

1. Content test (1-2 days, no app): post 3-5 organic clips (30-45 s, ending on a cliffhanger, with the AI disclosure applied through the platform toggle plus caption) of ep1 and ep2 on one platform, then the others. Metrics (platform native analytics, free): 3-second hold, completion %, saves/shares, comments asking "part 2". Gate: if no clip reaches a clearly better completion/retention than the account baseline (set the threshold up front, e.g. 2x your median), fix the content, not the app. Also ask 5 strangers (not friends) to watch ep1 and say what they think happens next and whether they noticed it was AI before being told.
2. Demand test (a few days): in the bio, a free link to a one-page landing (existing static host, no payments): trailer plus "Watch episode 1" plus "Notify me for the next episode / get episode 3 early" via a free form or a tally of taps. Gate: bio-link click rate and the share who finish ep1 and ask for ep3. Use utm tags per clip.
3. Willingness-to-pay test: fake-door: after ep2, offer "unlock episodes 3-8 for X" with honest copy ("payments not live yet; leave your email/handle and we will tell you first"). Count taps. Gate: if fewer than a few percent of finishers tap (set the threshold beforehand, UNVERIFIED benchmarks vary widely), re-write the story/cliffhanger before building payments.
4. Manual-payment pilot (optional, only if 3 passes; check local law and platform rules): unlock via an owner-sent code after a UPI/payment link, 10 buyers. This tests real pay behaviour without building a ledger. Legal seller still undecided, so keep amounts trivial and get advice.
5. Only then: real episodes 3-12, then web payments with one weekly offer, then consider native (push, store presence).
Also run in parallel: verify store fees on Apple/Google docs, platform AI-content policies for TikTok/YouTube/Instagram, model licences, handle/name availability. All free and quick.

## Prioritised recommendations
1. Stop building (a11y, native, tests); make a real 8-12 episode arc and a 30-45 s cliffhanger clip pipeline.
2. Build one landing page with a direct play of ep1, a share button and path-based URLs; add UTM and minimal cookieless counters.
3. Run the content test and fake-door test before any payment code.
4. Decide free count (3 vs 5) with data; place the paywall on a peak cliffhanger with a teaser behind it.
5. Collapse to one offer; drop coins until the single offer converts.
6. Keep web-first; park native; verify store economics from primary docs before ever planning in-app purchase.
7. Replace "Coming soon" rows with a notify/follow action and a release schedule.

## Verdict
Do not proceed to native or payments. The app is a sound container, but the business risk sits in content quality, the clip-to-viewer path, and the paywall position, none of which are validated. Fund one week of content and clip testing first; revisit the plan with real retention numbers. Confidence: medium-high on direction; low on all quantitative genre claims, which I could not source this session.
