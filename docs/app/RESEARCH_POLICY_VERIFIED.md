# Policy and fee research, re-verified

Accessed 2026-11-29. Pages were fetched through a summarising tool (WebFetch), so quotes are the tool's quotes of the page, not raw HTML. Where the official page failed to load, the item is UNVERIFIED. Nothing was signed up for. Not legal advice. Does not edit RESEARCH_STORE_FEES.md or LICENSES.md.

## 1. Apple Developer Program
- VERIFIED. https://developer.apple.com/programs/whats-included/ : "The Apple Developer Program is 99 USD per membership year, or in local currency where available." Waiver: "Eligible nonprofit organizations, accredited educational institutions, and government entities can request a fee waiver."
- VERIFIED (Expo). https://docs.expo.dev/get-started/set-up-your-environment/ : "To install Expo Go on your iOS device, you will need an active subscription to the Apple Developer Program." Same sentence for a development build on a physical iOS device. So the earlier claim is confirmed as Expo's own statement. (Simulator on a Mac needs no membership; that part is not on the page I read, UNVERIFIED.)
- VERIFIED. https://developer.apple.com/support/compare-memberships/ : free account lets you run on a device through Xcode, "up to 3 devices", profiles "expire 7 days from issuance". App Store Connect (so TestFlight and App Store distribution) needs enrollment. Tension: Apple allows free Xcode on-device installs, Expo says a subscription is needed for Expo Go/dev builds. Whether a free-account local Xcode build of this app works is UNVERIFIED; it would not help testers anyway.
- UNVERIFIED: TestFlight tester limits (the page I read only mentions TestFlight in passing; the 100 internal / 10,000 external figures in RESEARCH_STORE_FEES.md were not re-read).

## 2. Google Play
- VERIFIED. https://support.google.com/googleplay/android-developer/answer/6112435 : "There is a US$25 one-time registration fee." Prepaid cards not accepted. Google "may require a valid government ID and a credit card, both issued under your legal name"; personal accounts must verify an Android device via the Play Console app.
- VERIFIED. https://support.google.com/googleplay/android-developer/answer/14151465 : personal accounts created after 13 Nov 2023 need "a minimum of 12 testers who have been opted in continuously for at least 14 days" before production.
- VERIFIED. https://support.google.com/googleplay/android-developer/answer/11926878 : "Starting August 31, 2026 ... New apps and app updates must target Android 16 (API level 36) or higher" (extension to 1 Nov 2026 was available, now past). The Expo SDK used must target API 36; check native/ app.json.
- VERIFIED (2026 fees). https://support.google.com/googleplay/android-developer/answer/112622 : new structure from 30 Jun 2026 (EEA, UK, US) and 30 Sep 2026 (Australia, Japan): subscriptions "10% + 5% billing fee", other transactions on new installs "20% + 5% billing fee". Remaining markets (including India) stay at "15%" on the first USD 1M, "30%" above, subscriptions "15%", "until updated fees roll out globally" (no date given). Irrelevant while the app is free, relevant if coins/pass are added.

## 3. Apple App Store Review Guidelines
Source for all: https://developer.apple.com/app-store/review/guidelines/ (read to section 5.5; 14 KB tail not read, but that tail is 5.5 onward and later sections).
- 1.2 VERIFIED: "Apps that enable users to create, generate, upload, share, or otherwise contribute content ... This includes social media, user-generated content platforms, and AI content creation apps." Required: filtering, a report mechanism with timely responses, ability to block abusive users, "Published contact information". Our app only plays owner-made episodes; users generate nothing, so 1.2 most likely does not bite (my reading, a reviewer may differ). Cheap insurance: published contact and a report/feedback link.
- 1.2.1 creator content and 1.2.1(a) age mechanism: not applicable (no creators).
- No rule on labelling AI-generated video found. The guidelines never use "generative AI"; only "AI content creation apps" (1.2) and "third-party AI" (5.1.2(i): disclose and get explicit permission before sharing personal data with third-party AI; not relevant while we send no data).
- 4.2 VERIFIED: "Your app should include features, content, and UI that elevate it beyond a repackaged website ... If your app is not particularly useful, unique, or 'app-like,' it doesn't belong on the App Store." A player-only wrapper is the risk; native video, offline-ready progress, haptics etc. help. Rejection risk is real, not quantifiable.
- 5.1.1(v) VERIFIED: "If your app doesn't include significant account-based features, let people use it without a login. If your app supports account creation, you must also offer account deletion within the app." Consistent with deferring accounts.
- 2.3.6 VERIFIED: "Answer the age rating questions in App Store Connect honestly". Rating tiers 4+, 9+, 13+, 16+, 18+, Unrated (not publishable) per https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions . Questionnaire has no AI-specific question on the part I read (page truncated; UNVERIFIED for the live form). Violence, mature/suggestive themes drive the tier.
- Privacy labels VERIFIED: https://developer.apple.com/app-store/app-privacy-details/ : "Data that is processed only on device is not 'collected' and does not need to be disclosed". The developer must answer the questionnaire in App Store Connect, including third-party SDKs. Privacy policy link required (5.1.1(i), seen via the guideline text; the page I got summarised it, so exact wording UNVERIFIED).

