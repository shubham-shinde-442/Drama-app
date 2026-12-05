# Canvas board titles and notes (free mode)
Source: https://claude.ai/artifact/Ke6GQGWqeqAHGTdJNrjZQ7 (exported 2026-12-05). E-* (accounts) and F-*/Rewards/Home-money (money-on) are out of scope.

- Main.dc.html: 01 Home · Popular (free mode)
- Home-money.dc.html: 02 Home · Popular (money-on, annotated)
- New.dc.html: 03 New · Coming soon + Remind me
- Ranking.dc.html: 04 Ranking
- Categories.dc.html: 05 Categories
- Search.dc.html: 06 Search
- ForYou.dc.html: 07 For You feed
- Player.dc.html: 08 Player with right rail (captions on)
- Episodes-sheet.dc.html: 09 Episodes sheet (numbered grid)
- Series-detail.dc.html: 10 Series detail
- Rewards.dc.html: 11 Rewards (money-on only)
- My-list.dc.html: 12 My List
- Me.dc.html: 13 Me / Profile
- Home-many.dc.html: 14 Home with many series (illustrative)
- Spec.dc.html: Spec board
- A-splash.dc.html: A1 Splash
- A-firstrun.dc.html: A2 First run (optional picks)
- A-loaderror.dc.html: A3 Offline / first-load error
- A-skeleton.dc.html: A4 Home loading skeleton
- B-homefirst.dc.html: B1 Home, first-time viewer
- B-genre.dc.html: B2 Categories > Thriller list
- B-searchrecent.dc.html: B3 Search empty + recent
- B-searchnone.dc.html: B4 Search no results
- B-detailsoon.dc.html: B5 Series detail, coming soon only
- C-playing.dc.html: C1 Player playing (clean)
- C-paused.dc.html: C2 Player paused, controls
- C-buffering.dc.html: C3 Player buffering
- C-error.dc.html: C4 Playback error + Retry
- C-upnext.dc.html: C5 Up-next countdown
- C-endcard.dc.html: C6 End of last released episode
- C-eprange.dc.html: C7 Episodes sheet, range tabs (illustrative 60 eps)
- C-report.dc.html: C8 Report sheet
- C-share.dc.html: C9 Share sheet
- C-speedcc.dc.html: C10 Speed + captions picker
- D-listempty.dc.html: D1 My List empty
- D-liked.dc.html: D2 Liked
- D-history.dc.html: D3 History
- D-settings.dc.html: D4 Settings: captions, language, motion
- D-privacy.dc.html: D5 Privacy
- D-terms.dc.html: D6 Terms
- D-about.dc.html: D7 About AI content
- D-reset.dc.html: D8 Reset sheet
- E-signin.dc.html: E1 Sign in
- E-code.dc.html: E2 Enter code
- E-me.dc.html: E3 Me, signed in
- E-sync.dc.html: E4 Sync status + clock notice
- E-merge.dc.html: E5 First sign-in merge + Undo
- E-delconfirm.dc.html: E6 Delete account: confirm
- E-delreauth.dc.html: E7 Delete account: re-auth
- E-deldone.dc.html: E8 Delete account: done
- E-delpartial.dc.html: E9 Delete account: partial failure
- F-unlock.dc.html: F1 Unlock prompt at cliffhanger
- F-vip.dc.html: F2 VIP / season pass offer
- F-coins.dc.html: F3 Coin store
- F-success.dc.html: F4 Purchase success
- F-fail.dc.html: F5 Purchase failed
- G-webhome.dc.html: G1 Web Home, desktop 1440
- G-webplayer.dc.html: G2 Web Player, desktop 1440
- G-weblibrary.dc.html: G3 Web Library sheet, desktop
- G-tabhome.dc.html: G4 Tablet Home 834
- G-tabplayer.dc.html: G5 Tablet Player 834
- H-components.dc.html: H1 Components and states
- H-a11y.dc.html: H2 Accessibility and motion
- TabBar.dc.html: Component: TabBar (free / money-on)
- Logos.dc.html: Logo: L3 · DramaClips (chosen)

