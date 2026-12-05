# DramaClips free-mode screen spec (build + QA)

Status: COMPLETE for review (UX team, 2026-12-05). Owner answers to section 6 may change marked DEFAULT items.
Source: 48 boards in `docs/app/design/canvas/*.dc.html` (+ `canvas/NOTES.md`). Out of scope: E-*, F-*, Rewards, Home-money (not exported, monetization and accounts off).
Locked owner decisions: Drama pop tokens (`app/tokens.css`), minimal text, app name DramaClips, Outfit + DM Sans, monetization off, accounts off, AI-generated label always visible on poster-led surfaces, no invented numbers.

How to read: each screen uses its board file name (without `.dc.html`) as its id. "MUST" lines under **Acceptance** are QA test cases. Strings in `"quotes"` are copied verbatim from the board.

## 0. Board inventory (48 files, all covered)

| Group | Boards | Kind |
|---|---|---|
| Home (tab) | Main, B-homefirst, A-skeleton, New, Ranking, Categories, B-genre, Home-many | Main/B-homefirst/A-skeleton/Home-many = states of **Home > Popular**; New, Ranking, Categories = Home sub-tabs; B-genre = pushed list |
| Search | Search, B-searchrecent, B-searchnone | 3 states of **Search** (results / empty field / no results) |
| For You (tab) | ForYou | 1 screen |
| Player | Player, C-playing, C-paused, C-buffering, C-error, C-upnext, C-endcard | 7 states of **Player** |
| Player sheets | Episodes-sheet, C-eprange, C-report, C-share, C-speedcc | Episodes-sheet + C-eprange = 1 sheet (C-eprange = >25 episodes state) |
| Series | Series-detail, B-detailsoon | 2 states of **Series detail** (has released episodes / coming soon only) |
| My List (tab) | My-list, D-listempty, D-liked, D-history | 1 screen with 3 segments; D-listempty = empty state |
| Me (tab) | Me, D-settings, D-about, D-privacy, D-terms, D-reset | Me + 4 pushed pages + 1 sheet |
| Launch | A-splash, A-firstrun, A-loaderror | A-firstrun = sheet over Home; A-loaderror = app-level error |
| Large screens | G-webhome, G-webplayer, G-weblibrary, G-tabhome, G-tabplayer | Layout variants (section 4), not separate screens |
| Reference | TabBar, Spec, H-components, H-a11y | Component and rule boards, not screens |

Canvas-only content that is **never shipped**: the words "future series", "Illustrative", "future series · key art", "[future series]", grey placeholder blocks (Home-many, B-detailsoon, C-eprange), the money-on gold "Unlock EP 3" pill on Player, and the Rewards tab variant of TabBar.

## 1. Navigation map

### 1.1 Global
- **Tab bar** (phone, tablet): `Home` · `For You` · `My List` · `Me`, in that order. 4 tabs only (Rewards is removed, not disabled). Shown on: Home (all sub-tabs), Search, For You, My List, Me. Hidden on: Player (all states), Series detail, B-genre, D-* pushed pages, splash, load error. Active tab = filled pink icon + bold label + `aria-current="page"` (not colour alone). Each tab target ≥ 44 × 49 pt.
- **Web desktop (≥ 1024 px)**: no tab bar; top nav `Home` · `For You` · `My List` in the header, plus Search field and a `Me` icon button (`aria-label="Me and settings"`). My List opens as a side sheet (G-weblibrary). See section 4.
- **Re-tapping the active tab** pops any pushed screens of that tab, then scrolls to top. It keeps the current Home sub-tab. DEFAULT.
- **Back**: every pushed screen has a 44 pt Back button top-left. System back (Android back, browser Back, iOS edge swipe) does the same. Esc closes the top sheet (web, hardware keyboard).

### 1.2 Home sub-tabs
`nav aria-label="Home sections"`: `Popular` (default) · `New` · `Ranking` · `Categories`. Each 44 pt tall, active = underline + weight 800 + `aria-current="page"`. Switching sub-tab keeps the header and tab bar; it does not add a history entry on web (replace). Ranking visibility: see Q4.

### 1.3 Screen map

| Screen (id) | Reached from | Leaves to |
|---|---|---|
| A-splash | App cold start | Home (A-skeleton while catalog loads) or A-loaderror |
| A-firstrun (sheet over Home) | First launch only, after Home renders | Home (Start watching / Skip) |
| A-loaderror | Catalog load fails with nothing cached | Try again -> A-skeleton -> Home |
| Home > Popular (Main; B-homefirst; A-skeleton; Home-many) | Tab Home, app start | Search, Player, Series detail, sub-tabs, tabs |
| Home > New | Sub-tab New; "See all" on a New releases shelf | Player (release row), reminder toggle in place |
| Home > Ranking | Sub-tab Ranking | Series detail (chart row), Player (episode row) |
| Home > Categories | Sub-tab Categories; "Browse categories" links | Series detail (card), B-genre (genre tile) |
| B-genre | Genre tile (Categories), recent "thriller" (Search), "See all" on owner shelf (DEFAULT, Home-many) | Back -> previous; Series detail; Categories ("Browse all categories") |
| Search (+ B-searchrecent, B-searchnone) | Search field on any Home sub-tab; `/` key on web | Cancel -> previous Home sub-tab; Player (episode result); Series detail (series result); B-genre (genre); Categories |
| ForYou | Tab For You | Player ("Watch from Episode 1"), Series detail (series card), Episodes sheet, Share |
| Series detail (Series-detail; B-detailsoon) | Poster card anywhere, hero title, series title link in Player / For You, My List row | Back -> previous; Player (CTA or tile); Share; Report sheet |
| Player (Player, C-playing, C-paused, C-buffering, C-error, C-upnext, C-endcard) | Hero Play, episode rows/tiles, Continue buttons, search episode result, For You pill | Back -> the screen it was opened from; Series detail (series title); sheets |
| Episodes sheet (Episodes-sheet, C-eprange) | Rail Episodes (Player, For You); C-error "Back to episodes" | Tile -> Player that episode; Close -> Player |
| C-speedcc (sheet) | Player speed button; D-settings "Caption language" / "Default speed" | Close |
| C-share (sheet, fallback only) | Rail Share, Series detail Share, when no system share | Close |
| C-report (sheet) | Rail More, C-error "Report this problem", Series detail "Report a problem", Me "Report a problem", D-about link | Mail app, or Close |
| My List (My-list, D-listempty, D-liked, D-history) | Tab My List | Series detail (Following row), Player (Continue, Liked row, History row), Home ("Browse series") |
| Me | Tab Me | D-settings, D-about, D-terms, D-privacy, C-report, D-reset |
| D-settings / D-about / D-terms / D-privacy | Me rows; web library sheet links | Back to Me |
| D-reset (sheet over Me) | Me "Reset data on this device" | Reset or Cancel -> Me |

### 1.4 States of one screen (implement as one component with a state)
- **Player**: `playing-chrome-visible` (Player) · `playing-chrome-hidden` (C-playing) · `paused` (C-paused) · `buffering` (C-buffering) · `error` (C-error) · `up-next` (C-upnext) · `caught-up` (C-endcard).
- **Search**: `empty-field` (B-searchrecent) · `results` (Search) · `no-results` (B-searchnone).
- **Home > Popular**: `loading` (A-skeleton) · `first-time` (B-homefirst) · `returning` (Main) · `many-series` (Home-many layout rules).
- **Series detail**: `released` (Series-detail) · `coming-soon-only` (B-detailsoon).
- **Episodes sheet**: `≤ 25 episodes` (Episodes-sheet) · `> 25 episodes` (C-eprange, range tabs).
- **My List**: segment `Following` (My-list / D-listempty when empty) · `Liked` (D-liked) · `History` (D-history).

## 2. Screens