## 4. Google Play policies
- AI-generated content VERIFIED: https://support.google.com/googleplay/android-developer/answer/13985936 : covers AI chatbots and "AI-generated images or videos created from text, image, or voice prompts"; apps must prevent Restricted Content and offer "in-app user reporting or flagging features". No labelling rule on this page. Scope is apps that generate content with AI; ours ships pre-made clips, so likely light touch (my reading).
- Data safety VERIFIED: https://support.google.com/googleplay/android-developer/answer/10787469 : "All developers that have an app published on Google Play must complete the Data safety form"; no-data apps still fill it in and give a privacy policy link; data only "processed locally on the user's device and not sent off device" need not be disclosed.
- Content rating: https://support.google.com/googleplay/android-developer/answer/9859455 says fill in the questionnaire or the app is "Unrated" and "may be removed". IARC is not named on the page I read: UNVERIFIED that IARC runs it (commonly stated, not read).
- Play Billing requirement text: UNVERIFIED (not read).

## 5. Growth-clip labelling
- YouTube VERIFIED: https://support.google.com/youtube/answer/14328491 : disclose realistic content that "Generates a realistic scene that didn't actually occur"; exempt: non-realistic content and minor edits. "Disclosing AI content alone won't limit a video's audience or impact its eligibility to earn money." Repeat non-disclosure: "penalties ... including removal of content or suspension from the YouTube Partner Program." Realistic AI actors in a drama are a realistic scene: disclose.
- TikTok UNVERIFIED (official page returned 503 earlier; a search summary of https://support.tiktok.com/en/using-tiktok/creating-videos/ai-generated-content says creators must label realistic AI images, audio and video, with a "Creator label" or hashtag, and auto-labels via C2PA). Read it yourself before posting.
- Instagram/Meta UNVERIFIED (official page 404; Meta help URL via search only). Search summary: a "Label as made with AI" toggle, "AI info" auto-label, possible penalties, and from 2026 an "AI-generated profile" tag for accounts whose persona is AI (TechCrunch 2026-08-31, secondary). Our brand account is not an AI persona, but check.
- Practical: tick the AI toggle on every platform, keep the burned-in AI label; costs nothing.

## 6. Model licences (texts read)
- FLUX.1-schnell: https://huggingface.co/black-forest-labs/FLUX.1-schnell card header "License: apache-2.0"; "can be used for personal, scientific, and commercial purposes". Out-of-scope list (unlawful use, exploiting minors, harmful falsehoods, harassment, non-consensual nudity, large-scale disinformation). Gated behind a login and data-sharing click-through; the click-through text itself was NOT readable. VERIFIED for the licence field, UNVERIFIED for the gate terms. No attribution requirement beyond Apache-2.0 NOTICE if redistributing the weights.
- Wan 2.2: https://github.com/Wan-Video/Wan2.2 README : "The models in this repository are licensed under the Apache 2.0 License"; authors "claim no rights over the your generated contents"; "You are fully accountable for your use"; no unlawful use, harm, misinformation, targeting vulnerable groups. VERIFIED for README. The LICENSE.txt and the HF weights page were not re-read this pass (earlier pass read LICENSE.txt per LICENSES.md).
- Kokoro-82M: https://huggingface.co/hexgrad/Kokoro-82M : "With Apache-licensed weights, Kokoro can be deployed anywhere from production environments to personal projects"; deployed in "commercial APIs". Trained on permissive data; two CC BY sets (Koniwa under 1 h CC BY 3.0; SIWIS under 11 h CC BY 4.0). The card sets no attribution duty for generated speech; whether CC BY on training data imposes any on outputs is a legal question. VERIFIED text, open legal point.
- espeak-ng / phonemizer-fork (GPL) and FFmpeg (GPL build): not re-checked this pass; LICENSES.md notes stand (generation pipeline private, no redistribution). The Apache outputs are not made GPL by using GPL tools (general reading, not legal advice).
- Gap: model licences do not settle copyright ownership of outputs or likeness resemblance.

## 7. Video delivery
Real sizes (ls -l app/media): ep1.mp4 9,180,571 B; ep2.mp4 4,724,843 B; ep3.mp4 4,025,957 B; 3 episodes = 17.9 MB, mean 6.0 MB. The earlier 15 MB/episode assumption was 2.5x too high. Assume 8 episodes x 6.0 MB = 48 MB per viewer who watches all (range 35 MB if like ep2/3, 73 MB if like ep1). 1,000 viewers = 48 GB/mo; 10,000 = 480 GB/mo. Total library stored about 0.05 GB. Assumes no caching or partial viewing (an upper bound). Episode duration assumed 1.5 min for Stream.

| Host (source, read 2026-11-29) | Terms | 1,000 viewers | 10,000 viewers |
|---|---|---|---|
| Cloudflare R2 (developers.cloudflare.com/r2/pricing/) | 10 GB free; "Egress: Free"; Class B $0.36/M, 10M free/mo | $0 | $0 (about 2M reads at ~20 range requests per episode, under the 10M free; overage $0.36/M) |
| Backblaze B2 (backblaze.com/cloud-storage/pricing) | 10 GB free; egress free to 3x stored (about 0.15 GB here), then $0.01/GB; Class B/C free | about $0.48 | about $4.80; $0 via partner CDN |
| Bunny CDN (bunny.net/pricing/cdn/) | $0.01/GB EU/NA, $0.03/GB Asia/Oceania, $0.005 Volume network, from $1/mo; 14-day trial | $1 min (EU/NA); about $1.44 (Asia) | about $4.80 (EU/NA); about $14.40 (Asia) |
| Firebase Hosting (firebase.google.com/pricing) | Spark 10 GB storage, 360 MB/day (about 10.8 GB/mo) transfer; Blaze $0.15/GB over | exceeds Spark; Blaze about $5.60 | Blaze about $70 |
| GitHub Pages (docs.github.com ... github-pages-limits) | 1 GB site, 100 GB/mo "soft" bandwidth; not "a free web-hosting service to run your online business" | inside soft limit; ToS risk grows with paywall | over soft limit |
| Cloudflare Pages (developers.cloudflare.com/pages/platform/limits/) | 25 MiB per file (largest 9.2 MB fits); no bandwidth figure on page | $0 | $0 |
| Cloudflare Stream (developers.cloudflare.com/stream/pricing/) | $5 per 1,000 min stored (prepaid), $1 per 1,000 min delivered | about $17 (12k min delivered + $5) | about $125 |

- Video permission: Cloudflare CDN terms (cloudflare.com/service-specific-terms-application-services/): paid services "(e.g., the Developer Platform, Images, and Stream) ... you must use in order to serve video and other large files via the CDN." R2 and Pages sit under the Developer Platform terms (cloudflare.com/service-specific-terms-developer-platform/), which I read: no video ban for R2, but "Cloudflare Stream and Cloudflare Images can be used to host or stream content" is phrased as unlike other products. So R2 video streaming is not clearly prohibited and not clearly blessed: UNVERIFIED in the sense that only Cloudflare (or a support ticket) can settle it. Pages free plan serving mp4 is the same grey area.
- Previous table errors to fix: Firebase "~$21 / ~$224" and B2 "~$1.5 / ~$15" came from the 15 MB x 10 assumption.
- Whether R2 needs a card on file to enable: UNVERIFIED (not on the pages read). Because the app has an owner-approved cost of Apple fee only, adding a card-backed account would need approval.

## What only a lawyer or the owner can settle
1. Whether Cloudflare R2/Pages free usage may serve video at scale (ask Cloudflare support; or choose B2 or Stream after owner approval).
2. Copyright ownership of AI-only video and any likeness resemblance (lawyer, owner's country).
3. Meaning of the Kokoro CC BY training data and the gated FLUX click-through terms for commercial use (owner reads and saves; lawyer if unsure).
4. Apple 4.2 and 1.2 treatment of this specific app (only App Review decides; submit with notes).
5. Which platform rules apply to the brand account (TikTok, Instagram pages unread); owner reads them.
6. Whether to pay $99 now (owner approved Apple fee only; the $25 Google fee, a card for any host, and later IAP cuts are not approved). Android sideloading is a $0 route (not on an official page I read).
7. Owner's legal entity, tax status, privacy-policy text, age rating answers (owner is responsible under 2.3.6).
8. Apple Video Partner Program: https://developer.apple.com/app-store/video-partner-program/ returned 404; UNVERIFIED, owner can search developer.apple.com.

## Changes to make
COSTS.md and RESEARCH_STORE_FEES.md (do separately, not edited here):
- Replace 15 MB/episode, 150 MB per viewer with measured 6.0 MB mean, 48 MB per viewer (8 eps). Recompute the table with the figures above.
- Mark the Expo Go claim as verified to docs.expo.dev with the exact quote; add the Apple Personal Team tension.
- Google fee: add the dates (30 Jun 2026 US/EEA/UK; 30 Sep 2026 AU/JP); state the rest of the world (India) is still 15/30, subs 15%.
- Add Google testing requirement (12 testers, 14 days) as verified, and target API 36 by 31 Aug 2026.
- AI labelling: YouTube verified quote; TikTok and Instagram remain UNVERIFIED (search summary only).
- Hosting: Cloudflare CDN video clause quoted; R2 B-class numbers verified ($0.36/M, 10M free); add Cloudflare Stream price; replace Firebase/B2/Bunny figures.
- Apple standard commission and Video Partner Program stay UNVERIFIED (Small Business page gives only 15%).
- Do not use the Stripe/Razorpay/Paddle numbers: not re-read in this pass (the app is free).
