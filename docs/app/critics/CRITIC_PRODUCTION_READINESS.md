# Critic: what "production-ready" must mean here (2026-11-29)
Role: adversarial product and launch critic, read-only. Single seat, no cross-check by other models. Nothing was fetched from the web this session; every store/legal/market statement is either quoted from the repo (and inherits its "summarised tool, unverified" caveat) or is my knowledge, marked UNVERIFIED.
Labels: FACT = cited from a repo file. ESTIMATE = arithmetic or assumption. OPINION = my judgement.
Read: CLAUDE.md, STATUS, ROADMAP, PRODUCTION_PLAN, COSTS (root and docs/app), RESEARCH_STORE_FEES, ADR-007/008, critics/{adversarial,product,ux}, REVIEW_FREE_LAUNCH, TEST_REPORT (skim), VIDEO_QUALITY_PLAN (skim), app/media sizes.

## 0. Bottom line (OPINION)
The container is far ahead of the product. After two weeks of work the project has a tested player, a flag to hide the paywall, and 3 placeholder episodes (4.0, 4.7 and 9.2 MB: `app/media/ep{1,2,3}.mp4`). "Production-ready" at this point is not an engineering state, it is a content-and-distribution state. The cheapest honest launch is a web PWA with a real arc, a clip-to-episode path and a first measurement, all at $0, and only then any spend.

## 1. Which 2026-11-14 critic points still stand
| Point | Status 2026-11-29 | Evidence |
|---|---|---|
| C-ADV-1 / C-PR-11 no business model under zero-cost vs video bandwidth | STANDS, softened: free launch removes payments, but free viewers still cost egress, and no host is chosen | ADR-007, ADR-008 consequences, STATUS "Pending" |
| C-ADV-2 / C-PR-7 store IAP vs coins+pass | STANDS for native; AVOIDED on web. Weekly pass/coins are still in the code in "demo" mode | RESEARCH_STORE_FEES s2 |
| C-ADV-3 seller country/entity unknown | STANDS (STATUS: "Company country ... TBD") | STATUS blockers |
| C-ADV-4 / C-PR-13 AI content policy and model licences | STANDS: TikTok/Instagram AI-label pages never loaded; model licence pages "not fully read" | RESEARCH s3; STATUS "NOT verified" |
| C-ADV-5 paywall is client-only theatre | STANDS: locked mp4s are public URLs, STATUS says do not market a paid tier. Free launch makes it moot until charging | STATUS "Still pending" |
| C-ADV-6 two codebases, one solo owner | STANDS and WORSENED: REVIEW F4/F5/F10 show web/native flow logic and catalogs already drift, with two parity oracles kept alive only by tests | REVIEW_FREE_LAUNCH F4,F5,F10 |
| C-ADV-7 nothing in git | RESOLVED for code (branch free-launch-mode, commits exist). Backup of assets/ (62 MB) and out/ (208 MB) is still gitignored/unbacked per STATUS | git log; STATUS "Process" |
| C-PR-1 no evidence content converts | STANDS, now THE blocker. Zero outsider has watched anything: TEST_REPORT says rows "not reviewed", voices not listened to, consistency about 3/5 vs target 4 | TEST_REPORT; CLAUDE.md status |
| C-PR-5 no path from social clip to episode | STANDS. Hash routing exists (ADR-003) but no landing page, no per-episode share preview, no analytics | STATUS (no analytics mentioned); critics C-PR-5/10 |
| C-PR-8 coins add complexity | STANDS but is deferred by the flag | ADR-008 |
| C-PR-9 retention loops absent | STANDS; "Coming soon" rows are the only hook; push needs backend + Apple account | ROADMAP L5 |
| C-ADV-12 process theatre | PARTLY STANDS: new work in the last two days was WP4 browse UI (search, genre chips) for a 1-series catalog that "hide by design" | STATUS "Built 2026-11-29" |
| C-ADV-13 demo labels rot | LOW now (flag handles it); REVIEW F2 shows "Demo build." text remains in meta/manifest |
| Hosting "Netlify/GitHub Pages" assumptions | PARTLY OVERTAKEN: RESEARCH_STORE_FEES adds R2/B2/Bunny numbers |
The critics' ordering ("stop building the app, make episodes") has NOT been followed: the last delivered work is app features, not content. That is the single most important observation.