Shared rules for every screen (apply unless a screen says otherwise):
- **Targets** ≥ 44 × 44 pt (tab bar 44 × 49, slide dots 44 × 28 hit area with 0 gap). **Focus ring** 3 px `#8fd0ff`, 2 px offset. **Pressed** one step darker; scale 0.97 only when Reduce Motion is off. **Disabled** `#2d2838` fill + `#ada6ba` text, never the only cue (H-components).
- **AI chip**: `"AI-generated"` (large surfaces) or `"AI"` (poster cards, bottom-left, always). Text on video/art sits on a scrim chip `rgba(0,0,0,.72)`. Cannot be dismissed or hidden by chrome auto-hide.
- **Poster card** 2:3, the whole card is one link; accessible name = series title (+ ", Hot" / ", New" when a tag shows). Corner tag top-left, one at a time. Title under it, 2 lines max, wraps at large text.
- **Sheets**: `role="dialog" aria-modal="true"`, labelled by the sheet title; drag handle + 44 pt Close; scrim `rgba(0,0,0,.66)`; focus moves to the title on open and returns to the opener on close; Esc / swipe down / scrim tap close; background inert.
- **Toasts**: `role="status"`, 4 s (8 s when it has an action such as "Undo"); never covers the tab bar.
- **Reduce Motion** (system setting; no in-app toggle): sheets cross-fade 150 ms instead of slide 250 ms; no hero auto-advance; no skeleton shimmer; no up-next countdown auto-play; card press = darker fill only; For You swipe = instant cut.
- **Uppercase section labels** ("RECENT", "TODAY", "CAPTIONS", "UP NEXT", "EPISODES", "SERIES", "BROWSE GENRES") are stored sentence case in copy and uppercased by CSS/style, so screen readers do not spell them.
- **Text size**: test at AX3 / 200 %. Titles wrap to 2 lines, shelves become 2-up, rows grow; no fixed-height text boxes.
- **Fonts**: Outfit for headings/logo, DM Sans for body, bundled (no runtime font requests). Map to platform text styles so Dynamic Type / font scale still applies (Spec board says system font; owner locked Outfit + DM Sans, so scale them).

### 2.1 A-splash
Purpose: brand moment while the app starts.
- Elements: DramaClips logo (`role="img"`, name "DramaClips"), line `"AI-generated fictional stories"`.
- States: single. Shown < 1 s; no animation with Reduce Motion. Native: system launch screen then this; web: none if the shell paints Home within 1 s (DEFAULT).
- Actions: none.
- Acceptance: MUST leave within 1 s of catalog ready; MUST show the AI line; MUST NOT animate when Reduce Motion is on.

### 2.2 A-firstrun (sheet over Home)
Purpose: optional one-time choices; never blocks watching.
- Elements: heading `"Welcome"`, line `"Free short dramas. No account needed."`, `"Language"` radio group (`"English"`, `[LANGUAGE 2]`), `"Captions"` switch (on), primary `"Start watching"`, text button `"Skip"`.
- States: shown once (first launch, `firstRunDone` false). With only English available the Language group is hidden (see 3.3).
- Actions: Start watching -> saves language + captions, sets `firstRunDone`, closes to Home. Skip -> sets `firstRunDone` only (captions stay on by default), closes to Home.
- A11y: dialog labelled by "Welcome"; focus on heading; radios `role="radio"` with `aria-checked`; switch `role="switch"` labelled "Captions"; Skip and Start both ≥ 44 pt.
- Acceptance: MUST appear only on first launch; MUST NOT ask for email, sign-up or permissions; both buttons MUST land on Home with the sheet gone; second launch MUST NOT show it; no "[LANGUAGE 2]" visible.

### 2.3 A-loaderror
Purpose: app could not load the catalog and nothing is cached.
- Elements: logo, `role="alert"` block: h1 `"We couldn’t load the app"`, line `"Check your connection."`, primary `"Try again"`.
- States: offline or fetch/parse/validation failure. If a cached catalog exists, Home is shown from cache instead (no error screen) (DEFAULT).
- Actions: Try again -> A-skeleton -> Home or back here.
- A11y: "Try again" has `aria-describedby` pointing at the heading + line; focus moves to it.
- Acceptance: MUST show with network blocked on first launch; Try again MUST retry without reload on native; no uncaught exception; exactly the strings above.

### 2.4 Home > Popular (Main; states B-homefirst, A-skeleton, Home-many)
Purpose: start watching in one tap; browse shelves.
- Elements top to bottom: header (logo `role="img"` "DramaClips"; search field link, `aria-label="Search series and episodes"`, visible `"Search"`); Home sub-tabs; [first-time only] tip; hero carousel (`section aria-label="Featured, slide 1 of 3"`, key art with descriptive alt, `"AI-generated"` chip, h1 series title, tagline (one line, truncates to 2 lines), meta `"Thriller · Free"`, primary CTA, secondary `"My List"` toggle); slide dots (`group aria-label="Featured slides"`, buttons `"Slide 1, episode 1, current"` / `"Slide 2, episode 2"`); [returning only] Continue watching shelf (DEFAULT, see Q10); owner shelves in catalog order (board: `"Trending"`); `"New releases"` shelf; tab bar.
- Hero CTA (rule from `homeTargetFor`): no progress -> `"Play Episode 1"`; progress on N -> `"Continue Episode N"`; series finished -> `"Watch again from Episode 1"`. The CTA opens the Player directly.
- States:
  - `loading` (A-skeleton): same layout, static grey blocks, `role="status"` text `"Loading"`; shimmer only without Reduce Motion.
  - `first-time` (B-homefirst): no Continue shelf, CTA "Play Episode 1", tip `role="note"` `"Swipe up for the next episode."` with `"Dismiss tip"` icon button; dismissed tip never returns. The tip shows once, only after A-firstrun closes.
  - `returning` (Main): Continue shelf when any progress exists.
  - `many-series` (Home-many): shelves scroll horizontally, `"See all"` link at shelf end-right when it overflows. Grey "future series" blocks are canvas-only.
  - empty catalog (0 series): hero and shelves hidden, one line `"No series yet."` (new key) (DEFAULT).
- New releases shelf (one series): released episodes, newest first (highest number when no dates), each card `"EP 3 · The Key"`, tag `"New"` only when its `releaseDate` is within 30 days (none today -> no tag). Tap -> Player that episode.
- Trending shelf: only if the owner created it in `shelves[]`; `"Hot"` tag only from `badges`. Today `shelves[]` is empty -> shelf hidden (see Q11).
- Hero: auto-advance every 6 s, pauses on touch/focus/hover; no auto-advance with Reduce Motion or VoiceOver/TalkBack.
- Focus order (H-a11y): 1 Search (logo skipped), 2 sub-tabs (arrow keys inside), 3–4 hero Play, My List, 5 dots, 6 shelf cards left to right, 7–9 tab bar.
- Acceptance: MUST show 1 hero slide per released episode (1 series) with real alt text; MUST show "AI-generated" on the hero on every slide; MUST NOT show any count other than catalog counts; empty shelves MUST NOT render; CTA text MUST follow the 3 rules; tip MUST NOT reappear after dismiss; skeleton MUST announce "Loading" once.

### 2.5 Home > New (New)
Purpose: what is coming and what just came out.
- Elements: header + sub-tabs; h2 `"Coming soon"`: one row per unreleased episode in episode order: date (`[DATE]` -> formatted date, or `"Date to be announced"`), series `"ROOM 12"`, `"EP 4"`, tag `"Coming soon"`, reminder toggle; h2 `"New releases"`: released episodes newest first, card poster + `"AI"` + `"EP 3 · The Key"` + `"ROOM 12"`, `"New"` tag (30-day rule); tab bar.
- Reminder toggle: off = `"Remind me"`, `aria-label="Remind me about episode 5"`, `aria-pressed="false"`; on = `"Reminder set"` + check icon, `aria-label="Reminder set for episode 4"`, `aria-pressed="true"`. Native: schedules a local notification at the release date (asks notification permission at first tap only). Web: downloads an `.ics` file when a date exists. No date: saves the reminder on device; the app shows a toast when the episode is out (see Q2).
- States: nothing coming soon -> section hidden; no releases -> section hidden; both empty -> `"No series yet."`.
- Acceptance: MUST list exactly the unreleased catalog episodes; missing date MUST read "Date to be announced"; toggle MUST persist across restart; nothing sent off device; reminder count on Me MUST match.

### 2.6 Home > Ranking (Ranking)
Purpose: owner-ordered chart; honest with one series.
- Elements: h2 `"Top chart"`; period control `"Daily"` / `"Weekly"` / `"Monthly"` (`group aria-label="Chart period, not available yet"`, disabled); chart rows: rank `"1"` (`aria-label="Rank 1"`), poster, `"AI"`, title, genre, tagline; h3 `"ROOM 12 episodes, in order"` with episode rows `"Episode 1 · Too Late"` …; tab bar.
- Data: rows only from `catalog.ranking[]` (owner). Episode list in episode-number order (never popularity).
- States: `ranking[]` empty -> sub-tab hidden (DEFAULT, Q4). Period control: hidden until real data exists (DEFAULT, Q4; board draws it disabled).
- Acceptance: MUST NOT show scores, views or computed ranks; rank numbers MUST match `ranking[]` order; episode rows MUST open the Player.

