# Micro-drama apps: UI, flows and what we should copy or avoid
Date: 2026-11-15. Method: three web searches (see Sources). Honest limits: no source gave a screen-by-screen teardown of ReelShort/DramaBox/GoodShort/ShortMax; I did NOT install or screen-record those apps. Sections marked [SUPPORTED] come from the cited pages; [COMMON PATTERN, UNVERIFIED] is general industry pattern from my own knowledge and should be checked by looking at the apps (owner can send screenshots). Most sources are vendors or low-quality aggregators: treat all numbers as directional.

## 1. Market facts [SUPPORTED, directional]
- Top apps by Q1 2026 revenue (Sensor Tower via press): DramaBox and ReelShort each ~$140M in-app revenue; then NetShort, Dramawave, GoodShort, ShortMax, FlickReels. Revenue figures differ across sources.
- Monetisation mix: ReelShort = coins + subscription; DramaBox = coins + ads + subscription; GoodShort = subscription + coins. Most apps run several models at once (weekly/monthly pass, per-episode unlock with coins, rewarded ads).
- Episodes ~60-120 s; series run to dozens or hundreds of episodes; cliffhangers drive unlocks; first 5-10 episodes free is a common founder-guide suggestion.
- UI borrows from mobile games: daily check-in rewards, limited-time discount pop-ups, VIP tiers, rewarded-ad coins.
- Vertical, edge-to-edge, swipeable player; success depends on reaching content within seconds, release cadence and frictionless unlock.

## 2. Typical screens [COMMON PATTERN, UNVERIFIED - confirm against the real apps]
1. Onboarding/splash with optional or deferred sign-in (guest first).
2. Home / "For you": big hero carousel, genre chips (Romance, Revenge, Thriller, CEO, Werewolf...), horizontal shelves (Trending, New, Continue watching, Because you watched), ranking lists.
3. Search with trending searches and genre filters.
4. Series detail: poster, synopsis, tags, episode count, "Watch now", episode grid (numbered tiles, lock icons on paid ones), add to My List.
5. Full-screen vertical player: swipe up = next episode, right-rail actions (like, add to list, share, episodes list), bottom progress bar, episode-select sheet, speed, captions, "Unlock" bottom sheet at the paywall.
6. Paywall sheet: coins cost for this episode, "Unlock with coins", "Watch an ad to unlock", weekly/monthly pass upsell, auto-unlock toggle.
7. Rewards / Earn tab: daily check-in streak, watch-ad tasks, invite friends, coin balance and history.
8. Store: coin bundles (bonus coins), subscription plans, limited-time offers.
9. My List / History / Profile: favourites, watch history, coins, settings, language, help.
10. Notifications for new episodes / series updates.

## 3. User flow [COMMON PATTERN, UNVERIFIED]
Open -> (guest) Home -> tap series -> auto-start episode 1 -> binge via swipe/auto-advance -> cliffhanger at the first paid episode -> unlock sheet (coins / ad / pass) -> purchase or ad -> continue -> push notification brings the user back for the next release. The paywall is placed at a peak cliffhanger.

## 4. Pain points users report [SUPPORTED, anecdotal reviews]
- Autoplay of the next episode silently spends coins.
- Coins expire after a period of inactivity.
- Already-watched episodes can cost coins again; progress resets after a purchase.
- Per-episode coin price not shown clearly before watching / balance visible only after.
Our principles already avoid these (demo paywall, no silent spend); keep them as explicit design rules for Stage 3: show the cost before unlocking, never spend on autoplay, never charge to rewatch, no expiring balances without clear notice.