## 2. Figures I doubt in RESEARCH_STORE_FEES (pages came through a summariser)
1. Bandwidth model uses 15 MB/episode x 10 = 150 MB/viewer. FACT: the real files are 4.0 to 9.2 MB for 20-60 s episodes (app/media). A 90 s 720x1280 episode at current bitrates may reach 15-20 MB, so the assumption is plausible for the future, but every hosting row is "full watch-through, no caching" (the doc says so). Treat as an upper bound, 2-3x pessimistic for today.
2. "Expo Go ... needs an active Apple Developer Program subscription to install on a physical iPhone" (s1). DOUBT: Expo Go is a normal free App Store download; what needs the paid membership is a development build or TestFlight. The $99 conclusion for shipping to others still holds, but the claim as written looks garbled. UNVERIFIED either way.
3. Google fee structure "US/EEA/UK from 2026-06-30, AU/JP 2026-09-30, subs 10% + 5% billing, external links 20%": very specific, after my knowledge to check, plausible given 2025-26 litigation changes but I cannot confirm. Do not budget on it.
4. Apple standard rate "not on page (commonly 30%)", fine, honest. Apple "Video Partner Program" mentioned as unread: relevant to a video-streaming app and could change commission; unresolved.
5. R2 "$0 at 10,000 viewers": egress free is RIGHT as a published R2 property as far as I know, but 1.5 TB/mo of Class B reads (range requests on video may multiply read counts) is not computed, and the doc itself flags the R2 video terms as unconfirmed. Treat "$0" as "probably cents to low dollars, terms unverified".
6. Firebase "$0.15/GB" and Spark "360 MB/day" are from COSTS.md (14 Nov, also summarised), never re-checked.
7. Stripe India "invite only", Razorpay 2%: marked unverified by the doc; the owner's country is unknown, so these may be irrelevant.
8. Age rating "16+" is an assumption, flagged in STATUS.
9. Android "12 testers for 14 days" personal-account rule: unverified in the doc; I recall it as real for new personal accounts (UNVERIFIED), and it would delay a Play launch by 2+ weeks.

## 3. Definition of "production-ready" (OPINION, minimal and ordered)
Two gates. Gate A = first real stranger (free). Gate B = first charge. Do not conflate them; ADR-008 already separates them.