### 2.7 Home > Categories (Categories)
Purpose: filter series by genre.
- Elements: genre chips (`group aria-label="Genre"`: `"All"` + one per catalog genre, selected = filled + check icon + `aria-pressed="true"`); sort (`group aria-label="Sort"`, label `"Sort"`, `"Newest"` / `"A–Z"`); count `"1 series"` / `"N series"`; 3-up poster grid, meta `"Thriller · 6 eps"`; h2 `"Browse by genre"` tiles (`"Thriller"`, `"1 series"`) -> B-genre; tab bar.
- Rules: chips come from catalog genres only (no empty genres). Newest uses series `releaseDate`, else catalog order.
- Acceptance: chip selection MUST filter the grid in place and update the count; selection MUST be visible without colour (check icon); every chip ≥ 44 pt tall.

### 2.8 B-genre
Purpose: list of one genre (or one owner shelf, DEFAULT).
- Elements: Back (`"Back to categories"`), h1 genre name, sort button visible `"Newest"` (`aria-label="Sort: Newest. Change sort"`, cycles Newest / A–Z); rows: poster, `"AI"`, title, `"6 episodes"`, tagline, tag `"New episode"` (only when an episode was released in the last 30 days); link `"Browse all categories"`.
- Acceptance: rows only real catalog series of that genre; "New episode" tag MUST be absent when no release date qualifies (today: absent).

### 2.9 Search (states B-searchrecent, Search, B-searchnone)
Purpose: find a series, episode or genre.
- Elements: search field (visible label `"Search series and episodes"` for screen readers, placeholder `"Series, episodes or genres"`), `"Clear search"` icon button when non-empty, `"Cancel"` text button (44 pt) -> back to the previous screen; tab bar (Home current; hidden while the keyboard is up).
- `empty-field` (B-searchrecent): `"Recent"` (uppercased) + `"Clear"`; list of recent queries (device only), each with `"Remove key from recent"`; `"Browse genres"` with one chip per catalog genre -> B-genre. No recent -> only Browse genres.
- `results` (Search): status `"1 result for “key”"` / `"N results for “q”"`; `"Episodes"` section (poster, `"AI"`, episode title with the match in bold + underline, `"ROOM 12 · Thriller"`, `"New"` tag rule); `"Series"` section; a section with no matches is hidden. Recent-on-results block is dropped (DEFAULT; it duplicates the empty-field state; board shows `"RECENT ON THIS DEVICE"`).
- `no-results` (B-searchnone): status h1 `"No results for “romance”"`, link `"Browse categories"`.
- Matching: case-insensitive on series title, tags, genres AND episode titles (released episodes only). The current `search()` selector covers series only: extend.
- Saving: a query is added to recent when the viewer opens a result or submits (not on every keystroke). Max 10.
- A11y: result count in `role="status"` (polite, debounced 500 ms); highlight not colour alone; focus starts in the field.
- Acceptance: "key" MUST return Episode 3 "The Key"; "romance" MUST show the no-results state; recent list MUST survive restart and clear with Clear; Cancel MUST return focus to the Home search field.

### 2.10 ForYou
Purpose: full-screen vertical feed that funnels into the Player.
- Elements: video (episode video, starts muted on web per browser policy), `"AI-generated"` chip top-left, h1 `"For You"`, `"Mute"`/`"Unmute"` button; right rail (`group aria-label="Actions"`): `"Like"`, `"My List"` (toggles, `aria-pressed`), `"Episodes"` (-> Episodes sheet), `"Share"`; series card link (poster, `"ROOM 12"`, `"Thriller · Episode 3 · The Key"`, tagline) -> Series detail; pill `"Watch from Episode 1"` -> Player EP 1 (when the viewer has progress the pill follows the hero CTA rule, DEFAULT); tab bar.
- Feed content (one series): the released episodes in order; after the last, an end card (C-endcard content, no Back); swipe up past it loops to the first. With many series: one item per series, its next episode to watch (DEFAULT).
- Gesture alternatives (WCAG 2.5.7): swipe up/down AND screen-reader custom actions "Next video" / "Previous video", web ArrowUp/ArrowDown and PageUp/PageDown.
- Leaving the tab pauses and releases the video.
- Reduce Motion: instant cut between items.
- Acceptance: AI chip MUST stay visible on every item; text over video MUST sit on a scrim; rail shows labels and no counts; next/previous MUST work without a swipe.

### 2.11 Series detail (Series-detail; state B-detailsoon)
Purpose: everything about one series; start or resume.
- Elements top to bottom: key art (descriptive alt), Back, `"Share series"` icon button, chip `"AI-generated fictional series"` (`aiLabel`), h1 title, meta `"Thriller · 6 episodes · Free"`; primary CTA (hero rule: `"Play Episode 1"` / `"Continue Episode 2"` / `"Watch again from Episode 1"`); `"My List"` toggle (see 5.2 conflict on "In My List"); tagline; synopsis (`[SYNOPSIS]` -> hidden when missing); h2 `"Episodes"` + `"3 of 6 out"`; tile row (watched ✓ / in progress / available / coming soon dashed, `aria-label="Episode 1, watched"`, `"Episode 2, in progress"`, `"Episode 3"`, `"Episode 4, coming soon"`); next-episode card `"Episode 4 arrives"` + date or `"Date to be announced"` + Remind me toggle; link `"Report a problem"` -> C-report.
- `coming-soon-only` (B-detailsoon): meta `"[Genre] · Coming soon"`, card `"Episode 1 arrives"` + date, Remind me is the primary button, `"My List"` secondary, all tiles coming soon, no Play CTA. Key art missing -> neutral placeholder block with `"AI"` chip (no "future series" text).
- Coming-soon tiles: buttons that show toast `"This episode is coming soon."` (existing `toast_soon`), same in the Episodes sheet (DEFAULT; board uses non-focusable spans here and buttons in the sheet).
- Acceptance: synopsis MUST be absent while the catalog has none; counts MUST match the catalog; tiles MUST state status in their name; Report MUST open the report sheet for this series.

### 2.12 Player (states Player, C-playing, C-paused, C-buffering, C-error, C-upnext, C-endcard)
Purpose: watch one episode.
Elements (chrome visible, Player board): Back (44 pt, `aria-label="Back"`); h1 `"EP 2 · Say Your Side"` (accessible text "Episode 2, Say Your Side", the dot is visual only); speed button visible `"1.0x"`, `aria-label="Playback speed, 1.0 times"` -> C-speedcc; `"AI-generated"` chip; right rail (`group aria-label="Actions"`, 44 pt circles + 12 pt label, top to bottom): `"Like"` (toggle), `"My List"` (toggle), `"Episodes"` (-> Episodes sheet), `"Share"` (system share, fallback C-share), `"Captions"` (toggle, `aria-pressed` = captions on), `"More"` (`aria-label="More: report"`, opens C-report directly while Report is the only item, DEFAULT); caption line (from the .vtt, viewer setting, size from settings); bottom: series title link `"ROOM 12"` -> Series detail, genre chip `"Thriller"`, `"Episode 2 of 6"`, Play/Pause button (`"Pause"` / `"Play"`), seek slider (`role="slider" aria-label="Seek"`, valuetext "0:19 of 1:09"), time `"0:19 / 1:09"`.
- **Never shown in free mode**: the gold `"Unlock EP 3"` pill.
- `playing-chrome-hidden` (C-playing): after 3 s of playback with no input, chrome fades (opacity only, stays in the a11y tree and tab order). Visible: AI chip + thin progress bar (`role="progressbar" aria-label="Episode 2 progress"`). Full-screen `"Show controls"` button; any tap, key or focus shows chrome. Chrome never hides while a control has focus, while VoiceOver/TalkBack is on, or while paused.
- `paused` (C-paused): chrome + rail + centre controls `"Back 10 seconds"` (`"−10"`), `"Play"`, `"Forward 10 seconds"` (`"+10"`).
- `buffering` (C-buffering): h1 + AI chip stay; centre spinner (static ring with Reduce Motion) in a `role="status"` with text `"Loading video"` (visually hidden; board has the status but no text: add it); loaded bar `role="progressbar" aria-label="Loaded"`. Stalled > 10 s -> `error`.
- `error` (C-error): `role="alert"`, h2 `"This episode could not be played."`, primary `"Try again"` (focus moves here, `aria-describedby` = the h2), `"Back to episodes"` -> Episodes sheet, link `"Report this problem"` -> C-report.
- `up-next` (C-upnext): at the end of an episode when the next one is released and "Play next episode automatically" is on: card `"Up next"`, h2 `"Episode 3 · The Key"`, timer `"Starts in 5 s"` (announced once, not every second), `"Play now"`, `"Cancel"` (always visible). Cancel -> stays at the end frame in `paused`. With Reduce Motion, VoiceOver/TalkBack, or the setting off: no countdown, no auto-play; the card shows `"Play next"` (from H-a11y / G-webplayer) and `"Cancel"`.
- `caught-up` (C-endcard): end of the last released episode. Back (`"Back to Home"`), eyebrow `"ROOM 12 · Episode 3 of 6"`, h1 `"You’re all caught up"`, line `"Episode 4 ·"` + date (or `"Date to be announced"`), `"Remind me"` toggle, `"Watch again from Episode 1"`, AI chip. Whole series released and watched: eyebrow `"Episode 6 of 6"`, no next line, no Remind me (DEFAULT). No paywall, no Follow link until `[FOLLOW LINK]` exists (Q6).
- Keyboard (web + hardware keyboards): Space = play/pause when focus is not on a button; ArrowLeft/Right seek −/+5 s on the slider; C toggles captions only when the player has focus (A11Y A-1: no global single-key shortcuts); Esc closes sheets, then acts as Back.
- Focus order (H-a11y): 1 Back, 2 Speed, 3 Play/Pause (then −10, +10), 4–9 rail top to bottom, then series title, then Seek.
- Leaving the Player (any route) pauses and releases the video. Progress saved every 5 s, on pause, on hide.
- Acceptance: AI chip MUST be visible in all 7 states including chrome-hidden; Play/Pause name MUST reflect the action; chrome MUST NOT hide while focused or with a screen reader; up-next MUST NOT auto-play with Reduce Motion or a screen reader; error state MUST move focus to Try again; no "Unlock" UI anywhere.