## note lead
LEAD CONSTRAINTS (apply to every artboard)

1. Real data only. Every card shows real catalog data: one series (ROOM 12, Thriller), 6 episodes, 3 out now (Too Late, Say Your Side, The Key), 3 coming soon. No invented titles, view counts, likes or ranks. With one series, each shelf shows one honest card. Board 14 is the only many-series view and uses grey blocks labelled "future series".

2. The app launches FREE. VIP crown, gift icon, Rewards tab, coin balance and unlock prompts are drawn on board 02 / 09 / 11 / 13 with a dashed gold outline and a tag "hidden while monetization is off". Boards 01, 03-10, 12-13 show the free-mode top bar and 4-tab bar.

3. Every image and video is AI-generated and fictional. The "AI-generated" chip stays on every poster-led surface (hero, player, feed, detail).

4. Accessibility: 44 pt minimum targets, text contrast AA (4.5:1), labels on every icon button, Dynamic Type headroom (no fixed-height text boxes; 2-line titles, rows grow).

## note brand
APP NAME vs ROOM 12
ROOM 12 is ONE series (a drama), not the app. The app is DramaClips (chosen 2026-12-05, logo L3: pink C with a gold play arrow). Every app-brand spot (top bar, Me, splash) shows the DramaClips logo. ROOM 12 appears only as a series: posters, hero, cards, detail, player.
The door-and-key mark in native/src/components/brand was drawn for ROOM 12; it can become the series' title art or be retired.

OPEN QUESTION for the owner: App name + logo?

## note decisions
DECISIONS NEEDED (owner)

1. DONE 2026-12-05: DramaClips + logo L3. Still to do: trademark, app-store and domain checks.
2. Synopsis for ROOM 12: 2-3 lines ([SYNOPSIS] on detail).
3. Release dates for episodes 4-6 ([DATE] on New, detail, end card).
4. With one series: keep or hide the Ranking tab, "Trending" / "Hot", and the For You tab?
5. Money-on values: free episode count (catalog says 2), coin prices, pass price and length, check-in rewards. All [placeholders].
6. Payment provider and any ad provider: CLAUDE.md says ask before adding any paid service.
7. Report fallback email address ([REPORT EMAIL]).
8. Follow link for the end card: which social account, if any ([FOLLOW LINK]).
9. Languages offered at first run (only English captions exist today).

## note n01
01 HOME, FREE MODE
- Top bar: DramaClips logo + full search field. No crown, no gift.
- Text tabs Popular / New / Ranking / Categories, 44 pt tall, underline on active.
- Hero carousel = the 3 real episode key arts (EP 1-3), dot pager 1 of 3. Swipe or tap dots (dots have a 44 pt hit area).
- Shelves Trending and New releases: one real card each. "Hot" is an owner-set flag, never computed from fake numbers.
- No view counts anywhere (no backend data).
- Tab bar free mode: Home / For You / My List / Me (Rewards removed, not disabled).

## note n02
02 HOME, MONEY-ON (future)
Gold dashed outlines = hidden while monetization is off.
M1 VIP crown -> VIP page.
M2 Gift -> Rewards / check-in.
M3 Rewards tab in the centre slot (5 tabs).
M4 "Free EP 1-2" line on the hero (catalog freeEpisodes = 2).
M5 Lock badge on cards past the free episodes.
Turning money on needs a payment provider: owner must approve (CLAUDE.md rule).

## note n03
03 NEW
- Coming soon row = real catalog episodes 4, 5, 6. Dates are [DATE] placeholders: the catalog has no release dates yet. No date set -> show "Date to be announced".
- Remind me (no backend): native = local notification on device; web = download .ics calendar file. Nothing collected. Toggled state: "Reminder set" + check.
- New releases: the 3 real episodes, newest first, NEW tag on EP 3.

## note n04
04 RANKING
- Ranks need real watch data. Today there is one series, so the chart shows ROOM 12 as #1 with no score, plus an honest note.
- Daily / Weekly / Monthly segmented control is drawn but disabled until data exists (open question: hide the tab until 3+ series?).
- Episode chart inside a series is a real alternative: ordered by episode number, not by popularity.