### Gate A: "a stranger can use it, and I will learn something" (target spend $0 to small hosting)
Must be true, in this order:
A1. Content: one finished arc of at least 8 episodes (CLAUDE critics say 8-12) at a quality bar the owner has defined in advance and 5 outsiders rated (ROADMAP N3 rubric >= 3.5). Today: 3 placeholders, 0 outsider ratings. HARD GATE.
A2. Legal/labels (free, owner does it): AI-generated disclosure in the app (copy exists: `ai_badge`, `ai_footer`, FACT app/data/copy.json) AND the platform AI toggle on every clip; read TikTok and Instagram AI-label pages yourself (they never loaded). Privacy text says what is true: with no accounts/analytics, say so; if analytics are added, say that. A "report a problem" contact (Apple 1.2/Google AI policy analogue, RESEARCH s3). Name/brand collision check on "ROOM 12" (ROADMAP N5, never done). No real faces/voices, watermark rules (CLAUDE.md) re-checked on every episode.
A3. Model licences: read, in full, the licences of every model that produced a shipped frame (FLUX.1-schnell, Wan 2.2, Kokoro). STATUS: "not fully read". If licence status is unclear for a commercial context, the free launch is still a public commercial-adjacent use. HARD GATE before posting.
A4. Hosting: one host chosen by the owner, its terms read by the owner for video and for a free ad-free hobby/commercial site, a card-on-file question answered. needs owner approval if it costs anything or needs a card. Static files only; SW precache fix (REVIEW F1, now claimed fixed in STATUS) verified in a real browser offline.
A5. Distribution path: a URL per episode that opens playing on a phone (tap from a Reel/TikTok bio link), share preview, "next episode" works, a follow/notify action replacing "Coming soon" rows. Today hash routes exist; no landing, no OG/preview (hash URLs cannot give per-episode previews, FACT ADR-003: hash routing).
A6. Measurement without accounts: a privacy-friendly counter (play, 50%, finish, next-episode tap, bio-link UTM). Without it, Gate A teaches nothing. Needs a tool choice; free self-contained options exist but a hosted analytics service is a new third party (needs owner approval).
A7. Real-device pass: iPhone Safari and Android Chrome, install, offline, VoiceOver basic pass, seek on video with Range. STATUS lists all of these as NOT verified.
A8. Backup: assets/ and out/ copied off this laptop (owner action), second GPU session cleaned, HF token revoked (FACT: CLAUDE.md "NOT cleaned up").
A9. Support/abuse: a contact address, a takedown/DMCA answer, and a kill switch (ability to unpublish an episode in minutes).

### Gate B: "I may take money" (do not start before A is met AND a demand test passes)
B1. Demand evidence from the free launch (section 6 criteria), not opinion.
B2. Seller identity and country decided, tax basics known (a qualified human; "not legal advice" applies to everything in the repo).
B3. A backend that can enforce access: signed or short-lived video URLs, entitlements, idempotent payments, webhook verification (FACT: ARCHITECTURE contract exists with X-17..X-26 security gaps unfolded; STATUS: paywall unenforceable today). Weeks of work, needs hosting plan approval.
B4. Payment route valid for the seller's country (Razorpay/Stripe/MoR for web; store IAP for native), tested in TEST mode first.
B5. Terms, Privacy, refund policy written/reviewed by a qualified human (repo has placeholders only, PRODUCTION_PLAN s1).
B6. Grandfathering and "free for now" wording decision (ADR-008 open question): users who watched free must not feel bait-and-switch; do not charge for already-released free episodes. OPINION.
B7. If native: IAP only for in-app digital goods (Apple 3.1.1; RESEARCH s2), coins non-expiring on Apple, restore purchases. Strongly suggest one offer instead of coins+pass (C-PR-8).

## 4. The five most likely failure points (ranked, OPINION unless cited)
1. CONTENT VOLUME AND QUALITY (most likely, nearly certain without action).
 FACT: 3 placeholder episodes, consistency "about 3/5, target 4", licence "not fully verified", s07/s09 weak motion, no lip-sync or voice test done (CLAUDE.md, TEST_REPORT). ESTIMATE: ~30 shots per 90 s episode (TEST_REPORT cost table); at several takes per shot on a single owner-run GPU machine, 8 episodes = 240 shots plus re-rolls = weeks of owner time. A weekly series needs one finished episode per week for months; retention dies on a pause. Mitigation: define the quality bar in numbers before making more; shorter episodes (30-45 s) or an audio-first/illustrated style (Track B in VIDEO_QUALITY_PLAN) if A fails.
2. DISTRIBUTION: ORGANIC CLIPS DO NOT BECOME VIEWS (likely).
 Growth plan is organic only (CLAUDE.md). ESTIMATE/UNVERIFIED: most new accounts get little reach; AI-labelled realistic video may get less. A viral hit is lumpy. There is no landing page, no per-episode share preview, no analytics (critics C-PR-5, C-PR-10, still open). Without a measured clip -> hold -> click -> finish -> next funnel, nobody learns why it failed.