### 2.13 Episodes sheet (Episodes-sheet; state C-eprange)
Purpose: jump to any episode.
- Elements: handle; poster; h2 `"ROOM 12"`; `"Thriller · 3 of 6 episodes out"`; `"AI-generated fictional series"`; Close (`aria-label="Close episodes"`); h3 `"Episodes 1–6"`; 5-column grid of 60 × 60 pt tiles; legend `"Watched"` · `"Playing"` · `"Coming soon"`.
- Tile states (shape + text, never colour alone): watched = ✓ mark, `"Episode 1, Too Late, watched"`; playing = pink fill + bars icon, `aria-current="true"`, `"Episode 2, Say Your Side, playing now"`; available = plain, `"Episode 3, The Key"`; coming soon = dashed + `"Soon"`, `"Episode 4, coming soon"` (toast on tap).
- `> 25 episodes` (C-eprange): meta `"60 episodes · 52 out"`, `role="tablist" aria-label="Episode ranges"` with tabs `"1–25"`, `"26–50"`, `"51–60"`; the tab holding the current episode is selected on open. ≤ 25 -> no tabs.
- Focus: moves to the sheet title on open; tile tap closes the sheet and plays that episode.
- Acceptance: tile count = catalog episode count; each tile name includes number, title (released) and state; range tabs MUST appear only above 25 episodes.

### 2.14 C-report (sheet)
Purpose: report an episode (or series) by email; the app sends nothing itself.
- Elements: h2 `"Report episode 2"` (from Series detail / Me: `"Report a problem"`, DEFAULT), Close; group label `"What’s wrong?"`; radios `"Offensive or harmful content"` (default checked), `"Looks like a real person"`, `"Video, sound or captions problem"`, `"Something else"`; `"Details (optional)"` text area; primary `"Send report by email"` (opens a prefilled `mailto:`); fallback line `"No mail app? Write to"` + address + `"Copy"` (toast `"Link copied"` -> use `"Address copied"`, new key, DEFAULT).
- Reason ids must stay in sync with `core/report.js` (`offensive`, `realperson`, `copyright`, `other` today): see Q12 (board dropped Copyright, added a technical reason).
- `[REPORT EMAIL]` placeholder: release gate already fails while it is `report@example.invalid`.
- Acceptance: radio group has a group label; Send MUST open the mail app with series id, episode and reason only; details text MUST be in the mail body only if typed; Copy MUST copy the address.

### 2.15 C-share (sheet, fallback)
Purpose: share an episode link when the system share sheet is not available.
- Order: rail Share first calls the system share (native Share, web `navigator.share`); only if missing or it throws, this sheet opens.
- Elements: h2 `"Share this episode"`, Close, preview (poster, `"ROOM 12 · Episode 2"`, `"Say Your Side"`, link text), `"Share…"`, `"Copy link"`; toast `"Link copied"`.
- `[APP URL]`: web uses the current origin; native has no public URL until hosting exists -> Share is hidden on native until an app URL is configured (DEFAULT, Q8).
- Acceptance: no Share control is shown when there is no shareable URL; copy MUST show the toast.

### 2.16 C-speedcc (sheet)
Purpose: speed and caption language.
- Elements: h2 `"Playback"`, Close; `"Speed"` radio group `"0.75x"`, `"1.0x"`, `"1.25x"`, `"1.5x"` (selected shows a ✓ that is `aria-hidden`); `"Captions"` radio group `"Off"`, `"English"`, other languages only when they exist.
- Rules: choice applies at once and is saved as the default (`settings.speed`, `settings.captions/captionLang`).
- Acceptance: radios use `role="radio"` + `aria-checked`; no `[LANGUAGE 2]`; speed survives restart.

### 2.17 My List (My-list; states D-listempty, D-liked, D-history)
Purpose: what this viewer saved, liked and watched, on this device.
- Header: h1 `"My List"`; right action per segment: Following -> `"Edit"` (becomes `"Done"`); History -> `"Clear history"`; Liked -> none.
- Segments: `"Following"` · `"Liked"` · `"History"`, 44 pt. Use ONE pattern on both platforms: `role="tablist" aria-label="My List sections"`, `role="tab"` + `aria-selected` (D-* boards; My-list board uses a pressed-button group: replace). Reminders are not a segment (they live under Me).
- Following (My-list): row per saved series: poster, `"AI"`, title, genre, `"EP 2 of 6 · 0:19 watched"` + progress bar (`aria-label="Episode 2 progress"`), row link -> Series detail; button `"Continue Episode 2"` -> Player (hero CTA rule). Edit mode: each row gets a remove button `"Remove ROOM 12 from My List"`; removing shows toast `"Removed from My List"` + `"Undo"` (8 s).
- Following empty (D-listempty): h2 `"Nothing saved yet"`, line `"Tap My List on a series to keep it here."`, primary `"Browse series"` -> Home.
- Liked (D-liked): row per liked episode: poster, `"Episode 2 · Say Your Side"`, `"ROOM 12"`, row -> Player at that episode; icon button `aria-label="Unlike episode 2"` (an action, so no `aria-pressed`; board has `aria-pressed="true"`: drop it), removing shows `"Like removed"` + `"Undo"` (DEFAULT). Empty: h2 `"No likes yet"` + `"Browse series"` (new key, DEFAULT).
- History (D-history): grouped by day (`"Today"`, `"Yesterday"`, then date), newest first: `"Episode 2 · Say Your Side"`, `"ROOM 12 · stopped at 0:19 of 1:09"` + bar `aria-label="Watched 27 percent"`; finished -> `"Watched"`. Row -> Player (resume). `"Clear history"` clears at once with `"History cleared"` + `"Undo"` toast (DEFAULT; no confirm dialog). Empty: h2 `"Nothing watched yet"` + `"Browse series"` (new key, DEFAULT).
- Acceptance: lists MUST reflect device state after restart; Undo MUST restore the item in place; segment change MUST NOT lose scroll of other segments (DEFAULT); progress percent MUST be computed from real position/duration.