## note n05
05 CATEGORIES
- Filter chips come from catalog genres only: All, Thriller. More chips appear as series are added (no empty genres).
- Chips are 44 pt tall, selected state = filled + check icon (not colour alone).
- Grid is 3-up 2:3 posters, same card as Home.

## note n06
06 SEARCH
- Example query "key" matches real data: episode 3 "The Key".
- Matches are highlighted with weight + underline, not colour alone.
- No "trending searches" list: there is no search data. Recent searches are stored on the device only, with Clear.
- Field has a label for screen readers; Cancel is a 44 pt text button.

## note n07
07 FOR YOU
- Full-screen vertical feed; with one series it cycles the 3 real episodes as trailers, then an end card.
- Right rail: Like, My List, Episodes, Share. Labels, no counts.
- "Watch from Episode 1" pill funnels into the player.
- AI chip top-left stays visible over video.
- Text over video sits on a scrim (contrast checked against the brightest frame).

## note n08
08 PLAYER (captions on)
- Top: Back, "EP 2 · Say Your Side", speed 1.0x.
- Right rail (44 pt each): Like, My List, Episodes, Share, Captions, More (Report lives in More).
- Captions are a viewer preference, drawn from the real .vtt line.
- Bottom: series title > (opens detail), genre chip, AI chip, scrubber with real times (0:19 / 1:09).
- Money-on only: gold "Unlock" pill at a cliffhanger. Hidden while monetization is off.

## note n09
09 EPISODES SHEET
- 5-column numbered tiles, 60 x 60 pt.
- States use shape + text, not colour alone: watched = tick, playing = bars icon + pink fill, available = plain, coming soon = dashed + "Soon".
- Range tabs appear only above 25 episodes (see C7).
- Inset strip shows the money-on tile (lock): hidden while monetization is off.
- Sheet: drag handle + Close button (44 pt); focus moves into the sheet.

## note n10
10 SERIES DETAIL
- Reached from the title > in the player, a card, or the hero.
- Synopsis is a [SYNOPSIS] placeholder: the catalog has only the tagline. Owner to write 2-3 lines.
- Canonical AI disclosure line from copy.json.
- Next-episode card with Remind me. Report link at the bottom.

## note n11
11 REWARDS (MONEY-ON ONLY)
The whole tab is hidden while monetization is off.
- Every number is a [placeholder]: no coin values have been decided.
- No "you're ahead of 76% of users" style claims, no fake streak pressure.
- "Watch an ad" needs an ad provider = a third-party service: owner must approve first.
- Daily check-in tiles: day number + state icon, not colour alone.

## note n12
12 MY LIST
- Segments: Following / History / Reminders (44 pt).
- Row: real poster, title, genre, "EP 2 of 6" + progress bar (progress shown is an example state for this device).
- Edit button enables remove. Empty state for first-time viewers (see D1).
- Stored on the device (sync is optional, later).

## note n13
13 ME / PROFILE (free mode)
- Guest on this device, no account needed. Free promise line under the name.
- Wallet / coins / VIP rows are drawn as one collapsed gold dashed block: hidden while monetization is off.
- Preferences: captions, playback speed, language, reminders.
- About: AI content, Terms, Privacy, Report a problem, Reset data on this device.

## note n14
14 MANY SERIES (ILLUSTRATIVE)
- Shows how Home scales. Only ROOM 12 is real.
- Every other block is neutral grey and labelled "future series". No invented names, art, tags or numbers.
- An "Illustrative" badge is drawn on the screen so a screenshot cannot be mistaken for a real catalog.

## note nspec
SPEC
Colours are Style B (Drama pop), chosen 2026-12-05; app/tokens.css and native/src/theme/tokens.ts still hold the old red and need updating. Gold #ffc94d is reserved for money-on UI so it is easy to find and remove. Blue #8fd0ff banners mark Phase B accounts UI.
The mock uses Outfit (headings) + DM Sans (text); the app should use the system font (SF Pro / Roboto) so Dynamic Type works. Full component sheet: H1. Accessibility and motion: H2.