3. HOSTING COST AND TERMS AT SCALE (medium likelihood, bounded damage if designed for it).
 ESTIMATE: a 10-ep arc at 6-9 MB = ~60-90 MB per full watcher; 1,000 full watchers = 60-90 GB, 10,000 = 0.6-0.9 TB per month. R2 egress free (per RESEARCH, unconfirmed video terms); B2/Bunny roughly $1-15 per 10k per RESEARCH math scaled down. The real risk is not the bill but the terms (Cloudflare Pages/CDN video clause, GitHub Pages and Vercel Hobby unsuitable, FACT PRODUCTION_PLAN s3) and a host suspending a free account mid-viral spike. Mitigation: pick a host whose terms permit video before the first clip is posted; compress; keep a second host option documented.
4. STORE POLICY, AI CONTENT AND IAP (certain if native; avoidable if web-first).
 FACT: Apple 3.1.1 requires IAP for episodes/coins in-app; US storefront can link out, other storefronts cannot (RESEARCH s2); Apple 1.2 treats AI content apps like UGC (filter/report) per RESEARCH; Google has an AI content reporting rule. A review rejection can cost 1-2 weeks per cycle (ESTIMATE). A "reader app" exemption is unlikely for a service selling its own episodes (RESEARCH, my reading). Mitigation: web first; revisit native only after demand evidence.
5. LEGAL, AI-LABEL AND PRIVACY (low probability of catastrophe, high probability of delay).
 Unknowns: owner's country, whether the app is "commercial" under a host's terms, EU/UK/India AI-label or privacy duties (all UNVERIFIED), likeness lookalikes and brand marks in generated frames (STATUS: "nobody has watched" for these), music/voice licences (script and music provenance "not yet confirmed", app copy `ai_footer` FACT). Minors: 16+ is an assumption. Mitigation: A2/A3 above, owner reads the actual platform pages, one qualified-human review before Gate B.
6. (Bonus, RETENTION.) Even with views, a series with 3 episodes has no retention story. FACT: no push, no account, no email capture, local-only progress. A "notify me" capture would itself add a privacy duty; choose consciously. The critics' point stands: Gate B must wait for retention numbers (episode 2 start rate, episode 4 start rate, day-7 return).

## 5. Web-first PWA vs native-first
| Dimension | Web PWA (app/) | Native Expo iOS (native/) |
|---|---|---|
| Cash to reach strangers | $0 for hosting on a permissive free tier (host terms UNVERIFIED); domain optional (~$10-15/yr ESTIMATE, needs owner approval) | $99/yr Apple (FACT RESEARCH s1, "verified") just to put it on other people's phones via TestFlight (external TestFlight beta goes through App Review); Google $25 one-time for Android |
| Friction from a TikTok/Reel | tap link, plays in-browser, no install (best for organic traffic) | store install, 2-3 steps lost; links from Reels/TikTok bio open a store page |
| Reach | iOS Safari PWA install and background behaviour limited (UNVERIFIED, owner notes it as open) | full control, push, store search presence |
| Store review/AI-policy risk | none | Apple 1.2 / Google AI policy, privacy labels, age rating questionnaire; each rejection cycle delays |
| Monetisation later | own payment provider, 0% store cut, but you need a backend, tax and a seller entity; Apple/Google fees avoided for web sales | IAP mandatory for in-app digital goods, 15-30% commission (RESEARCH, standard rate unverified); US iOS may link out |
| Quality of build today | 150 tests pass; offline PWA, install, Safari/Firefox, real devices NOT verified (STATUS) | 342 jest tests, tsc clean; simulator only for main flow; play/next/end/flip NOT verified; no Android; 668 MB node deps (C-ADV kill list) |
| Maintenance | one stack | two clients with drift already found (REVIEW F4/F5/F10); duplicated validators |
| Owner solo capacity | fits | adds a second product to maintain |
OPINION: web-first. The owner chose native-first (STATUS blockers 2), a choice made before the research showed $99, store IAP and review risk. Native should be revisited only after the web funnel shows people finish episodes and ask for more. Keep native/ frozen (no new features) to stop the drift cost.

