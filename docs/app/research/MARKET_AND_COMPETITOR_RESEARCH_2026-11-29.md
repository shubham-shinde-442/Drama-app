# Market and competitor research: micro-drama apps (ROOM 12)
Date: 2026-11-29. Author: research agent (product research lead role). Research only: nothing signed up for, downloaded or paid; no app code edited. Not legal or financial advice.

Reads first (not repeated here): CLAUDE.md, PRODUCTION_READINESS_PLAN.md, critics/CRITIC_PRODUCTION_READINESS.md, critics/UX_CRITIQUE_FREE_LAUNCH.md, RESEARCH_STORE_FEES.md, RESEARCH_POLICY_VERIFIED.md, PHASE_B_DESIGN.md. Store fees, IAP rules, hosting and model licences are covered there.

## 0. Labels and method

Labels used on every figure:
- **VERIFIED**: read on the primary or official page today (store listing, company newsroom, the analytics firm's own blog, government or law-firm text of a rule). Analytics-firm numbers are still *their estimates*, even when VERIFIED as "what they published".
- **UNVERIFIED**: secondary coverage, search-engine summary, vendor blog, user reviews, or a page that would not load.
- **FACT / OPINION**: section 11 onward separates evidence from my judgement. Anything not marked FACT in the recommendations is OPINION.

Caveats: pages were read through a summarising fetch tool (quotes are the tool's quotes). Store screenshots in section 10 were viewed directly in a browser on the public App Store web pages (US and India storefronts). They are marketing mock-ups and can differ from the live app. Mobbin (screenshot library) was tried first and needs a paid plan, so it was not used.

Keyword list used (search engine plus direct fetches): ReelShort, DramaBox, DramaBox Lite, ShortMax, GoodShort, FlexTV, MoboReels, My Drama / MyMuse / Holywater, DramaWave, FreeReels, DramaReels, NetShort, TopShort, PineDrama, Kuku TV, Story TV, Quick TV (QuickTV), Chai Shots, Bullet (ZEE), Reelies, Zupee Studios, Pocket TV, Dashverse / DashReels / Frameo; "micro drama app", "short drama app", "vertical drama", "microseries", "mini drama", "短剧", "AI短剧 漫剧", "duanju"; "Hindi micro drama", "regional language", "Meta Ormax micro drama"; "coins vs subscription", "rewarded ads unlock episode", "hybrid monetization IAA IAP", "weekly pass price"; "cliffhanger paywall", "UX teardown", "home screen tabs"; "short drama TikTok ads", "affiliate program", "YouTube Shorts series microdrama"; Trustpilot / reddit complaints; Sensor Tower, Appfigures, Apptopia, RevenueCat, Mintegral, Adjust; regulation: "NRTA micro drama", "MeitY synthetically generated information", "IT Rules 2021 publisher", "EU AI Act Article 50", "TikTok AI label", "Instagram AI-generated profile", "YouTube inauthentic content". Operators used: site:, quoted phrases, year terms 2025/2026, language variants (Chinese, Spanish source).

Sources: about 55 distinct URLs, listed inline and in section 15.

---

## 1. Executive summary (FACT unless marked)
1. The category is big and still growing, but the money is concentrated. Q1 2026 global in-app revenue was about $750M (+20% YoY) and downloads 850M+ (+140% YoY); India took 22% of global downloads (Sensor Tower, VERIFIED estimate). Top 10 apps take about 78% of store revenue; the long tail (~70% of apps) gets 1.5% (RevenueCat, VERIFIED estimate).
2. Growth is bought, not organic, for the leaders: 60-70% of installs were paid in 2024 (Sensor Tower), and some platforms reportedly spend up to 90% of budget on marketing (RevenueCat, UNVERIFIED claim inside a VERIFIED page). ROOM 12 has no ad budget, so it must use the channel where the category is *discovered*: 89% of Indian viewers discover micro-dramas in social feeds (Meta-Ormax, VERIFIED).
3. The best-documented complaint is billing, not content: ReelShort is 1.2/5 on Trustpilot (318 reviews, mostly charges after cancelling, VERIFIED), Story TV is 2.7 on the India App Store with trial-charge complaints (VERIFIED), while the same apps score 4.6-4.9 in stores.
4. AI-generated micro-drama is now mainstream, not fringe: over 90% of Chinese micro-dramas released Jan-Aug 2026 were AI-made (CGTN citing NRTA, VERIFIED secondary of official); Holywater says its AI app converts at 23.6% vs 23.9% for live action (company-reported, UNVERIFIED). In India 47% of viewers call AI micro-dramas creative, 38% prefer real actors, 6% would avoid them (Meta-Ormax, VERIFIED). But 99.88% of AI series in China never pass 100M views (Xataka, UNVERIFIED): volume is not a strategy.
5. The free distribution door just opened: YouTube Shorts "series" (seasons/episodes, sequential playback) launched for Partner Program creators in Sept-Oct 2026, microdrama views on YouTube passed 6.5B in H1 2026, and 40% of views came 30+ days after upload (YouTube blog, VERIFIED).
6. Labelling is now law in ROOM 12's likely markets: India's IT Amendment Rules 2026 (in force 20 Feb 2026) require prominent labels on synthetic audio-visual content for intermediaries (law-firm summary, UNVERIFIED gazette); EU AI Act Art. 50 deepfake disclosure applies from 2 Aug 2026 (law-firm summaries, UNVERIFIED primary). Instagram reportedly limits recommendations for undisclosed accounts whose identity is an AI-generated person (secondary, UNVERIFIED).
7. Biggest surprises: (a) a ReelShort home screen already uses a "Coming soon" shelf with dates and a **Remind Me** button, the exact pattern ROOM 12's "Soon" rows lack; (b) DramaWave/FreeReels are owned by Kunlun Tech (Skywork AI) and lose money (Skywork net loss 1.214B yuan H1 2026, Chinese press, UNVERIFIED); (c) India's paying user is worth about $15/yr vs $35 for OTT (Lumikai via Business Today, UNVERIFIED), so weekly $19.99-style pricing does not transfer.

---

## 2. Competitor table
Store data read 2026-11-29 on apps.apple.com (US unless marked IN). Ratings/prices change daily and vary by storefront.

| App | Owner / HQ | Main markets | Ep length | Free eps before paywall | Price points seen | Model | Notable UX | Store rating | Source (fetched 2026-11-29) |
|---|---|---|---|---|---|---|---|---|---|
| ReelShort | NewLeaf Publishing (seller on App Store, VERIFIED); group/parent not checked this session (UNVERIFIED) | US first, 22 languages | ~1 min | typical 9 of ~55 (GASP, UNVERIFIED) | US: subs $19.99; coin packs $4.99-$29.99 (VERIFIED). IN: weekly ₹599-₹799; one-time ₹99-₹499 (VERIFIED). GASP: 60 coins/ep, 500 coins $4.99, about $28 to finish a typical drama (UNVERIFIED) | coins + weekly VIP + rewarded tasks/ads | Coming soon shelf with Remind Me + free coupon 7 days before release; Rewards page with check-in streak and watch-time quests | US 4.7 (539K), 13+, #18 Entertainment (VERIFIED); IN 4.6 (16K); Trustpilot 1.2 (318) | apps.apple.com/us/app/reelshort/id1636235979 ; apps.apple.com/in/app/reelshort/id1636235979 ; ca.trustpilot.com/review/reelshort.com |
| DramaBox | STORYMATRIX PTE. LTD. (Singapore entity, VERIFIED; parent not checked) | Global, 16 languages | ~1-2 min | typical 9 (UNVERIFIED) | weekly $9.99-$29.99 listed (UNVERIFIED scrape); web membership weekly ₹520 first 3 weeks then ₹620, annual ₹5,100 (OyeLabs, UNVERIFIED) | coins + weekly membership + ads; AppGoblin estimates 64% ad revenue (UNVERIFIED) | 5 tabs Home / For You / Member / My List / Profile; Speed + Download in player; Following / History / Reminder Set | US 4.8 (910K), 18+, #30 (VERIFIED) | apps.apple.com/us/app/id6445905219 |
| DramaBox Lite | same | Global | same | n/a | Membership $3.99-$39.99, offers $3.99-$9.99 (Adapty, UNVERIFIED) | lighter/ad-led sibling app | separate free-leaning app (pattern: paid app + free app) | 4.8 (~13K) (UNVERIFIED) | adapty.io/paywall-library/dramabox-lite/ |
| ShortMax | SHORTTV LIMITED | Global, 20 languages | ~1-2 min | typical 10 (UNVERIFIED) | weekly subs ~$6-$10 (UNVERIFIED) | coins + VIP + ads | Tabs Home / Short / Rewards / My List / Profile; episode grid sheet in ranges 1-25/26-50; offline download; 7-day check-in | US 4.6 (183K), 18+, #75 (VERIFIED) | apps.apple.com/us/app/id6464002625 |
| GoodShort | Singapore New Reading Technology Pte. Ltd. | Global | ~1-2 min | typical 9 (UNVERIFIED) | not read | subs + coins (UNVERIFIED) | 4 tabs Discover / Shorts / My List / My; hero carousel; numbered rankings | US 4.9 (544K), 13+, #54 (VERIFIED) | apps.apple.com/us/app/id6448176203 |
| DramaWave (+ FreeReels) | Skywork AI PTE LTD = Kunlun Tech (China) | Global, 32 languages; FreeReels #1 downloads Q1 2026 (100M+) | ~1-2 min | not read | not read | DramaWave paid; FreeReels free ad-supported (AppGoblin est. 61% IAP / 39% ads, UNVERIFIED) | Player chips Audio / Subtitles / 1.0X / 720p; quality sheet 360-1080P (1080 VIP); rankings Daily/Weekly/Monthly/Annually; filter-chip Categories | US 4.9 (217K), 16+, #23 (VERIFIED) | apps.apple.com/us/app/id6670430706 ; sensortower.com/blog/state-of-short-drama-apps-2026-report |
| My Drama (+ MyMuse AI app) | Holy Water Limited (Holywater, Ukraine-founded); raised $22M Jan 2026; Fox invested | US/EU, 20 languages | ~1-2 min | not read | My Drama users report $8.49 advertised vs $25 charged (Trustpilot, UNVERIFIED) | subscription + coins; AI-only app MyMuse | 4 tabs Home / My list / Rewards / Me; autoplay muted hero; check-in streak with "Remind me" toggle and push/TikTok-follow bonuses | US 4.7 (56K), 16+, #145 (VERIFIED) | apps.apple.com/us/app/id6498713494 ; businesswire.com (Holywater $22M) |
| PineDrama | TikTok (ByteDance) | US, Brazil (some say Canada) | ~1 min | free at launch; ads added later (UNVERIFIED) | none at launch | free, engagement-first | uses TikTok account | not read | techcrunch.com/2026/01/16/tiktok-quietly-launches-a-micro-drama-app-called-pinedrama/ |
| Kuku TV | Kuku Technologies Ltd (Kuku FM, India) | India, 11 Indian languages in picker | ~2 min ("30 minutes of drama in 2-minute episodes") | not stated | IN: weekly ₹99/₹149, monthly ₹199, quarterly ₹499-₹699 (VERIFIED); launch: ₹399/qtr, ₹899/yr (UNVERIFIED) | subscription; separate "Kuku TV Free Drama" ad app (Meta playbook, UNVERIFIED) | Popular / New & Hot / Originals; carousel hero; Continue Watching; Genres tiles; language picker; offline download; celebrity cricketer in store art | IN 4.2 (38K), 16+, No. 83 (VERIFIED) | apps.apple.com/in/app/id6737497276 |
| Story TV | Greenhorn Wellness Pvt Ltd (Eloelo Group, India) | India, Hindi/Hinglish | ~1 min | not stated | IN: 3 months ₹599/₹699, 12 months ₹1,099 (VERIFIED) | subscription first (CEO), also ads and pay-per-ep (afaqs, UNVERIFIED) | daily 12 am releases; 2,000+ shows, ~150 new/month (Inc42, UNVERIFIED) | IN 2.7 (2.3K), 13+; reviews cite trial charges (VERIFIED) | apps.apple.com/in/app/id6746484263 |
| QuickTV | Mohalla Tech (ShareChat/Moj, India) | India, Tamil/Telugu/Bhojpuri/Marathi/Bengali | ~1-2 min | not stated | ~₹99/month market norm, ₹1 trials (UNVERIFIED) | subs + ads; ₹100 Cr AI content bet (UNVERIFIED) | PIN parental controls and content ratings (Dec 2025) | Play 3.98 (58K) (AppGoblin, UNVERIFIED) | appgoblin.info/apps/in.mohalla.quicktv ; technosports.co.in |
| Reelies | India startup | India, 18-24 | short | n/a | ₹10/day, ₹30/week, ₹60/month (UNVERIFIED) | low-price subs | | n/a | inc42.com/startups/how-reelies-is-serialising-reels-to-win-indias-ott-war |
| Zupee Studios | Zupee (India) | India | short | n/a | ₹2 per episode or ₹599/quarter (UNVERIFIED) | per-episode micro-payment + pass | | n/a | tribuneindia.com (Zupee Studios) |
| Bullet (ZEE) | ZEE + startup Bullet | India (inside ZEE5) | short | n/a | not found | "gamified, ad-supported subscription" (UNVERIFIED) | | n/a | storyboard18.com (ZEE x Bullet) |
| Chai Shots | Chai Bisket (India, Telugu) | Telugu | short | n/a | weighing monthly vs micro-payments (UNVERIFIED) | | | n/a | exchange4media.com |
| Pocket TV | Pocket FM | India | | | | **shut down** 2026 to focus on audio (Business Today, UNVERIFIED) | | | businesstoday.in/technology/news/story/pocket-fm-shuts-pocket-tv-539568-2026-06-28 |
| DashReels / ShortFree | Dashverse (India), AI-native studio Frameo | India + licensing to TikTok, ReelShort | | | | subs (DashReels) + ad-supported (ShortFree) | 10M MAU, 68% retention on AI content (company, UNVERIFIED) | | thewrap.com/media-platforms/tv/ai-generated-microdramas-could-be-the-future-of-mobile-entertainment/ |
| FlexTV, NetShort, MoboReels, TopShort | Yuder Pte (FlexTV, Singapore); others not confirmed | Global | | | FlexTV monthly VIP $49.99 (UNVERIFIED) | coins/ads | NetShort #3 downloads Q1 2026 (VERIFIED estimate) | not read | sensortower.com 2026 report; apps.apple.com/app/id1645515419 |

Pattern (FACT across rows): every leader is coins + subscription + ads; every big player now runs a **paid app and a free ad app** pair (DramaWave/FreeReels, DramaBox/DramaBox Lite, Kuku TV/Kuku TV Free Drama, DashReels/ShortFree). Age ratings run 13+ to 18+.

---

## 3. Market size and trends (ranges, all estimates)

| Metric | Value | Source | Status |
|---|---|---|---|
| Global IAP revenue Q1 2026 | ~$750M, +20% YoY | Sensor Tower blog | VERIFIED estimate |
| Global IAP revenue Q1 2025 | ~$700M (~4x YoY) | Sensor Tower 2025 report | VERIFIED estimate |
| Global IAP revenue 2025 full year | $2.98B, +115% | Marketing Dive citing Sensor Tower | UNVERIFIED (ambiguous scope) |
| Overseas (non-China) 2026 forecast | >$6B | DataEye via search summary | UNVERIFIED |
| "Microseries economy" outside China | $150B | Holywater + Owl & Co report via TheWrap | UNVERIFIED, company-sponsored, likely a broad "vertical video economy" figure; do not use for planning |
| Downloads Q1 2026 | 850M+, +140% YoY; SEA 32%, LatAm 23%, India 22% | Sensor Tower | VERIFIED estimate |
| Downloads H1 2026 | 1.45B, +95.5% YoY | Mintegral via Advanced Television / Tubefilter | UNVERIFIED (second source agrees: DataEye 1.441B) |
| Daily time in app | 25 min global (Apr 2026), SEA ~40 min; OTT ~35 min flat | Sensor Tower | VERIFIED estimate |
| ReelShort consumer spend 2025 | ~$1.2B gross, +119%; DramaBox $276M | Appfigures via TechCrunch | VERIFIED secondary (conflicts with Sensor Tower DramaBox ~$120M per quarter: different methods) |
| US share of shifting leaders | DramaReels download share 9% -> 27%; ReelShort DAU share 34% -> 21%; DramaBox IAP down ~40% in H1 2026 | Apptopia (1 Jul 2026) | VERIFIED estimate |
| Store revenue concentration | top 10 = 78%; long tail ~70% of apps = 1.5% | RevenueCat (28 Aug 2026) | VERIFIED estimate |
| China | >800M viewers; 2025 market >100B yuan; 430,000 dramas released Jan-Aug 2026; >90% AI-made | CGTN citing NRTA | VERIFIED secondary of official |
| India market | >$300M revenue 2025, 100M MAU, 17M payers, ARPPU ~$15/yr vs $35 OTT | Lumikai via Business Today | UNVERIFIED |
| India market (alt.) | ₹650 Cr, >50%/yr to 2028 (FICCI-EY); RedSeer ARR ~$125M (Sep 2025) -> ~$260M (Nov 2025) | Inc42; search summary | UNVERIFIED; ranges disagree by ~2x |
| India engagement | median 3.5 h/week, 7-8 sessions/day-ish, peak 8pm-midnight, 57% "ambient", ~90% solo | Meta-Ormax (n=2,000 + 50 IDIs, Nov 2025-Jan 2026) | VERIFIED |

Trends (FACT): growth shifting from US to SEA/LatAm/India; leaders' share eroding to newcomers; streamers copying (Disney+ "Verts" Mar 2026, Netflix "Clips" Apr 2026, Prime Video "Clips" May 2026, per Apptopia); YouTube and TikTok building native series formats; AI production now dominant in China and regulated there.

---

## 4. What users love and hate
Paraphrased; links are the evidence. Reviews are self-selected (Trustpilot notes ReelShort did not invite reviews).

Love (mostly from 4-5 star store reviews and reviewer roundups, UNVERIFIED as representative):
- Fast, addictive one-minute stories that fit a commute or break; viewers like that each episode ends on a hook (App Store listings, BGR roundup https://www.bgr.com/2273469/short-dramas-best-free-apps/).
- Free ways to watch: daily check-ins and watching ads let a patient user watch roughly 10 episodes a day free (DramaBox App Store review, via search summary, UNVERIFIED).
- Offline download, speed control, subtitles in many languages (feature claims on store pages, VERIFIED as claims).

Hate (strongest, repeated themes):
1. **Charges after cancelling / unclear weekly billing.** ReelShort Trustpilot 1.2/5: reviewers describe weekly $29.99 charges continuing for months after written cancellation, a "guest account" not linked to their Apple ID, and an ad that said $19.99 when $29.99 was charged (https://ca.trustpilot.com/review/reelshort.com, VERIFIED page). Story TV India 2.7/5 with trial-charge complaints (VERIFIED). My Drama: advertised $8.49 vs $25 charged (UNVERIFIED).
2. **Cost to finish a series.** £10 for 1,000 coins covered one 78-episode show at 58 coins/episode; about $40 to unlock one series (Trustpilot, UNVERIFIED). Typical drama gives 9 of ~55 episodes free (~16%) and costs ~$28 with coins, up to $120+ (GASP via geekvibesnation.com/cost-to-finish-short-drama/, UNVERIFIED).
3. **Lost coins/unlocks** after updates or reinstall; episodes re-locked after subscription ended (search summary + DramaBox review, UNVERIFIED).
4. **Ads longer than the episode**, ad load even on paid plans (Trustpilot ReelShort, Unstar blog, UNVERIFIED).
5. **Quality**: pulpy, formulaic scripts and acting; "dark patterns like mobile games" (TechCrunch 23 Jan 2026, https://techcrunch.com/2026/01/23/tiktok-like-microdramas-are-going-to-make-billions-this-year-even-though-they-kind-of-suck/, VERIFIED opinion piece). For AI: uncanny valley undermines emotion; experts say viewers will not pay for it (Xataka, UNVERIFIED).
6. Same drama has different free-episode counts on different apps (72 of 310 cross-listed titles) (GASP, UNVERIFIED), which reads as arbitrary.

Implication (OPINION): the one thing ROOM 12 can beat everyone on today, at $0, is **trust**: no tricks, clear "free" promise, no surprise billing.

---

## 5. Monetization: what works and what backfires

What works (by revenue, FACT from RevenueCat 28 Aug 2026, VERIFIED estimates on ~360 short-drama apps):
- Hybrid stacks: listings show IAP 93%, subscriptions 86%, ads 67%; apps with all three earn ~93% of category store revenue.
- Weekly plans are 88.5% of recurring revenue (vs 14.3% elsewhere); most common weekly price $9.99.
- 5.5% of installs pay within 35 days (vs 1.6%); $0.83 revenue per install in 14 days (vs $0.15).
- Mintegral H1 2026: hybrid 57.6%, ad-only 39.9%, pure IAP 2.5% of short-drama apps (metric undefined, UNVERIFIED); rewarded video eCPM 11.4x Android baseline (UNVERIFIED).
- India: free opening episodes then coins, subscriptions, watch-ad-to-continue, pay-per-episode, telco bundles (Business Today, UNVERIFIED). Among viewers who have paid, 32% would pay a small amount for the next episode and 31% slightly more for a full show (Meta playbook, 1 Oct 2026, UNVERIFIED secondary of Meta/Ormax).
- Paywall placement: after several free episodes at peak curiosity; in-app paywalls are content-personalised (RevenueCat).

What backfires:
- **Retention**: first-renewal 31.1% vs 44.3%; six-month retention 1.8% vs 8% (RevenueCat, VERIFIED estimate). The weekly model monetises a burst and churns.
- **Trust damage**: the billing complaints above; ReelShort 4.7 in store vs 1.2 on Trustpilot. FTC keeps suing subscription apps under ROSCA (e.g. Genesis Tech, June 2026, https://ftc.gov/news-events/news/press-releases/2026/06/ftc-sues-stop-sprawling-enterprise-operating-unlawful-subscription-schemes, VERIFIED) though none named a micro-drama app (no finding).
- **India price ceiling**: "subscriptions do not work as well" in India (Grant Thornton quoted by Inc42, UNVERIFIED); Pocket TV shut down; Kuku TV ~$50K and Story TV ~$40K in a month of store revenue (exchange4media citing Sensor Tower, UNVERIFIED). Downloads are not revenue.
- **China**: regulators ban algorithms designed to induce addiction or excessive spending (rule summaries, UNVERIFIED primary); Chinese AI series makers ~90% loss-making (UNVERIFIED).
- **Coins + pass together** add complexity (repo critic C-PR-8); Apple requires non-expiring coins and restore (RESEARCH_STORE_FEES).

---

## 6. Feature benchmarks vs ROOM 12 today
ROOM 12 today read from `app/index.html`, `app/app.js` (renderHome, player), `native/src/screens/{Root,Home,Player,EpisodesSheet,SeriesDetail,Browse}.tsx`, `app/data/catalog.json`.

| Feature | Leaders | ROOM 12 web (app/) | ROOM 12 native | Class |
|---|---|---|---|---|
| Home with hero + Continue Watching + episodes | all | hero + one CTA + episode list (series page, no app-level home) | hero, Continue, Shelves (auto-hidden) | must-have |
| Vertical full-screen player, captions | all | yes, CC toggle | yes | must-have |
| Swipe up = next episode, autoplay next | all (feed + "Watch Full") | Next button only | swipe-up + up-next countdown | must-have |
| Episode picker grid | ShortMax (5-col grid, ranges), DramaBox/DramaWave "Episodes" | none in player | EpisodesSheet | must-have |
| Right rail: like / My List / share / episodes | all (with counts) | like + My List | like, My List, share, episodes, report | must-have (counts are a differentiator; do NOT fake counts) |
| My List / History / Reminder | DramaBox Following/History/Reminder Set; others My List | Library button | Library tab | must-have |
| "Coming soon" + Remind Me | ReelShort shelf with dates; DramaBox Reminder Set | inert "Soon" rows | inert | must-have for a drip series |
| Playback speed | DramaBox, DramaWave (1.0X) | no | no | nice |
| Quality picker | DramaWave (360-1080P) | no | no | low for 6 MB files |
| Subtitle/audio language | DramaWave Audio/Subtitles; Kuku 11 languages | captions on/off only (VTT) | same | differentiator in India |
| Offline download | ShortMax, My Drama, Kuku, DramaBox | no (SW caches shell only) | no | differentiator; cheap for 6 MB eps |
| Search, genre chips, rankings | all | no | built, hidden at 1 series | not needed until 3+ series |
| Rewards / check-in / coins | ReelShort, ShortMax, My Drama, DramaBox | no | no | skip (OPINION) |
| Share with preview | most | no per-episode preview (hash routes) | share sheet (text) | must-have for organic growth |
| In-app report | required by Google for AI apps | mailto | mailto | done (placeholder address) |
| AI label | China mandatory; most Western apps none visible | badge + chip | badge | ROOM 12 ahead |
| Parental controls / age gate | QuickTV PIN (India first) | none | mock age sheet hidden | needed if 16+ in India (IT Rules) |

---

## 7. Growth playbooks used
- **Paid social UA** (dominant): cliffhanger mid-conflict ad creatives -> install; 68% of US micro-drama ad spend on social networks Jan-Sep 2025 (eMarketer, UNVERIFIED); DramaWave >20,000 creatives/day (AppGrowing, UNVERIFIED). Not available to ROOM 12 ($0).
- **Meta Reels optimisation** (India): Kuku TV Advantage+ 1.6x ROAS, 29% lower cost per subscription; static image added to Reels ad set: 38% lower CPC; creator-partnership ads +28% incremental subs for DramaTV (Meta playbook via t2online, UNVERIFIED). WhatsApp re-engagement named as a lever. Lesson for $0: **creator-style, not ad-style, clips**, and WhatsApp as a share channel.
- **Affiliate**: ReelShort and DramaBox run Awin affiliate programmes, US traffic only, 30-day cookie (ui.awin.com, UNVERIFIED terms). Not for ROOM 12 now.
- **Platform-native series**: YouTube Shorts series (seasons, sequential playback, members-only episodes revamp), YouTube tips: conflict in first 15 s, vertical framing, publish consistently, use comments to shape plot (https://blog.youtube/culture-and-trends/the-evolution-of-web-series-on-youtube-microdramas/, VERIFIED). TikTok Minis surfaces dramas from ShortMax and others; PineDrama standalone (TechCrunch, VERIFIED secondary). Shorts Series requires YouTube Partner Program (Tubefilter, UNVERIFIED).
- **Celebrity + language**: Kuku TV uses a cricket celebrity and an 11-language picker (store page, VERIFIED).
- **Release cadence**: ReelShort "Weekly New Dramas", Story TV daily at 12 am; ReelShort gives a free coupon 7 days before release to people who tap Remind Me (store screenshots, VERIFIED as marketing claim).

---

## 8. AI-generated content: who, reaction, labelling
Who (UNVERIFIED company claims unless marked): Holywater MyMuse (AI-only app; conversion 23.6% vs 23.9% live action; 9 in 10 paying AI viewers continue past 100 min); Dashverse/Frameo -> DashReels + ShortFree (100 -> 1,000 AI series/month target; ~$20-30K per hour of AI content vs $150K live action; 42-ep "Raftaar" ~₹10-12 lakh vs ₹80 lakh-1 crore); StoReel (China), Shortical (Israel), CandyJar/Ironblood (Inkitt), Kunlun's DramaWave/FreeReels (company calls it "AI short-drama platform"; H1 2026 revenue 1.535B yuan, +163%); ShareChat/Mohalla ₹100 Cr AI micro-drama bet; ZEE Bullet "AI-powered"; Pocket FM says AI tools cut timelines >90%. Sources: TheWrap (11 Jun and 23 Jul 2026), Business Today, Business Standard snippet, 36kr/eastmoney summaries.

Audience reaction:
- India: 47% creative/unique, 38% prefer real actors, 6% avoid entirely (Meta-Ormax, VERIFIED). Dashverse: Indian acceptance "crazy" high; US slower (TheWrap, UNVERIFIED).
- China: >90% of releases AI, but hit rate tiny: 96 of 60,000 Douyin AI series passed 100M views in 2025 (0.16%); best AI series ~1B views vs 4.4B for top live action (Xataka 11 Apr 2026, UNVERIFIED). Douyin H1 2026: 221,900 new AI 漫剧, 0.48% passed 100M, ~90% of companies loss-making (eastmoney summary, UNVERIFIED).
- Producers: AI suits effects-heavy genres (fantasy, action); live action wins on emotion (VML, UNVERIFIED). StoReel called its own early 2025 output "unwatchable" (TheWrap).

Platform labelling (for clips and the app):
- China: unified label, AI generation marks, likeness/voice authorisation rules; Administrative Measures in force 1 Sep 2026 (CGTN, Caixin, VERIFIED secondary).
- India: IT Amendment Rules 2026 notified 10 Feb, in force 20 Feb 2026; "synthetically generated information" must be prominently labelled (on-screen for visual), metadata where feasible, takedowns 36 h -> 3 h on actual knowledge; duties sit on intermediaries and significant social media intermediaries (Nishith Desai summary, UNVERIFIED gazette). ROOM 12 as a publisher of its own content is not obviously an "intermediary"; but the IT Rules 2021 Part III "publisher of online curated content" duties (self-classify U to A, parental locks for U/A 13+, grievance officer resident in India, self-regulatory body) may apply to an Indian OTT-like service (MIB background note, UNVERIFIED applicability to a tiny free service). Needs a lawyer.
- EU: AI Act Art. 50(4) deepfake disclosure from 2 Aug 2026; artistic/fictional works may disclose "in a way that does not hamper" enjoyment (Orrick, Morgan Lewis, UNVERIFIED primary).
- TikTok: creators must label realistic AI; auto-label via C2PA cannot be removed (official page 503 again today; search summary, UNVERIFIED). AI ads need labels from 21 Jul 2026 (UNVERIFIED).
- Instagram: per-post "AI info" label; separate "AI-generated profile" label for accounts whose identity is an AI-made person, undisclosed ones lose recommendation eligibility (Khaleej Times 1 Sep 2026, UNVERIFIED). A series brand account is probably not a persona account, but **do not run in-character accounts** for ROOM 12 characters without the label.
- YouTube: disclose realistic synthetic content (VERIFIED earlier, RESEARCH_POLICY_VERIFIED); "inauthentic content" (mass-produced, repetitive) is not monetisable since 15 Jul 2025 (TechCrunch 9 Jul 2025, VERIFIED secondary). A story series with original scripts is not that, but templated re-uploads would be.

---

## 9. India-specific opportunities (FACT then OPINION)
FACT: India is 22% of global downloads (Sensor Tower). 89% discover via social feeds; Hindi, English, then Tamil, Telugu, Kannada; romance, family drama, comedy lead; 8pm-midnight peak; ~90% solo; 57% ambient (Meta-Ormax). 60-75% of users from tier II/III cities (FICCI-EY via Inc42, UNVERIFIED). Low price points: ₹99/week (Kuku), ₹30/week (Reelies), ₹2/episode (Zupee), ₹1 trials (UNVERIFIED for non-store prices). Production cost ₹10-15 lakh per series live action (Inc42, UNVERIFIED) vs ROOM 12's $0 pipeline.
OPINION:
- ROOM 12's English thriller competes with a crowded US-style catalogue. A **Hindi/Hinglish caption track** (and later dubbed audio via Kokoro-class TTS where licences allow) is the cheapest way to enter the biggest download market. Captions are already a VTT file per episode.
- Web PWA fits India: Android-heavy (76% of category downloads are Android, RevenueCat), price-sensitive, data-conscious. 6 MB episodes are an advantage: say "about 6 MB per episode" on Home.
- WhatsApp sharing is a first-class channel in India (Meta playbook names WhatsApp re-engagement); a share button with a rich preview is worth more than a check-in system.
- Avoid subscriptions at launch; when charging, test a one-time low price for the whole season (Meta: 31% of payers would pay slightly more for a full show).

---

## 10. SCREEN-BY-SCREEN DESIGN TEARDOWN
Evidence: App Store web pages viewed 2026-11-29 in a browser (screenshots are the developers' own marketing mock-ups; live builds can differ). ReelShort (apps.apple.com/us/app/reelshort/id1636235979), DramaBox (/us/app/id6445905219), ShortMax (/us/app/id6464002625), GoodShort (/us/app/id6448176203), DramaWave (/us/app/id6670430706), My Drama (/us/app/id6498713494), Kuku TV (/in/app/id6737497276). Plus OyeLabs teardown (https://oyelabs.com/reelshort-vs-dramabox-what-keeps-users-watching/, updated 22 Jul 2026). "Seen" = visible in a store screenshot. "Inferred" = my reading, not seen.

### 10.1 Navigation bars (seen)
| App | Tabs, left to right | Notes |
|---|---|---|
| DramaBox | Home, For You, Member, My List, Profile | 5 icons + labels; Profile has a red dot badge |
| ShortMax | Home, Short, Rewards, My List, Profile | Rewards in the centre slot |
| GoodShort | Discover, Shorts, My List, My | 4 tabs |
| My Drama | Home, My list, Rewards, Me | 4 tabs; Rewards icon highlighted purple |
| Kuku TV | 5 icons (Home first; others not legible) | "New & Hot" chip floating above bar in one shot |
| ReelShort | not visible in the store shots | OyeLabs documents web nav: Home, Categories, Fandom, Brand (web) |
Pattern: Home first, a vertical feed second ("For You"/"Short(s)"), money/rewards in the middle, My List fourth, Profile/Me last. All dark theme.

### 10.2 Launch / onboarding (mostly UNVERIFIED)
- ReelShort: no sign-up; guest ID; optional banner offering 20 coins to sign in; wallet shows 0 with "Refill" (OyeLabs). First-play tooltip: swipe up or down to see more series.
- DramaBox: opens straight into content, "Most Trending" numbered list with fire icons and view counts (OyeLabs). Web shows a new-user 34% off offer.
- Inferred for all: no blocking onboarding; app opens on Home or directly into a playing feed; language picker on first run for Kuku TV (picker seen; first-run placement inferred).

### 10.3 HOME (top to bottom)
ReelShort (seen): search field with placeholder title ("Marriage before love") + gold "VIP" crown pill at right -> horizontal text tabs POPULAR / NEW / RANKING / CATEGORIES / A... (underline on active) -> on NEW: "Coming soon" heading, sub-line about a free daily coupon 7 days before release, a horizontal row of date-labelled columns (Nov 14th, 15th, 16th), each a 3:4 poster with a pink "Remind Me" bell button under it -> "New Release" shelf: 2-up large 3:4 posters with red "NEW" corner tag and view count (play icon + "23k") bottom right. Ranking tab: "TOP CHART" with large rank numerals 1-3 beside thumbnails, title, small tag chip. Badges seen: NEW, EXCLUSIVE (with logo), Trending (red, per OyeLabs). Colour: near-black background with deep red gradient; white bold sans titles.

DramaBox (seen): search bar + crown (VIP) + gift icon -> tabs Popular / New / Rankings / Categories / A... -> a "Following" row (posters with "Following" corner tag) -> "New Releases" shelf, 3-up 2:3 posters, corner tags "New"/"Following"/"Hot", view count overlay (e.g. 26.3M), title (2 lines) and genre tag under it ("Strong Heroine", "Dragon") -> "More Like Your Recent Watch" shelf. Theme: black with magenta/pink accents.

ShortMax (seen): search bar + diamond (VIP) + gift icons -> tabs Popular / VIP / Rankings / Categories / Marriage... -> 3-column grid of 3:4 posters with view count overlay ("662.2M"), title 2 lines, small coloured genre tag ("CEO", "Revenge", "Most Popular Top 3") -> "Must-See Dramas >" shelf. Theme: dark navy with orange accent.

GoodShort (seen): search + gift + VIP -> tabs Popular / Originals / Female / Romance / Ne... -> full-width hero carousel (single large poster with title art, dot pager) -> 3-up poster row with "Hot"/"Exclusive" tags. Rankings tab: sub-filters, numbered list rows (rank numeral over thumbnail, title, synopsis 2 lines, tag chips). Theme: black/red.

DramaWave (seen): search + gold "VIP" -> tabs POPULAR / ANIME / NEW / RANKING with a dropdown chevron -> dense 3-column grid of 2:3 posters, title under each (no counts) with EXCLUSIVE tag. Categories: rows of filter chips ("All", Female/Male; Contemporary/Urban/Fantasy; Romance/Family/Regret Arc; Wealthy Family/Counterattack/Mafia; Trending/Latest) then grid. Ranking: brand banner, segmented Daily / Weekly / Monthly / Annually, numbered list with tag chips.

My Drama (seen): full-bleed autoplaying hero (mute toggle at right) with the search bar overlaid on top, "EXCLUSIVE" badge, title, tags "Age Gap · Forbidden Love", white "Play" pill. Shelves below not shown. Theme: black with purple accent.

Kuku TV (seen): search "Search on Kuku" + mic -> tabs Popular / New & Hot / Originals -> centred carousel hero with side peeks and dot pager -> red-tinted "Continue Watching >" panel: 3-up posters with bookmark icon top-right, EP number and view count bottom -> elsewhere "Hottest Shows" list (poster, title, tag, rank number) -> "Genres" tab: 2-column image tiles (Crime, Horror, Drama, Thriller, Sports, Politics, Mystery, Mythology, Forbidden Love, Action, Romance, Hidden Talent, Supernatural, Period drama, Revenge, Reality, Family Drama, Sci-Fi). Theme: black with red curtain.

Common card spec (seen across apps): 2:3 or 3:4 portrait posters, 3 per row on phone, 8-12 px radius, title 2 lines max under the card, one coloured corner tag, optional view count overlay bottom-left. Typography: bold condensed or geometric sans; title art baked into posters.

### 10.4 For You / Shorts feed (seen)
Full-screen vertical video, swipe up/down between *series* (not episodes). GoodShort Shorts: right rail Star (1.7K), VIP gem, Heart (1.0K), "List"; bottom caption line and "Watch Full" button. DramaWave: series thumbnail + title + 2 tag chips + bookmark (3.4k) + Share, and a wide pill "Watch · All 62 Episodes >". DramaBox: cliffhanger caption above a "Watch Full Series" button with bookmark count (OyeLabs). Purpose: trailer feed that funnels into episode 1.

### 10.5 Player (seen)
- ReelShort: right rail Bookmark (128.8k), Heart (666.6k), "More" (...); bottom: series title with ">" (opens detail), 2 tag chips ("Love Triangle", "Female"), thin progress bar.
- DramaBox: top back arrow + "EP.5", "Speed" at top right; right rail Episodes, Share; bottom title ">", 2-line synopsis with "More", gold "Join membership" pill at left and "Download" at right.
- DramaWave: right rail Bookmark, list, Episodes, Download, Share; bottom chips Audio / Subtitles / 1.0X / 720p; quality sheet 360P-1080P with 1080P marked VIP.
- My Drama: right rail Heart (159K), My List, Episodes, More; bottom "Episode 12" + episode subtitle, scrubber with elapsed/total (0:19 / 0:58), pause button.
- Kuku TV: right rail Save, Episodes, More; bottom "Episode 7 / 2xx".
- Unlock prompt: not visible in store art. Described in reviews and TechCrunch as a pop-up at the cliffhanger offering coins or an ad (UNVERIFIED layout).

### 10.6 Episodes sheet (seen, ShortMax)
Bottom sheet over a dimmed poster: thumbnail + title + "Update to EP.51/EP.51" + genre line -> range tabs "1-25 | 26-50 | 51-51" -> 5-column grid of square number tiles; current episode orange with an equaliser icon; locked tiles (inferred) carry a lock glyph.

### 10.7 Rewards / check-in (seen)
- ReelShort: tabs "Reward | VIP Gems"; "Balance >" with coin total; card "Watch dramas and earn coins" (240 coins max) with 10-coin steps at 5/5/5/15/25 minutes and an orange "Quest coins" button; "Today's Benefits": Check-in (7-day streak, 375 coins) "Go"; Watch ads "Watch".
- ShortMax: "Rewards" balance; "Daily check-in" Day 1-7 (+3 ... +12); "Watch Ads, Earn Bonus" rows.
- My Drama: tabs REWARDS / PREMIUM; balance; "You're ahead of 76% of users"; streak counter with "Remind me" toggle; day cards +30/+40/gift; "Check in"; "New user benefits": partner, turn on push (+50), follow on TikTok (+50).

### 10.8 My List / Library (seen)
DramaBox: tabs Following / History / Reminder Set + edit icon; rows with poster, title, tag line, "EP.1 / EP.63". ReelShort (OyeLabs): Following, Earn Rewards, My List, Notifications on profile.

### 10.9 Series detail, Profile, Search
Series detail: reached via title ">" in the player (seen); content inferred: synopsis, tags, episode grid. Profile: guest ID, coin wallet + Refill/Top Up, VIP banner, Earn Rewards, history, settings (OyeLabs, UNVERIFIED). Search: persistent top bar on every Home with a trending title as placeholder (seen); Kuku adds voice search (seen).

### 10.10 Takeaways for ROOM 12 (OPINION)
1. Everyone opens on content and plays fast; no one opens on a single-series marketing page.
2. Home always starts with a hero and a way back into what you were watching.
3. The episode grid with numbered tiles is the universal navigator for long series.
4. "Coming soon + Remind Me + date" is the standard answer to a drip release.
5. Social proof counts are everywhere; ROOM 12 has no backend, so show none rather than fake ones.
6. Rewards/check-in exist to sell coins; with no coins, they are noise.

---

## 11. Proposed ROOM 12 screens (spec, OPINION)
Constraint: one real series today, no fake series, must scale to many. Owner's complaint: "no home screen; it directly shows the Room 12 series" (FACT: web `#home` is a series page: hero, CTA, episode list, Library button; native Home is the same idea plus tabs).

Naming: the app and the series are both "ROOM 12". Keep the app brand on the top bar small (logo), and show the series title only inside the hero. Later the app can rename without touching the series.

### 11.1 Home (both clients), top to bottom
1. **Top bar**: app logo left; right: Search icon (hidden until 3+ series; `Browse.tsx` already auto-hides), Profile/Settings icon on web.
2. **Hero "Now showing"** (16:9-to-4:5 crop of a key frame, or a 6-10 s muted loop of episode 1 if bandwidth allows): AI-generated chip, series title, one-line hook (tagline), meta line "Thriller · 8 episodes · about 1 min each · about 6 MB each", primary button (Play Episode 1 / Continue Episode 3 · 0:41 left / Watch again), secondary "+ My List". Exactly one hero: never a carousel with one item.
3. **Continue watching** row: only when progress exists; card = poster + "EP 3 / EP 8" + thin progress bar. Hidden for first-time viewers.
4. **Episodes** section: header "Episodes" + count; 5-column numbered tile grid (ShortMax pattern) on phones, current episode highlighted, watched tiles dimmed with a tick; tap = play. Above 25 episodes, add range tabs. Keep the thumbnail list as an alternative view only if the owner wants it.
5. **Next episode card** (replaces the three "Soon" rows): "Episode 4 arrives <date>" + "Remind me". At $0 without a backend: web = download an .ics calendar event (no data collected) or "Follow on YouTube/Instagram" link; native = local notification scheduled on device. If no date is set, show "More episodes are being made" and the follow link only.
6. **About this series** (collapsed by default): synopsis, characters (AI-generated, fictional), single canonical AI disclosure line, Report.
7. **Shelves** (only when the catalogue has 2+ series): "More series" row of 2:3 posters; at 3+: genre chips and Search appear (code exists in `Browse.tsx`). Rule: never render an empty or single-item shelf.
8. **Footer**: Terms, Privacy, free promise line, age note.

### 11.2 Tab bar
- Web: no tab bar for now; top-right icon to My List and Settings (one series does not justify tabs).
- Native: three tabs Home / My List / Profile (rename "Library" to "My List", the category's standard label). Add "For You" (trailer feed) only at 3+ series. Do not add Rewards or Member tabs before Gate B.

### 11.3 Player
Keep the current rail (like, My List, share, episodes, report), no counts. Add: Episodes sheet on web (grid), swipe-up next and up-next countdown on web (native has it), speed 1.0x/1.25x/1.5x (cheap), caption language choice when a second VTT exists. End of last released episode -> end card (UX critique #2) with Remind me + follow + Watch again.

### 11.4 Screens to change, ordered by impact
| # | Change | Web (app/) | Native (native/src/screens) | Effort |
|---|---|---|---|---|
| 1 | Home restructure per 11.1 (hero meta line, Continue row, episode grid, Next-episode card) | `index.html` `#home`, `app.js renderHome`, `style.css` | `Home.tsx`, `core/homeView` | M |
| 2 | Next-episode card + Remind me (.ics / local notification / follow link), remove inert Soon rows | `renderHome`, new small ics builder in `core/` | `Home.tsx`, `SeriesDetail.tsx` | S-M |
| 3 | End card at last released episode | `#endscreen` | `Player.tsx` end state | S |
| 4 | Episodes sheet in the web player; grid in native sheet | new sheet in `index.html`/`player.js` | `EpisodesSheet.tsx` (switch to number grid) | M |
| 5 | Swipe-up next + up-next countdown on web | `player.js` | done | M |
| 6 | Share with per-episode preview (static `/e/1.html` pages with OG tags, built by `scripts/build-web.mjs`) | build script + share button | share text includes URL | M |
| 7 | Caption language picker (Hindi/Hinglish VTT) | `player.js`, catalog schema | `Player.tsx` | M (content work is owner's) |
| 8 | Rename Library -> My List; trim Profile | n/a | `Root.tsx`, `tabs/Library.tsx`, `tabs/Profile.tsx` | S |
| 9 | Speed control | `player.js` | `Player.tsx` | S |
| 10 | Offline save of an episode (PWA cache on tap) | `sw.js` | later | M |

---

## 12. Risks (FACT-based, impact OPINION)
1. Discovery: leaders buy 60-70% of installs; organic-only may stall (high). Mitigation: YouTube Shorts series + Reels with links, measure.
2. Content volume: typical series ~55 episodes; ROOM 12 plans 8. Short seasons may read as "unfinished" (medium). Frame as a complete mini-season.
3. AI scepticism and "slop" association: 38% prefer real actors (India); YouTube demonetises inauthentic content; Instagram AI-persona rule (medium).
4. Regulation: India SGI labels and possibly IT Rules Part III publisher duties; EU Art. 50; China rules irrelevant unless distributing there (medium, lawyer needed).
5. Monetization later: India ARPPU ~$15/yr, subscriptions weak, Pocket TV shut down (high for revenue, low for a free launch).
6. Big platforms entering free (PineDrama, YouTube, Netflix/Prime/Disney "clips") raise the bar on free quality (medium).
7. Likeness: China and press note unauthorised face use in AI dramas; ROOM 12 rule "no real faces" must be checked per frame (low-medium).

---

## 13. TOP 15 recommendations for ROOM 12 ($0 budget), ranked
Effort S < 1 day agent work, M 1-3 days, L > 3 days or owner-heavy.

1. **Build the real Home (section 11.1) for one series.** Evidence: every leader opens on Home with hero + Continue + episodes (10.3); owner's own complaint; UX critique #2/#7. Effort M. Affects `app/index.html`, `app.js renderHome`, `native/src/screens/Home.tsx`, UX_CRITIQUE_FREE_LAUNCH.md.
2. **Replace "Soon" rows with a dated Next-episode card + Remind me** (.ics on web, local notification native, follow link). Evidence: ReelShort Coming-soon + Remind Me shelf, DramaBox Reminder Set, My Drama streak "Remind me" (10.3, 10.7). Effort S-M. Affects UX critique #4, catalog.json (release dates), Home/SeriesDetail.
3. **Finish 8 real episodes before any more app work, each with a conflict hook in the first 15 s and a cliffhanger in the last 5 s.** Evidence: YouTube's own microdrama tips; 99.9% of AI series reach nobody (volume does not win). Effort L (owner). Affects PRODUCTION_READINESS Gate A1, VIDEO_QUALITY_PLAN.md.
4. **Publish as a YouTube Shorts series and Reels/TikTok clips that link back** (full ep1-3 free on YouTube is acceptable). Evidence: 6.5B YouTube microdrama views H1 2026, 40% of views after 30 days, 89% feed-led discovery in India. Effort S per week (owner). Affects CLAUDE.md growth plan; needs YPP for "series" grouping (UNVERIFIED), playlists work without.
5. **Label AI everywhere, consistently, and never run in-character AI persona accounts unlabelled.** Evidence: India SGI rules, EU Art. 50, TikTok/YouTube rules, Instagram AI-profile reach limits (8). Effort S. Affects RESEARCH_POLICY_VERIFIED.md, copy.json `ai_*` (unify web/native, UX critique #9).
6. **Add a Hindi (or Hinglish) caption track and a caption-language picker.** Evidence: India 22% of global downloads; Hindi then English then Tamil/Telugu/Kannada; Kuku's 11-language picker; DramaWave Subtitles chip. Effort M (agent) + owner/translator review. Affects `pipeline/build.py` (.vtt), catalog schema, players.
7. **Per-episode share URLs with preview images** (static HTML per episode from the build script) and a share button on web. Evidence: growth = clips + WhatsApp (Meta playbook); critic C-PR-5. Effort M. Affects `scripts/build-web.mjs`, ADR-003 hash routing.
8. **Cookieless funnel counter before launch** (clip -> ep1 start -> finish -> ep3). Evidence: RevenueCat shows the category's weak point is retention; the critic's kill/pivot thresholds need data. Effort M, needs owner approval for any third party. Affects PRODUCTION_READINESS A6.
9. **Web episode grid sheet + swipe/auto-next with countdown (parity with native).** Evidence: universal player pattern (10.5, 10.6). Effort M. Affects `app/player.js`, `EpisodesSheet.tsx`.
10. **State the free promise on Home and keep it** ("Episodes released free stay free"). Evidence: billing distrust dominates reviews (Trustpilot 1.2, Story TV 2.7). Effort S. Affects FREE_LAUNCH_DESIGN.md, ADR-008, copy `home_free_line`.
11. **Lean into the size advantage: show "about 6 MB per episode" and allow saving an episode offline in the PWA.** Evidence: offline download is a headline feature for ShortMax, My Drama, Kuku, DramaBox; India data sensitivity (OPINION). Effort M. Affects `app/sw.js`, RESEARCH_POLICY_VERIFIED hosting math.
12. **When charging (Gate B), test one honest offer: a low one-time season unlock in India (₹-range) or per-episode micro-price, no auto-renew weekly.** Evidence: weekly = 88.5% of recurring revenue but 1.8% six-month retention; 31-32% of Indian payers prefer small/one-off payments; ₹2/ep and ₹30/week exist. Effort L later. Affects ADR-008, critic C-PR-8, RESEARCH_STORE_FEES.
13. **Do not build coins, rewards, check-ins or ad unlocks now.** Evidence: they exist to sell coins (10.7), drive "dark pattern" criticism (TechCrunch) and are banned as addiction-inducing in China. Effort S (a decision). Affects entitlements code (keep inert), PHASE_B_DESIGN non-goals.
14. **Genre and length tuning test after episode 8:** keep thriller, but try one romance/family-drama spin-off pilot if ep1 finish rate is low; keep episodes 60-120 s. Evidence: India genre leaders (Meta-Ormax); all leaders 1-2 min. Effort L (owner). Affects VIDEO_QUALITY_PLAN.md, kill/pivot criteria.
15. **Get a one-hour legal read on India IT Rules (SGI labelling, Part III publisher duties incl. grievance officer and age classification) before an India launch.** Evidence: section 8; QuickTV added PIN parental controls. Effort S (owner, may cost money: needs owner approval). Affects LEGAL_AND_STORE_DRAFTS.md, PRODUCTION_READINESS Gate A3.

---

## 14. Facts vs opinion summary
- FACT (sourced): sections 2, 3, 4 (themes, with status), 5 (figures), 8 (figures and rules, with status), 10.1-10.9 ("seen" items).
- OPINION: 1 item 7 framing, 4 "implication", 9 OPINION list, 10.10, 11, 12 impact levels, 13 rankings and effort.
- Not verified at all: gazette text of India's 2026 IT amendment; EU AI Act primary text; TikTok and Instagram help pages (failed to load); Story TV/QuickTV/Bullet/Chai Shots prices; any live in-app screen (only store marketing shots).

## 15. Sources (accessed 2026-11-29)
Market/data: https://sensortower.com/blog/state-of-short-drama-apps-2026-report ; https://sensortower.com/blog/state-of-short-drama-apps-2025 ; https://sensortower.com/blog/short-drama-redefines-mobile-entertainment-and-challenges-games ; https://apptopia.com/en/insights/microdrama-apps-scaling-not-hurting-netflix/ ; https://www.revenuecat.com/blog/growth/short-drama-mobile-acquisition-monetization ; https://www.advanced-television.com/2026/08/18/report-short-drama-app-downloads-surge-95-5/ ; https://www.tubefilter.com/2026/08/25/microdrama-apps-download-numbers-ad-density-2026/amp/ ; https://www.marketingdive.com/news/microdrama-apps-stand-on-mobile-heres-what-the-numbers-say/812610 ; https://www.emarketer.com/content/microdramas-bank-on-social-ads-drive-growth ; https://techcrunch.com/2026/01/23/tiktok-like-microdramas-are-going-to-make-billions-this-year-even-though-they-kind-of-suck/ ; https://appfigures.com/resources/insights/short-drama-apps-trend
India: https://about.fb.com/news/2026/03/social-feeds-are-powering-indias-micro-drama-boom-meta-ormax-report/ ; https://www.businesstoday.in/technology/news/story/are-micro-dramas-the-next-big-thing-in-india-47-find-ai-generated-content-creative-says-report-521234-2026-03-18 ; https://t2online.in/tech/tech-news/meta-micro-drama-playbook-maps-viewer-segments-and-paths-to-monetisation/2008384 ; https://inc42.com/features/indias-microdrama-boom-is-here-but-can-the-unit-economics-work/ ; https://businesstoday.in/trending/entertainment/story/can-india-monetise-microdramas-as-the-market-booms-but-profitability-remains-elusive-539568-2026-06-28 ; https://www.exchange4media.com/digital-news/microdrama-apps-break-into-indias-top-streaming-giants-whats-changing-in-ott-153391.html ; https://technosports.co.in/kuku-tv-vs-quick-tv-which-microdrama-app/ ; https://inc42.com/startups/how-reelies-is-serialising-reels-to-win-indias-ott-war ; https://www.tribuneindia.com/news/business/zupee-studios-microdramas-capturing-indias-pulse-one-episode-at-a-time ; https://www.afaqs.com/news/mktg/story-tv-to-monetise-dopamine-by-marrying-reels-ott-in-micro-dramas-10615332 ; https://appgoblin.info/apps/in.mohalla.quicktv ; https://www.storyboard18.com/amp/digital/zee-partners-with-bullet-to-launch-indias-first-micro-drama-app-69462.htm ; https://www.businesstoday.in/technology/news/story/pocket-fm-shuts-pocket-tv-539568-2026-06-28
Stores (viewed): https://apps.apple.com/us/app/reelshort/id1636235979 ; https://apps.apple.com/in/app/reelshort/id1636235979 ; https://apps.apple.com/us/app/id6445905219 ; https://apps.apple.com/us/app/id6464002625 ; https://apps.apple.com/us/app/id6448176203 ; https://apps.apple.com/us/app/id6670430706 ; https://apps.apple.com/us/app/id6498713494 ; https://apps.apple.com/in/app/id6737497276 ; https://apps.apple.com/in/app/id6746484263 ; https://adapty.io/paywall-library/dramabox-lite/
Reviews/UX: https://ca.trustpilot.com/review/reelshort.com ; https://geekvibesnation.com/cost-to-finish-short-drama/ ; https://oyelabs.com/reelshort-vs-dramabox-what-keeps-users-watching/ ; https://unstar.app/blog/is-dramabox-legit-safe-short-drama-app-reviews-2026 ; https://www.bgr.com/2273469/short-dramas-best-free-apps/
AI: https://www.thewrap.com/media-platforms/tv/ai-generated-microdramas-could-be-the-future-of-mobile-entertainment/ ; https://www.thewrap.com/industry-news/industry-trends/microseries-economy-report-2026-ai-verticals/ ; https://www.xataka.com/streaming/china-se-producen-470-series-hechas-ia-al-dia-99-9-ellas-no-llega-a-nadie ; https://news.cgtn.com/news/2026-09-17/AI-made-micro-dramas-exceed-90-China-steps-up-oversight-1Qw8j9D2ibe/share_amp.html ; https://www.caixinglobal.com/2026-06-25/china-proposes-new-rules-for-booming-micro-drama-industry-102457641.html ; https://wap.eastmoney.com/a/202608123839434510.html ; https://www.businesswire.com/news/home/20260115700998/en/ ; https://www.axios.com/2026/01/15/holywater-microdrama-app-funding ; https://appgrowing.net/blog/en/dramawave/ ; https://www.36kr.com/p/3780458645418504
Platforms/growth: https://blog.youtube/culture-and-trends/the-evolution-of-web-series-on-youtube-microdramas/ ; https://www.tubefilter.com/2026/09/24/made-on-youtube-shorts-series-microdramas/amp/ ; https://socialmediatoday.com/news/youtube-adds-microdrama-subscriptions/872982 ; https://techcrunch.com/2026/01/16/tiktok-quietly-launches-a-micro-drama-app-called-pinedrama/ ; https://ui.awin.com/merchant-profile/130213 ; https://techcrunch.com/2025/07/09/youtube-prepares-crackdown-on-mass-produced-and-repetitive-videos-as-concern-over-ai-slop-grows
Regulation/labels: https://www.nishithdesai.com/research-and-articles/hotline/technology-law-analysis/deepfakes-disclosure-and-due-diligence-unpacking-indias-sgi-amendments-15532 ; https://www.barandbench.com/news/law-policy/centre-amends-it-rules-to-regulate-ai-generated-content-takedown-timelines-reduced ; https://mib.gov.in/sites/default/files/2024-02/Background%20Note%20%20IT%28Intermidiary%20Guidelines%20and%20%20Digital%20Media%20Ethics%20Code%29%20Rules%2C%202021%20%20_0.pdf ; https://www.orrick.com/en/insights/2026/08/eu-ai-act-transparency-obligations-for-ai-generated-content-article-50 ; https://www.morganlewis.com/blogs/sourcingatmorganlewis/2026/08/eu-ai-acts-transparency-rules-what-went-into-effect-on-2-august ; https://support.tiktok.com/en/using-tiktok/creating-videos/ai-generated-content (503) ; https://www.khaleejtimes.com/business/tech/instagram-ai-generated-profile-label-reach-restrictions ; https://ftc.gov/news-events/news/press-releases/2026/06/ftc-sues-stop-sprawling-enterprise-operating-unlawful-subscription-schemes