## note nA
A · LAUNCH
- Splash: DramaClips logo only, under 1 s, no animation when Reduce Motion is on.
- First run is skippable and non-blocking: one optional sheet over Home (language, captions). "Start watching" and "Skip" both go straight to Home. No sign-up.
- Load error: offline or catalog failed. Try again + plain reason. If episodes were saved offline, offer them.
- Skeleton: same layout as Home, static grey blocks (no shimmer when Reduce Motion is on), screen reader announces "Loading".

## note nB
B · DISCOVERY STATES
- First-time Home: no Continue row, no My List badge, hero says "Play Episode 1".
- Genre list: rows instead of grid, real data only.
- Search: empty field shows recent (device only) + Browse genres; no results shows the query, tips, and Browse.
- Detail with only coming-soon episodes: the illustrative case of a future series (grey art, "future series" label), Remind me as main action. Never invented titles.

## note nC
C · WATCHING
- C1 clean playback hides all chrome after 3 s; tap shows it. C2 paused = controls + rail.
- C3 buffering: spinner (static ring with Reduce Motion) + "Loading video" for VoiceOver.
- C4 error: plain reason + Retry + Back to episodes (copy.json strings).
- C5 up-next: 5 s countdown, Cancel always visible; no auto-play when Reduce Motion or VoiceOver is on (shows "Play next" button only).
- C6 end of last released episode: Remind me / Follow / Watch again. No paywall.
- C7 range tabs for long series: illustrative 60-episode future series in grey.
- C8 report: 4 reasons; if the mail app is missing, show the address to copy.
- C9 share: system share sheet first; fallback copy link.
- C10 speed 0.75-1.5x and caption language.

## note nD
D · LIBRARY AND SETTINGS
- My List tabs: Following / Liked / History (Reminders moves into Settings > Reminders).
- Settings: captions on/off + size, language, reduce motion follows the system (note, not a toggle).
- Privacy / Terms are plain-language pages with the full legal text linked.
- About AI content uses the canonical disclosure from copy.json.
- Reset sheet: clears watch progress and preferences; the checkbox "Also clear my likes and My List" is OFF by default. Destructive button is red with a clear label.

## note nE
E · PHASE B ACCOUNTS
Hidden while accounts are off (launch is guest-only).
- Sign in: email code, Sign in with Apple, Google. Apple is required on iOS if Google is offered.
- Code: 6 digits, one-time-code autofill, resend after 30 s.
- Sync status shows last synced time; clock notice when device time is far off.
- First sign-in merge: device data + account data are combined, with Undo for [N] s.
- Delete: confirm (type DELETE not required; a clear button), re-auth, done, partial failure with retry. All [placeholders] for times.

## note nF
F · MONEY-ON
Hidden while monetization is off. All prices are [placeholders].
- Unlock prompt at a cliffhanger offers coins or pass; "Maybe later" is equal size, no countdown pressure.
- Pass offer shows exact length and renewal terms; no fake discount.
- Coin store: packs as [PRICE] / [N coins].
- Success and failure states say what was charged (or not).
- Needs a payment provider: owner approval required first.

## note nG
G · WEB
- Desktop 1440: top nav instead of a tab bar (Home, For You, My List, Me), shelves widen to 6-up, hero is 16:9 with the poster at left.
- Player stays 9:16 and centred; details panel at right; rail becomes a row under the video.
- Library opens as a side sheet (web has no tab bar today).
- Tablet 834: 4-up shelves, tab bar kept, player centred with side panels.
- Keyboard: Space play/pause, arrows seek, C captions, Esc closes sheets; visible focus rings.

## note nH
H · SPEC
- H1: every component with default / pressed / focus / disabled states.
- H2: focus order on Home and Player, labels, target sizes, contrast values, motion and Reduce Motion alternatives.
- TabBar is a shared component (free and money-on variants).

## note n_logo
LOGO: L3 + DramaClips chosen 2026-12-05 (hand-drawn SVG, $0).

Not checked yet: trademark, app store and domain for "DramaClips". Before final use: convert the wordmark to outlines, make a one-colour version for light backgrounds (gold is weak on white), export app-icon sizes and favicon.