## 6. Recommended launch path (ONE)
"Free web PWA, content first, measured, no payments."
Phase 1 (4-8 weeks, owner time, $0): produce episodes 1-8 with the existing pipeline to a written quality bar; run the 5-outsider rubric; complete A2, A3 reading; back up assets; clean the GPU session; revoke token. No new app features except A5/A6 items below.
Phase 2 (1 week): minimal landing/per-episode URLs that open playing; replace "Coming soon" with a follow/notify action (decide email vs none); a cookieless counter (needs owner approval if third-party); real-device pass on 2 phones; pick a host after reading its video terms (needs owner approval if card or cost).
Phase 3 (6-8 weeks): post 3+ clips a week with the AI toggle ON, one episode a week or the whole 8 on day 1 (OPINION: release all 8 at once, because unreleased binge content is what you can control); record funnel numbers weekly in a table.
Phase 4 decision (see kill/pivot): continue to Gate B, pivot style, or stop.
COST RANGE (ESTIMATE):
- Floor: $0 cash (GitHub-free-tier-class host or equivalent that permits it; the owner's own GPU/time, which are not $0 in effort).
- Likely: $0 to $15 per month for hosting after the first spike, plus about $10-15 per year for a domain (needs owner approval) = roughly $0-200 first year.
- Not in this path: Apple $99/yr, Google $25, payment provider fees, legal review (all need owner approval and are Gate B or later).
- Hidden costs: owner hours for ~8 episodes (not priced), agent usage not accounted (C-ADV-11 still open).

## 7. Kill / pivot criterion (OPINION, thresholds set in advance; numbers are mine, UNVERIFIED benchmarks)
Measure on the free web launch after at least 8 finished episodes AND at least 8 weeks of clip posting (>= 3 per week):
- CONTINUE to Gate B only if ALL: (a) at least 150 unique viewers reached episode 1 via clip links; (b) at least 30% of ep1 starters finish ep1; (c) at least 25% of ep1 finishers start ep3 and at least 10% reach ep6; (d) at least 5% of finishers of ep3 give a follow/notify or "more please" signal.
- PIVOT (change style/format, not the app) if viewers start but fail (b) or (c): try Track B audio-first/illustrated, or shorter episodes, or a different story. One pivot only.
- KILL or PAUSE (stop building, keep the static site up) if: after the pivot, still fewer than 100 episode-1 viewers in 8 weeks, OR the owner cannot produce one finished episode per fortnight, OR a model licence/AI-label finding blocks commercial use, OR hosting needs more than a budget the owner states in advance (suggest naming one now, even a small monthly figure).
Do not write payment code before (c) is met.

## 8. Things I could not verify
No web access this session. I did not watch any episode, run the app on a device, or read any model licence. All market/benchmark thresholds above are my judgement. All store/payment figures inherit the summariser caveat. The owner's country is unknown, which changes payment, tax and AI-label analysis. Unlike the earlier critics, I did not read SPEC/ARCHITECTURE/DECISIONS in full.

## 9. Immediate low-cost actions (all $0, no approval needed unless noted)
1. Freeze native/ and WP4 browse UI; no more app features until A1 is progressing.
2. Write the numeric quality bar and the kill thresholds in DECISIONS.md before more video is made.
3. Owner reads TikTok, Instagram and YouTube AI-label pages and the FLUX/Wan/Kokoro licences.
4. Back up assets/ and out/; revoke the Hugging Face token; clean ~/gen-work, ~/gen-cache, ~/gen-venv.
5. State a monthly budget ceiling and country (even "none yet"); it is the cheapest decision that unblocks hosting and payment research.