### 2.18 Me
Purpose: preferences, legal pages and reset; no account.
- Elements: h1 `"Me"`; avatar (decorative) + `"Guest on this device"`; list `"Preferences"`: `"Captions"` / value `"On"`, `"Playback speed"` / `"1.0x"`, `"Language"` / `"English"`, `"New-episode reminders"` / `"1 set"` (`"None"` when 0); list `"About"`: `"About AI-generated content"`, `"Terms"` and `"Privacy"` (the board's single row `"Terms · Privacy"` becomes two 44 pt links in one row, DEFAULT), `"Report a problem"`, `"Reset data on this device"` (destructive text colour); footer: logo, `"Version [x.y] · Suggested for ages 16+"` (version from the build; hidden part when missing).
- Targets: Captions / Playback speed / Language -> D-settings; New-episode reminders -> Reminders list (DEFAULT: D-settings section "Reminders" listing each reminder with a remove button, see Q9); About AI -> D-about; Terms -> D-terms; Privacy -> D-privacy; Report -> C-report (no episode); Reset -> D-reset.
- Language row: hidden while English is the only app language (DEFAULT).
- No wallet / coins / VIP rows, no sign-in (accounts off).
- Acceptance: value labels MUST match saved settings; rows are buttons/links with names = visible text + value (e.g. "Captions, On"); no money or account UI.

### 2.19 D-settings
Purpose: captions, language and playback defaults.
- Elements: Back (`"Back to Me"`), h1 `"Playback and captions"`; section `"Captions"`: switch `"Show captions"`; `"Caption size"` radio group `"Small"` / `"Medium"` / `"Large"` with live preview line `"Eight years. Why hide, Jonah?"` (a real caption from EP 2; preview is `aria-hidden`); row `"Caption language"` / `"English"` -> C-speedcc; section `"Language and playback"`: row `"App language"` / `"English"` (hidden while English only), switch `"Play next episode automatically"` (default on), row `"Default speed"` / `"1.0x"` -> C-speedcc; note `role="note"`: `"Reduce motion"` / `"Follows your phone’s setting."` (no toggle). DEFAULT section `"Reminders"` (Q9).
- Caption size is independent of system text size.
- Acceptance: switches are `role="switch"` with the label as the hit area (≥ 44 pt row); changes apply immediately and persist; "Play next automatically" off MUST stop up-next auto-play.

### 2.20 D-about
- Elements: Back `"Back to Me"`, h1 `"About AI content"`, chip `"AI-generated"`, line `"A fictional story. Images, video and voices are AI-generated."`, h2 `"Our rules"`, list `"No real people’s faces or voices."`, `"No copyrighted characters."`, `"Watermarks from tools are never removed."`, link `"Something looks like a real person? Report it"` -> C-report (reason "Looks like a real person" preselected, DEFAULT).
- Acceptance: text matches exactly; link preselects the reason.

### 2.21 D-privacy
- Elements: Back `"Back to Me"`, h1 `"Privacy"`, h2 `"The short version"`, list: `"No account is needed. Everything you do is saved on this device only."` · `"Saved on the device: watch progress, likes, My List, reminders and settings."` · `"We don’t show ads and don’t track you across other apps or sites."` · `"Reminders are set by your phone. No email or number is collected."` · `"A report you send by email includes only what you write."`; h2 `"Your controls"`, line `"Delete everything with Me › Reset data on this device. Uninstalling the app also removes it."`; link `"Read the full privacy policy"` (hidden until `[LINK]` exists); `"Last updated [DATE]"` (hidden until set).
- Accuracy risk: the web build also stores an offline cache (`r12-shell-*`) and a host will see IP addresses in server logs once hosted; "Reminders are set by your phone" is false on web (.ics download). See Q14. Legal pages must keep a "placeholder, not legal advice" marker until a lawyer review (existing `legal_placeholder_banner`), DEFAULT.
- Acceptance: no bracket text; page reachable from Me and web library.

### 2.22 D-terms
- Elements: Back `"Back to Me"`, h1 `"Terms of use"`, h2 `"In plain words"`, list: `"Watching is free. There is nothing to buy in this version."` · `"All stories are fiction. Images, video and voices are AI-generated. Any likeness to real people is not intended."` · `"Suggested for ages 16 and up. No age rating has been reviewed yet."` · `"Please don’t re-upload episodes as your own. Sharing the app’s links is welcome."` · `"See something wrong? Use Report on any episode."`; link `"Read the full terms"` (hidden until `[LINK]`); `"Last updated [DATE]"` (hidden until set).
- Acceptance: as D-privacy.

### 2.23 D-reset (sheet over Me)
- Elements: h2 `"Reset data on this device?"`, line `"This clears your watch progress, history, reminders and settings on this device. It can’t be undone."`, checkbox `"Also clear my likes and My List"` (OFF by default), destructive button `"Reset this device"` (red, label is the action), `"Cancel"`.
- After reset: sheet closes, toast `"Progress reset."` or, with the box ticked, `"Progress, likes and My List cleared."` (existing keys), scheduled native notifications for reminders are cancelled, first-run does not reappear (DEFAULT: `firstRunDone` kept).
- A11y: dialog labelled by the h2, described by the line; focus on the h2; checkbox label is the hit area; Cancel is ≥ 44 pt.
- Acceptance: unticked -> likes and My List survive; ticked -> cleared; Cancel changes nothing.

### 2.24 Reference boards (TabBar, Spec, H-components, H-a11y)
Not screens. Their rules are folded into the shared rules above, section 1.1 and section 4. Key numbers: type scale Display 34/36 800, Title 28 800, Section 19 800, Tab 16 600/800, Body 15–16 500, Meta 13 400, Tag 12 700 (12 pt minimum); radii tag 6, card 10, hero 14, sheet 20, pill; spacing 4·8·12·16·20·24·32, page gutter 16, card gap 10; poster card 113 × 170 pt at 393 wide (3-up). Contrast values on Spec / H-a11y are approximate: QA recomputes from `app/tokens.css`. Blue `#8fd0ff` is the focus ring colour (also used for Phase B banners on the canvas; no banner ships).

## 3. Data rules

### 3.1 Catalog (owner-authored, `app/data/catalog.json`, schema 3)
| Field | Used by | Rule |
|---|---|---|
| `app.name` | Logo label, page title, Me footer, splash | Always "DramaClips" today; the logo `role="img"` name = `app.name`. Never a series title. |
| `series[].title, tagline, genres[], poster, heroArt, aiLabel, episodes[]` | Every card, hero, detail, player | Real values only. `aiLabel` (default "AI-generated fictional series") shows on detail and Episodes sheet. |
| `series[].synopsis` | Series detail under tagline | Missing -> element hidden (today: hidden). |
| `series[].badges` (`hot`, `new`, `exclusive`) | Corner tag on poster card, one at a time, priority Hot > New | Owner-set only. Nothing computed. `exclusive` is not drawn in free mode (no board) -> ignored. DEFAULT |
| `series[].releaseDate`, `episodes[].releaseDate` | New tab, "Coming soon" rows, "Episode 4 arrives", end card, NEW tag, sort Newest | Missing -> "Date to be announced" (coming soon) or element hidden (NEW tag, dates). Sort "Newest" falls back to catalog order. |
| `episodes[].video` present = released; absent = coming soon | Tiles, counts "3 of 6 out", New releases | Counts are computed from the catalog (real), never invented. |
| `shelves[]` (`title`, `seriesIds`) | Home > Popular shelves ("Trending" etc.) | Shelf titles are owner text. Empty shelf never drawn; one card is fine. |
| `featured[]` | Hero | Empty -> every series in catalog order (selector `heroItems`). See 3.4 for one-series hero. |
| `ranking[]` | Ranking tab | Owner order only, no scores. Empty -> see Q4. |
| `monetization` | Everything gold | Must be `off`: no lock, VIP, coin, unlock UI anywhere. "Free" appears in meta lines. |

### 3.2 Device state (stored on this device only; web `localStorage` key `r12:v1`, native AsyncStorage)
Existing today: `last`, `progress{n: seconds}`, `settings{muted, captions}`, `likes[]` (episode numbers), `myList` (boolean, one series). **The free-mode screens need these added** (system design to version the state, schema per series):
| Key (proposed) | Shape | Screens |
|---|---|---|
| `series[id].progress / last` | as today, per series | Continue buttons, tiles, My List row, History |
| `likes` | `[{seriesId, n}]` | Rail Like, D-liked |
| `myList` | `[seriesId]` ordered, newest first | Rail / hero / detail "My List", My-list Following |
| `history` | `[{seriesId, n, at, position, finished}]`, max 200, newest first | D-history |
| `reminders` | `[{seriesId, n, at|null}]` | Remind me buttons (New, detail, end card), Me "New-episode reminders" count |
| `settings` | `{captions:boolean, captionSize:'small'|'medium'|'large', captionLang, speed:0.75|1|1.25|1.5, autoplayNext:boolean, muted}` | D-settings, C-speedcc, Player |
| `recentSearches` | `[string]`, max 10, newest first | B-searchrecent, Search |
| `firstRunDone`, `tipsDismissed[]` | boolean, ids | A-firstrun, B-homefirst tip |
Rules: corrupt or unknown values are dropped per key (defaults used, no crash). Reset (D-reset) clears progress, history, reminders, settings, recent searches, firstRun/tips; it clears likes and My List only when the checkbox is ticked. Nothing leaves the device.

### 3.3 Placeholders
- Bracket tokens on the boards (`[DATE]`, `[SYNOPSIS]`, `[SYNOPSIS: 2–3 lines, owner to write]`, `[LANGUAGE 2]`, `[REPORT EMAIL]`, `[APP URL]`, `[LINK]`, `[x.y]`, `[SERIES TITLE]`, `[Genre]`) are **slots, not copy**. A missing value hides its element (and its separator). **Bracket text is never shown to viewers**; a release test greps the rendered DOM / RN tree for `[` + capital letters and fails.
- Exceptions with a fallback string instead of hiding: missing release date on a coming-soon episode -> "Date to be announced"; missing version -> line shows only "Suggested for ages 16+".
- `[LANGUAGE 2]`: a language option is drawn only when captions/app strings exist for it. With English only, the Language radio group on A-firstrun is hidden and the caption-language picker shows Off / English.
- `catalog.episodes[].placeholder: true` (sample videos) does not change UI in free mode; the TEST ONLY label rule belongs to the video pipeline.

### 3.4 One series vs many
- Today: 1 series (ROOM 12), 6 episodes, 3 released. Every shelf shows one honest card; no padding, no repeated cards to fill a row.
- Hero with one series: slides = that series' released episode key arts (max 5, episode order), dots "Slide N, episode N"; the CTA and title are the series' (same on every slide). With 2+ series: slides = `featured[]` (else catalog order), one slide per series. (Board Main; differs from selector `heroItems`, which returns 1 slide for 1 series: system design to reconcile.)
- "See all" on a shelf appears only when the shelf has more cards than fit one row (Home-many).
- Counts shown ("1 series", "6 episodes", "3 of 6 out") are catalog counts. No view counts, likes counts, ranks scores or "trending" maths anywhere.

## 4. Responsive rules (G-* boards)

Breakpoints (DEFAULT, by viewport width): phone < 768; tablet 768–1023 (designed at 834); desktop ≥ 1024 (designed at 1440). Content max width 1440, centred.

| Area | Phone 393 | Tablet 834 (G-tabhome, G-tabplayer) | Desktop 1440 (G-webhome, G-webplayer, G-weblibrary) |
|---|---|---|---|
| Navigation | Bottom tab bar, 4 tabs | Bottom tab bar kept | Top header: logo, nav `Home` `For You` `My List`, search field, `Me` icon button (`"Me and settings"`). No tab bar |
| Home sub-tabs | Text tabs under header | Same | Same, under header |
| Hero | 300 pt tall, art fills, text bottom | Wider; tagline shown; `"Play Episode 1"` | 16:9 band: blurred art background, 2:3 poster at left, title + tagline + `"Thriller · Free"` + `"Play Episode 1"` + `"My List"` at right; dots below (`"Slide 1, current"`, `"Slide 2"`) |
| Shelves | 3-up | 4-up | 6-up |
| New releases shelf | Episode cards | Episode cards (alt `"Episode 3, The Key"`) | Episode cards `"EP 3 · The Key"` with `"New"` tag rule |
| Player | Full screen, rail on the right | Video 9:16 centred; side panel: title bar (Back, h1, speed), series info, actions as a row (`Like` `My List` `Episodes` `Share` `Captions`), time | Video 9:16 centred, max height = viewport − 48; `"Back"` text link top-left; controls on the video (Pause, Seek, time, Mute); right `aside aria-label="Episode details"`: series link, `"Episode 2 · Say Your Side"`, `"Thriller"`, actions group (`Like`, `My List`, `Share`, `Captions`, speed `"1.0x"`, `"Report"`), h2 `"Episodes"` tile grid, up-next block `"Up next:"` `"Episode 3 · The Key"` + `"Play next"` (no countdown) |
| My List | Tab screen | Tab screen | Side sheet from the right (`role="dialog"`, title `"My List"`, Close `"Close My List (Esc)"`), same 3 tabs, rows + `"Continue Episode 2"`, footer links `"Settings"`, `"About AI content"`, `"Terms"`, `"Privacy"` |
| Sheets (Episodes, Report, Share, Playback) | Bottom sheets | Bottom sheets, max width 600 centred | Centred dialogs, max width 560 (Episodes appears inline in the player aside instead) |
| Me | Tab | Tab | Page opened from the `Me` icon; Settings/legal pages as normal pages |

Rules:
- Desktop/tablet player keeps 9:16; never crops burned-in or rendered captions; letterbox with `#0d0b12`.
- Hover reveals nothing that touch or keyboard cannot reach. Visible focus rings everywhere.
- Keyboard (desktop): Tab order header -> sub-tabs -> hero -> dots -> shelves; Space play/pause (player focused, not on a button); arrows seek when the slider has focus; Esc closes the top sheet/dialog. The `"/"` search hint on G-webhome is dropped (single-key shortcut, WCAG 2.1.4; DEFAULT, Q15).
- 320 px width and 400 % zoom: no horizontal scroll except shelf rows; tabs may wrap.
- Acceptance: at 1440 no tab bar and My List opens as a side sheet; at 834 tab bar present and shelves 4-up; at 393 shelves 3-up; at AX3 text shelves 2-up.

## 5. Copy

Runtime copy lives in `app/data/copy.json` (native mirror). `docs/app/design/copy.json` is an older snapshot; conflicts below are against the runtime file unless marked (design).

### 5.1 New strings (proposed keys; text verbatim from the boards unless marked DEFAULT)
| Key | String |
|---|---|
| `app_name` | DramaClips (change from "ROOM 12") |
| `splash_line` | AI-generated fictional stories |
| `firstrun_title` | Welcome |
| `firstrun_line` | Free short dramas. No account needed. |
| `firstrun_language` | Language |
| `firstrun_captions` | Captions |
| `firstrun_start` | Start watching |
| `firstrun_skip` | Skip |
| `loaderror_title` | We couldn’t load the app |
| `loaderror_line` | Check your connection. |
| `loading` | Loading |
| `nav_home` / `nav_foryou` / `nav_mylist` / `nav_me` | Home / For You / My List / Me |
| `nav_main_aria` | Main |
| `home_sections_aria` | Home sections |
| `home_tab_popular` / `_new` / `_ranking` / `_categories` | Popular / New / Ranking / Categories |
| `search_open_aria` | Search series and episodes |
| `search_hint` | Search |
| `home_tip_swipe` | Swipe up for the next episode. |
| `home_tip_dismiss_aria` | Dismiss tip |
| `hero_region_aria` | Featured, slide {i} of {total} |
| `hero_dots_aria` | Featured slides |
| `hero_dot_aria` / `hero_dot_current_aria` | Slide {i}, episode {n} / Slide {i}, episode {n}, current |
| `meta_free` | Free |
| `cta_play_ep` | Play Episode {n} |
| `cta_continue_ep` | Continue Episode {n} |
| `cta_again` | Watch again from Episode 1 |
| `mylist_toggle` | My List |
| `shelf_continue` | Continue watching (DEFAULT, Q10) |
| `shelf_new_releases` | New releases |
| `shelf_see_all` | See all |
| `tag_hot` / `tag_new` / `tag_ai` / `ai_badge` | Hot / New / AI / AI-generated |
| `ep_short` | EP {n} · {title} |
| `ep_short_n` | EP {n} |
| `home_empty_series` | No series yet. (DEFAULT) |
| `new_coming_soon` | Coming soon |
| `new_date_tba` | Date to be announced |
| `remind_me` / `remind_set` | Remind me / Reminder set |
| `remind_me_aria` / `remind_set_aria` | Remind me about episode {n} / Reminder set for episode {n} |
| `ranking_title` | Top chart |
| `ranking_period_aria` | Chart period, not available yet |
| `ranking_daily` / `_weekly` / `_monthly` | Daily / Weekly / Monthly |
| `ranking_rank_aria` | Rank {n} |
| `ranking_episodes_in_order` | {series} episodes, in order |
| `cat_genre_aria` / `cat_sort` / `cat_sort_newest` / `cat_sort_az` | Genre / Sort / Newest / A–Z |
| `cat_all` | All |
| `cat_count` | {n} series |
| `cat_browse_by_genre` | Browse by genre |
| `meta_eps_short` | {genre} · {n} eps |
| `genre_back_aria` | Back to categories |
| `genre_sort_aria` | Sort: {sort}. Change sort |
| `meta_episodes` | {n} episodes |
| `tag_new_episode` | New episode |
| `browse_all_categories` | Browse all categories |
| `search_label` | Search series and episodes |
| `search_placeholder` | Series, episodes or genres |
| `search_clear_aria` | Clear search |
| `search_cancel` | Cancel |
| `search_recent` / `search_recent_clear` | Recent / Clear |
| `search_recent_remove_aria` | Remove {q} from recent |
| `search_browse_genres` | Browse genres |
| `search_count_one` / `search_count_many` | 1 result for “{q}” / {n} results for “{q}” |
| `search_episodes` / `search_series` | Episodes / Series |
| `search_none` | No results for “{q}” |
| `browse_categories` | Browse categories |
| `foryou_title` | For You |
| `foryou_watch_from` | Watch from Episode {n} |
| `foryou_next_aria` / `foryou_prev_aria` | Next video / Previous video (DEFAULT) |
| `rail_actions_aria` | Actions |
| `rail_like` / `rail_mylist` / `rail_episodes` / `rail_share` / `rail_captions` / `rail_more` | Like / My List / Episodes / Share / Captions / More |
| `rail_more_aria` | More: report |
| `share_series_aria` | Share series |
| `detail_meta` | {genre} · {n} episodes · Free |
| `detail_meta_soon` | {genre} · Coming soon |
| `detail_episodes` / `detail_out` | Episodes / {released} of {total} out |
| `detail_next_arrives` | Episode {n} arrives |
| `report_a_problem` | Report a problem |
| `tile_watched_aria` / `tile_inprogress_aria` / `tile_aria` / `tile_soon_aria` / `tile_playing_aria` | Episode {n}, watched / Episode {n}, in progress / Episode {n} / Episode {n}, coming soon / Episode {n}, {title}, playing now |
| `tile_soon` | Soon |
| `player_title` | EP {n} · {title} |
| `player_speed_aria` | Playback speed, {speed} times |
| `player_back10_aria` / `player_fwd10_aria` | Back 10 seconds / Forward 10 seconds |
| `player_show_controls_aria` | Show controls |
| `player_progress_aria` | Episode {n} progress |
| `player_loading_video` | Loading video |
| `player_loaded_aria` | Loaded |
| `player_ep_of` | Episode {n} of {total} |
| `error_report` | Report this problem |
| `upnext_label` | Up next |
| `upnext_starts` | Starts in {s} s |
| `upnext_play_now` / `upnext_play_next` / `upnext_cancel` | Play now / Play next / Cancel |
| `end_eyebrow` | {series} · Episode {n} of {total} |
| `end_caught_up` | You’re all caught up |
| `end_next_line` | Episode {n} · {date} |
| `end_back_home_aria` | Back to Home |
| `sheet_episodes_meta` | {genre} · {released} of {total} episodes out |
| `sheet_episodes_close_aria` | Close episodes |
| `sheet_episodes_range` | Episodes {from}–{to} |
| `sheet_ranges_aria` | Episode ranges |
| `sheet_meta_long` | {total} episodes · {released} out |
| `legend_watched` / `legend_playing` / `legend_soon` | Watched / Playing / Coming soon |
| `close` | Close |
| `report_title_ep` | Report episode {n} |
| `report_question` | What’s wrong? |
| `report_reason_offensive` | Offensive or harmful content |
| `report_reason_technical` | Video, sound or captions problem (new reason id) |
| `report_reason_other` | Something else |
| `report_details` | Details (optional) |
| `report_send` | Send report by email |
| `report_fallback_line` | No mail app? Write to {address} |
| `copy` | Copy |
| `toast_address_copied` | Address copied (DEFAULT) |
| `share_title` | Share this episode |
| `share_preview` | {series} · Episode {n} |
| `share_system` | Share… |
| `share_copy` | Copy link |
| `toast_link_copied` | Link copied |
| `playback_title` / `playback_speed` / `playback_captions` / `captions_off` | Playback / Speed / Captions / Off |
| `mylist_title` | My List |
| `mylist_sections_aria` | My List sections |
| `mylist_following` / `mylist_liked` / `mylist_history` | Following / Liked / History |
| `mylist_edit` / `mylist_done` | Edit / Done (DEFAULT) |
| `mylist_row_progress` | EP {n} of {total} · {time} watched |
| `mylist_remove_aria` | Remove {series} from My List (DEFAULT) |
| `toast_removed_mylist` / `toast_undo` | Removed from My List / Undo |
| `mylist_empty_title` / `mylist_empty_line` / `browse_series` | Nothing saved yet / Tap My List on a series to keep it here. / Browse series |
| `liked_unlike_aria` | Unlike episode {n} |
| `liked_empty_title` | No likes yet (DEFAULT) |
| `toast_like_removed` | Like removed (DEFAULT) |
| `history_clear` | Clear history |
| `history_today` / `history_yesterday` | Today / Yesterday (DEFAULT) |
| `history_stopped` | {series} · stopped at {pos} of {dur} |
| `history_watched` | Watched |
| `history_percent_aria` | Watched {p} percent |
| `history_empty_title` | Nothing watched yet (DEFAULT) |
| `toast_history_cleared` | History cleared (DEFAULT) |
| `me_title` | Me |
| `me_guest` | Guest on this device |
| `me_prefs_aria` / `me_about_aria` | Preferences / About |
| `me_captions` / `me_speed` / `me_language` / `me_reminders` | Captions / Playback speed / Language / New-episode reminders |
| `value_on` / `value_off` | On / Off |
| `me_reminders_count` / `me_reminders_none` | {n} set / None (DEFAULT) |
| `me_about_ai` | About AI-generated content |
| `me_terms` / `me_privacy` | Terms / Privacy |
| `me_report` | Report a problem |
| `me_reset` | Reset data on this device |
| `me_footer` | Version {v} · Suggested for ages 16+ |
| `back_to_me_aria` | Back to Me |
| `settings_title` | Playback and captions |
| `settings_captions_h` / `settings_show_captions` / `settings_caption_size` | Captions / Show captions / Caption size |
| `size_small` / `size_medium` / `size_large` | Small / Medium / Large |
| `settings_caption_lang` | Caption language |
| `settings_lang_h` / `settings_app_lang` | Language and playback / App language |
| `settings_autoplay` | Play next episode automatically |
| `settings_default_speed` | Default speed |
| `settings_rm_title` / `settings_rm_line` | Reduce motion / Follows your phone’s setting. |
| `about_title` | About AI content |
| `about_line` | A fictional story. Images, video and voices are AI-generated. |
| `about_rules_h` | Our rules |
| `about_rule_people` / `about_rule_chars` / `about_rule_watermarks` | No real people’s faces or voices. / No copyrighted characters. / Watermarks from tools are never removed. |
| `about_report_link` | Something looks like a real person? Report it |
| `privacy_page_title` / `privacy_short_h` / `privacy_controls_h` | Privacy / The short version / Your controls |
| `privacy_b1`…`privacy_b5`, `privacy_controls` | the 5 bullets and the controls line in 2.21, verbatim |
| `privacy_full_link` / `terms_full_link` | Read the full privacy policy / Read the full terms |
| `last_updated` | Last updated {date} |
| `terms_page_title` / `terms_plain_h` | Terms of use / In plain words |
| `terms_b1`…`terms_b5` | the 5 bullets in 2.22, verbatim |
| `reset_title` | Reset data on this device? |
| `reset_line` | This clears your watch progress, history, reminders and settings on this device. It can’t be undone. |
| `reset_also_clear` | Also clear my likes and My List (= existing `home_reset_also_clear`) |
| `reset_confirm` / `reset_cancel` | Reset this device / Cancel |
| `toast_episode_out` | Episode {n} is out (DEFAULT, reminders without a date) |

### 5.2 Conflicts with existing copy (old -> new)
| Key (existing) | Old | New (board) | Note |
|---|---|---|---|
| `app_name` | ROOM 12 | DramaClips | ROOM 12 stays the series title only. Also `page_title_player` "… - ROOM 12" -> "… - DramaClips"; `meta_description` must still contain "AI-generated" |
| `home_cta_watch` / `home_cta_watch_n` | Watch episode 1 / Watch episode {n} | Play Episode {n} | Capital E "Episode" on all CTAs |
| `home_cta_continue` | Continue episode {n} | Continue Episode {n} | capitalisation |
| `home_cta_again` / `end_watch_again` | Watch episode 1 again | Watch again from Episode 1 | |
| `end_title` / `end_body` / `end_home` | That's the end, for now / You have watched every episode we have… / Back to episodes | You’re all caught up / (no body; minimal text) / Back to Home (aria) | |
| `error_catalog_title` / `error_catalog_body` | We couldn't load the episodes. / Check your connection and try again. Episodes need… | We couldn’t load the app / Check your connection. | curly apostrophe on the boards; pick one apostrophe style app-wide (DEFAULT: curly ’) |
| `error_video_body` | Check your connection and try again. | (not shown) | board has title + buttons only |
| `player_back_aria` | Back to episodes | Back | |
| `player_captions_name` / `player_cc_visible` | CC, captions / CC | Captions | One name, `aria-pressed` for state (A11Y A-4). G-webplayer `"CC On"` -> `"Captions"` + pressed |
| rail toggle states | (Player board) `"Liked"`; (Series-detail) `"In My List"`; (B-detailsoon) `"Add to My List"`; (G-webhome) `"+ My List"` | `"Like"` and `"My List"` constant, state via `aria-pressed` + filled icon | DEFAULT, avoids name changes on a pressed toggle (A11Y A-4). Owner may prefer the board wording, Q13 |
| `report_title` / `report_open` | Report this episode | Report episode {n} / Report this problem / Report a problem | |
| `report_intro` | Choose a reason. Your mail app will open… | (removed, minimal text) | |
| `report_reason_offensive` | Offensive or harmful | Offensive or harmful content | must equal `REPORT_REASON_LABELS` in `core/report.js` (a test checks) |
| `report_reason_copyright` | Copyright | (missing on board) | Q12 |
| `report_reason_other` | Other | Something else | |
| `report_close` | Cancel | Close (icon, `"Close"`) | |
| `report_fallback` | No mail app? Write to {address} and say which series and episode, and why. | No mail app? Write to {address} | |
| `library_title` / `library_open` | My List and likes | My List | |
| `library_mylist_empty` | Nothing saved yet. Use My List in the player. | Nothing saved yet / Tap My List on a series to keep it here. | |
| `library_liked_empty` | No liked episodes yet. Use Like in the player. | No likes yet (DEFAULT) | |
| `library_close` | Close | Close My List (Esc) (web side sheet) | |
| `home_reset_demo_free` / `home_reset_title_free` | Reset progress | Reset data on this device / Reset data on this device? | |
| `home_reset_confirm_free` | Clear your watch progress on this device? This also deletes the copy of the app files… (r12-shell-*) | This clears your watch progress, history, reminders and settings on this device. It can’t be undone. | Web: the cache deletion still happens; board text omits it (Q14) |
| `home_reset_confirm_yes` / `_no` | Clear / Cancel | Reset this device / Cancel | |
| `age_note` | Suggested for ages 16 and up. No age rating has been reviewed yet. | Suggested for ages 16+ (Me footer); full sentence stays in Terms | |
| `ai_footer` | This is a fictional story. The images, video and voices are AI-generated. Who or what wrote the script and music is not yet confirmed. | A fictional story. Images, video and voices are AI-generated. (D-about) | Board drops the script/music caveat: Q17 |
| `privacy_body_free`, `terms_body_free` | long placeholder paragraphs | bullet lists in 2.21 / 2.22 | keep `legal_placeholder_banner` until legal review (DEFAULT) |
| `toast_soon` | This episode is coming soon. | (kept) | used by coming-soon tiles |
| Home search hint | — | Main/New/Ranking/Categories/G-tabhome: `"Search “The Key”"`; B-homefirst/Home-many/G-webhome: `"Search"` | DEFAULT `"Search"` (an example query is an extra line of text and would go stale) |
| Search recent label | — | B-searchrecent `"RECENT"` vs Search `"RECENT ON THIS DEVICE"` | DEFAULT `"Recent"` (uppercased by style) |
| Me About row | — | Me `"About AI-generated content"` vs D-about h1 `"About AI content"` vs G-weblibrary `"About AI content"` | keep both as drawn (row vs page title) |
| Dead keys in free mode | `paywall_*`, `toast_unlocked_*`, `ep_tag_locked/unlocked`, `demo_*`, `home_reset_demo`, `build_notice_*` | — | not rendered while monetization is off; keep for money-on |

## 6. Open questions (owner only). Each has the DEFAULT we build if there is no answer.

| # | Question | DEFAULT |
|---|---|---|
| Q1 | ROOM 12 synopsis (2–3 lines)? | Synopsis element hidden; tagline only. |
| Q2 | Release dates for episodes 4–6? And what should Remind me do with no date? | "Date to be announced". Remind me saves on device; native schedules a notification only once a date exists; web offers `.ics` only with a date; on app open, a released reminded episode shows toast "Episode {n} is out". |
| Q3 | First-run languages: anything beyond English? | English only; Language group on first run and App language row hidden; caption picker Off / English. |
| Q4 | With one series: keep the Ranking sub-tab, the "Trending" shelf / "Hot" tag, and the For You tab? | For You kept. Ranking sub-tab shown only when the owner sets `catalog.ranking`; its Daily/Weekly/Monthly control hidden (no data source exists). Trending only if the owner creates the shelf (Q11). |
| Q5 | Report email address (`[REPORT EMAIL]`)? | Release gate stays red until set; Report UI is built and testable with the placeholder in dev only. |
| Q6 | Follow link for the end card (`[FOLLOW LINK]`)? | No Follow button. |
| Q7 | For You: play full episodes, or short trailers (none exist yet)? | Full episode videos, muted autoplay on web, viewer taps to unmute; "Watch from Episode 1" opens the Player. |
| Q8 | Public app URL (`[APP URL]`) for share links? | Web shares its current URL; native hides Share until a URL is configured. |
| Q9 | Where do reminders live: a Reminders list under Me/Settings, or only on the New tab? | A "Reminders" section in D-settings, one row per reminder with a remove button (reuses the New row pattern); Me row opens it. |
| Q10 | Home "Continue watching" shelf for returning viewers (implied by notes, not drawn on Main)? | Yes: one shelf "Continue watching" above other shelves, only when progress exists. |
| Q11 | Create owner shelves now (e.g. "Trending" with ROOM 12, badge `hot`)? | No shelves and no badges in the catalog → Home shows hero + Continue + New releases only. Owner adds them in `catalog.json` when wanted. |
| Q12 | Report reasons: board drops "Copyright" and adds "Video, sound or captions problem". | Keep 5: board's 4 + "Copyright" (needed as a takedown route). Ids: offensive, realperson, technical, copyright, other. |
| Q13 | My List / Like toggles: constant labels ("Like", "My List") or changing ("Liked", "In My List", "Add to My List", "+ My List") as drawn? | Constant labels with `aria-pressed` and a filled icon (accessibility review A-4). |
| Q14 | Privacy page: board says "saved on this device only" and "Reminders are set by your phone"; the web build also keeps an offline cache and a future host will see IP addresses; web reminders are calendar files. Accept a short accurate wording? | Keep the board bullets, change the reminders bullet on web to "Reminders are saved on this device. No email or number is collected." and add one bullet on web: "Once hosted, the server sees your IP address, like any website." Keep the placeholder banner until a lawyer review. |
| Q15 | Web "/" to focus search (drawn on G-webhome)? | Dropped (single-key shortcut, WCAG 2.1.4); Search reachable by Tab and click. |
| Q16 | Home search hint: "Search" or the example "Search “The Key”"? | "Search". |
| Q17 | About AI: drop the caveat "Who or what wrote the script and music is not yet confirmed"? | Keep the board line on D-about and keep the caveat as a second list item under "Our rules" until authorship is confirmed (it is a truth statement, not helper text). |
| Q18 | "New" tag window: 30 days after release (current code constant), or another number? | 30 days; no tag when a release date is missing. |

## 7. Notes for system design (not owner questions)
- Selectors to add/extend in `core/home.js` and native mirror: episode-level search; episode-level "New releases" and "Coming soon" rows for one series; hero slides = released episodes when one series (3.4); Continue shelf (`continueWatching` exists).
- Device state needs a version bump: per-series progress, likes as `{seriesId, n}`, `myList` as an id list, plus `history`, `reminders`, `recentSearches`, `settings.captionSize / captionLang / speed / autoplayNext`, `firstRunDone`, `tipsDismissed` (3.2).
- `report.js` reason ids and labels change (Q12); its test pins labels to copy.
- Canvas boards link Me rows to `Me.dc.html` and the privacy/terms full-policy links to themselves: these are canvas stubs; real targets are in the map (1.3).
- C-buffering has a `role="status"` without text: add "Loading video".
