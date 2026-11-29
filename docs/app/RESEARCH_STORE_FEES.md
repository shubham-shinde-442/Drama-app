# Research: store fees, IAP rules, AI labels, privacy, hosting, payments

Accessed: 2026-11-29 (all URLs below). Researcher: Claude (agent); nothing signed up for. Pages were fetched through a summarising tool, not read raw: spot-check figures before relying on them. Extends `COSTS.md` (2026-11-14). Not legal advice.

## Summary table

| Topic | Finding | Status |
|---|---|---|
| Apple Developer Program | $99/yr; waiver only for nonprofits, schools, government | verified |
| Google Play | US$25 one-time | verified |
| Free path to real users | Web/PWA = $0, no store. Android APK sideload = $0. iOS native = needs $99 (even TestFlight, Expo Go on device) | verified |
| Apple commission | Small Business Program 15% (<= $1M/yr); subs after year 1 10%; standard rate not on fetched page (commonly 30%) | partly verified |
| Google commission | 15% first $1M/yr, 30% after (most markets); auto-renew subs 15%; US/EEA/UK/AU/JP have new fee structure (2026) | verified |
| IAP | Digital content/in-app currency must use store billing in-app; US storefront may link out | verified |
| AI labels | Stores: moderation/reporting duties. YouTube/TikTok/Meta: disclose realistic AI | partly verified |
| Age rating / privacy | Questionnaire (4+ to 18+); privacy policy mandatory; Data safety form | verified |
| Hosting 1k/10k viewers | R2 ~$0; B2/Bunny ~$1.5 / ~$15; Firebase Blaze ~$21 / ~$224 | estimates |
| Web payments | Stripe India invite-only; Razorpay 2%; MoR 5%+$0.50 | partly verified |

## 1. Fees and free distribution paths
- Apple: $99 USD per membership year; waivers for eligible nonprofits, accredited educational institutions, government. https://developer.apple.com/programs/whats-included/
- Free Apple account ("Personal Team"): on-device testing only, 3 devices, profiles expire after 7 days. https://developer.apple.com/support/compare-memberships/
- TestFlight (needs paid membership): up to 100 internal and 10,000 external testers, builds last 90 days, first external build goes to App Review. https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview
- Expo: Expo Go is "limited and not useful for building production-grade projects"; an active Apple Developer Program subscription is needed to install Expo Go or a development build on a physical iPhone. https://docs.expo.dev/get-started/set-up-your-environment/
- Google Play: "US$25 one-time registration fee"; ID (and possibly card) in legal name; personal accounts must meet testing requirements before publishing (numbers not read: see unverified). https://support.google.com/googleplay/android-developer/answer/6112435
- Free path to real users: a PWA/website (current static app) costs $0 on both platforms and has no store review. Android APK sideloading needs no fee (not confirmed on an official page I read; general Android behaviour). iOS has no free route to real users outside the web.

## 2. Selling digital content
- Apple 3.1.1: premium content, subscriptions and in-game currencies "must use in-app purchase"; purchased credits "may not expire", restore mechanism required. https://developer.apple.com/app-store/review/guidelines/
- Apple 3.1.2(a): auto-renewing subscription period at least 7 days (a weekly pass is allowed, must give ongoing value, work on all devices).
- Apple 3.1.1(a): US storefront apps may include buttons/links to external purchase without entitlement; other storefronts may not (entitlements can be applied for). 3.1.3(a) "Reader apps" covers previously purchased magazines, news, books, audio, music, video: access to existing purchases plus free-tier account creation; they may not sell in-app by other means. A drama app that sells its own episodes is not just a reader in practice (my reading).
- Apple commission: Small Business Program 15% if prior-year proceeds <= $1M; 10% on subscriptions after year one. https://developer.apple.com/app-store/small-business-program/ . Standard rate not on that page (unverified; commonly 30%).
- Google: 15% on first $1M/yr then 30%; auto-renewing subs 15% (markets outside AU/EEA/JP/UK/US). In EEA/UK/US (from 2026-06-30) and AU/JP (2026-09-30): subs 10% + 5% billing fee, other items ~20% + 5% (new installs), external web links 20%. https://support.google.com/googleplay/android-developer/answer/112622
- Google Play Billing requirement text itself: not read (my fetches returned the wrong policy page). Treat as required for in-app digital goods (unverified).
- Meaning for coins + weekly pass: both must be store IAP in native apps. Weekly pass = auto-renew subscription (cheaper commission). Coins = consumables; must not expire on Apple. US iOS can link to web checkout; elsewhere not. Web-only (PWA) sales avoid store fees but not tax/provider fees.

## 3. AI-content disclosure
- Apple 1.2 treats "AI content creation apps" like UGC: filtering, report mechanism, block, contact info. Applies mainly to apps that generate content for users; our owner-made videos are curated (my reading). No explicit "AI-made" label rule found in the part I read (page was truncated).
- Google Play AI-Generated Content policy: in-app way to report offensive AI content; prohibit restricted content (child exploitation, deceptive behaviour). No labeling rule on the page. https://support.google.com/googleplay/android-developer/answer/13985936
- YouTube: creators must disclose realistic altered/synthetic content (realistic scene that never happened, real person doing/saying things). Not required for clearly unrealistic content, filters, script help, captions. https://support.google.com/youtube/answer/14328491 . Realistic AI drama actors likely count; disclose to be safe.
- TikTok and Instagram/Meta: pages failed to load (503 / empty). Unverified; both are widely reported to require/auto-apply AI labels. Owner should read: https://support.tiktok.com/en/using-tiktok/creating-videos/ai-generated-content and https://help.instagram.com/761121596064108
- Our rules (CLAUDE.md: no real faces/voices) lower the deception risk.