## 5. Gap analysis: our native app today vs the pattern
| Area | Ours | Gap / recommendation | Priority |
|---|---|---|---|
| Catalog | 1 series, 3 playable episodes | Real catalogue and an 8-12 episode arc matter more than UI; Home needs shelves + genre chips only once there are 3+ series | Content first |
| Home | Hero, Continue watching, episode list | Good base. Add trailer-style autoplay hero or teaser clip; "New episode" badge | Medium |
| Search / Discover | none | Needed once catalogue grows; start with a simple search + genre filter | Later |
| Series detail | folded into Home (single series) | Needed for multi-series: poster, synopsis, tags, episode grid | With catalogue |
| Player | Glass dock, captions, auto-hide, swipe-up, Up-next card | Add right-rail like / My List / share and an episode-list sheet; keep the Up-next card (no silent spend) | Medium |
| Paywall | Weekly pass + coins, demo, no price | Show cost before unlock, add "watch an ad" only if ads are approved, keep equal-size "Maybe later" | After pricing decision |
| Rewards | none | Daily check-in is a retention loop but a dark-pattern risk; only with a clear, honest design | Decision needed |
| Store/Coins | none | Blocked on payments/store decisions (zero-cost rule) | Blocked |
| Library | Continue + unlocked | Add My List and History | Medium |
| Profile/Auth | Demo mock | Fine for Stage 1; real auth is Stage 2 | Later |
| Notifications | none | Strong retention lever (new episode); needs backend + APNs (Apple developer account) | Blocked |
| Visual style | Dark glass, red accent, brand door icon | Matches the genre (dark, cinematic); add poster-first, high-contrast, thumb-reach layout; keep captions on by default | Done |

## 6. Recommended next UI work (no paid services)
1. Player: right-rail (like, My List, share, episodes sheet) and an episode-select sheet.
2. Library: My List + History tabs.
3. Home: genre chips and shelves, prepared for multiple series; "New" badge.
4. Series detail screen (shared by Home/Library/Search).
5. Search with genre filter.
6. Design rules doc for money screens (cost shown first, no silent spend, no rewatch charge, honest expiry).
Items needing owner decisions: rewards/daily check-in, rewarded ads, coin expiry, subscription vs coins, notifications.

## Sources
- https://unstar.app/blog/reelshort-dramabox-shortmax-goodshort-flextv-short-drama-apps-ranked-2026
- https://filmustage.com/blog/short-drama-apps-compared-reelshort-vs-dramabox-in-2026/
- https://vodlix.com/blog/top-short-drama-platforms-and-how-they-monetize
- https://letsgetspatial.substack.com/p/dramabox-mobile-game-logic-microdramas
- https://spyro-soft.com/blog/media-and-entertainment/microdrama-monetisation-models-why-the-real-innovation-isnt-the-content-its-the-payment-stack
- https://maf.ad/en/blog/microdramas-rewarded-advertising/
- https://ppc.land/reelshort-beats-netflix-daily-time-with-short-drama-installs-up-913-in-latam/
- https://ca.trustpilot.com/review/reelshort.com
- https://apps.apple.com/us/app/id6445905219

## 7. Added 2026-11-15: observed on the official Apple App Store listings (viewed in the browser, no downloads)
Observed directly (apps.apple.com, US store, viewed 2026-11-15; ranks and counts change daily):
- DramaBox (STORYMATRIX): 4.8 stars, 897K ratings, 18+ age rating, #11 Entertainment, 205 MB, 15+ languages, free with in-app purchases. Store screenshots show: a top tab strip "Popular / New / Rankings / Categories", a dense grid of portrait posters, and a player with LIVE-ACTION footage (a man with an umbrella, cinematic grade), burned-in caption at the bottom ("Luca, you have to trust me!") and small bookmark/episodes icons at the bottom-right. Marketing text: "Hub of Shorts"; the description claims ad-free streaming while the reviews below describe ads.
- ReelShort (NewLeaf): 4.7 stars, 528K ratings, 13+ age rating, #5 Entertainment, 166 MB, 21+ languages. Description: "one-minute" episodes, "exclusive vertical TV mini series", "new series added daily, hundreds of episodes each month", "Hollywood-quality", "the first ever interactive live action short movies". Store screenshots show big-title slides ("You've been replaced, first love", "Original premium scripts") over photographic LIVE-ACTION close-ups of actors, plus a poster grid with genre tags (#Crime Lord).
- Visual language of both: photographic human faces and close-ups, warm skin tones, dramatic one-line hooks as headline, dark UI with red/pink accents, poster-first browsing.
- User reviews on the DramaBox page (anecdotal, 2024): episodes cut to about one minute, ads longer than the episode, coins running out earlier than the stated price, wish for more free episodes, stories ending on cliffhangers.
NOT examined: I did not play any episode, install the apps or watch their videos, so I cannot judge their voice work or how much of any show is AI-assisted. Their own pages describe the content as live-action.
Implication: the visual gap to our demo is mostly a production-method gap (human actors, crews, real lighting, real voices, hundreds of episodes a month), not just a model-quality gap. Matching it with AI needs paid top-tier video models, real voice work and lip-sync, or a different style (illustrated, audio-first) - an owner decision.