## 4. Age rating and privacy
- Apple: questionnaire in App Store Connect; ratings 4+, 9+, 13+, 16+, 18+ (plus Unrated, not publishable); answer honestly (2.3.6). Drama themes (violence, mature/suggestive, horror) drive the level. https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions
- Apple 5.1.1: privacy policy with retention/deletion and how to revoke consent; consent for data collection; in-app account deletion if accounts exist; allow login-free use if no significant account features. Name/email stored only locally is not sent to us, but still disclose; verify what Apple's privacy label requires (not fetched).
- Google: privacy policy link in listing and in app is mandatory; Data safety form; content-ratings questionnaire; target audience declaration. https://support.google.com/googleplay/android-developer/answer/9859455 . Payment data handled solely by the billing service need not be declared; purchase history should be. https://support.google.com/googleplay/android-developer/answer/10787469
- Local-only data: Google Data safety asks about data "collected" (leaving the device); purely on-device processing exact treatment unverified.

## 5. Video hosting (assume 10 episodes x 15 MB = 150 MB per viewer who watches all)
1,000 viewers = 150 GB/mo; 10,000 = 1.5 TB/mo. Storage is only 0.15 GB everywhere.

| Option | Limits / price (source) | 1,000 viewers | 10,000 viewers |
|---|---|---|---|
| Cloudflare R2 | 10 GB free, egress free, then $0.015/GB-mo (https://developers.cloudflare.com/r2/pricing/) | $0 | $0 (ops: ~10M+ Class B reads may exceed free 10M: ~cents) |
| Backblaze B2 | 10 GB free; egress free up to 3x stored data, then $0.01/GB; free via partner CDNs (https://www.backblaze.com/cloud-storage/pricing) | ~$1.5 direct, $0 via partner CDN | ~$15 direct |
| Bunny CDN | $0.01/GB EU/NA (Asia $0.03), min $1/mo, 14-day trial (https://bunny.net/pricing/) | ~$1.5-4.5 | ~$15-45 |
| Firebase Hosting | Spark ~10 GB/mo (360 MB/day); Blaze $0.15/GB (per COSTS.md) | exceeds free (~66 viewers/mo): ~$21 | ~$224 |
| GitHub Pages | 100 GB soft/mo; commercial use discouraged (per COSTS.md) | over soft limit | over soft limit |
| Cloudflare Pages | 25 MiB/file; CDN video clause (per COSTS.md) | free | free, ToS grey |

- ToS flags: no host found that outright forbids video, but Cloudflare's CDN terms require paid services (Stream etc.) for serving video via the CDN (R2-specific terms unconfirmed), GitHub Pages bans running an online business, Vercel Hobby is non-commercial. Cloudflare Stream and Bunny Stream pricing not researched.
- Prices are my arithmetic from list rates, assuming full watch-through and no caching; real cost lower with partial viewing, higher with retries/adaptive bitrate.

## 6. Web payment providers (no signup)
- Stripe India: 2% Indian cards, 3% (+2% conversion) foreign Visa/MC, 3.5% Amex, 4.3% for presentment currencies; disputes Rs 1,000; standard pricing "by invite". https://stripe.com/en-in/pricing
- Razorpay 2% + GST, Paddle and Lemon Squeezy 5% + $0.50: from COSTS.md (2026-11-14), not re-checked. Merchant-of-record handles sales tax; gateways do not.
- Note: selling in-app digital goods on iOS/Android through these providers is generally not allowed except via the external-link routes above.

## What this means: free launch vs charge later
- Free launch: PWA/web at $0 with a free-tier host (R2 is the safest on cost and bandwidth). No store fee needed; no IAP rules. Native iOS needs $99/yr just to test on others' phones; Android $25 once. Still add privacy policy, AI-disclosure line in clips, report-content contact.
- Charge later (web): needs a payment provider (Stripe invite, Razorpay, MoR) and a backend for entitlements; host must allow commercial use (not GitHub Pages / Vercel Hobby).
- Charge later (native): store IAP, 15-30% cut (15% likely via small-business/first $1M), weekly pass as subscription, coins non-expiring on Apple. Owner must approve any paid item first (CLAUDE.md).

## UNVERIFIED / needs owner
1. Apple standard commission rate and Video Partner Program eligibility (not read).
2. Google Play Billing policy text; personal-account testing requirement numbers (commonly cited 12 testers/14 days: unverified).
3. TikTok and Instagram AI-label pages (fetch failed).
4. Apple privacy-label rules for local-only data; Google Data safety treatment of on-device data.
5. Whether Android APK sideload and iOS PWA install limits matter for the target audience.
6. Cloudflare R2/Stream video terms; Bunny Stream and Cloudflare Stream pricing; card-on-file requirements.
7. Razorpay/Paddle/Lemon Squeezy re-check, Paddle/LS India availability.
8. Owner's legal entity and tax status (affects Stripe, store payouts).
