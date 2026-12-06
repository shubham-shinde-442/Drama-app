# Free-mode build program (started 2026-12-05)

Goal: build every free-mode screen from the DramaClips design canvas into the web app (`app/`) and the native app (`native/`), following `TEAM_AND_PROCESS.md` (spec → design → build → review → QA → critics → fix).

Design source: `docs/app/design/canvas/*.dc.html` (exported from https://claude.ai/artifact/Ke6GQGWqeqAHGTdJNrjZQ7) and `docs/app/design/canvas/NOTES.md`.
Out of scope: E-* (accounts, Phase B), F-*, Rewards and Home-money (money-on). Monetization stays `off`, accounts stay off.

## Owner decisions (locked, 2026-12-05)
1. Look: "Drama pop" (bg #0d0b12, surface #18151f, surface-2 #221e2b, text #f7f5fa, muted #ada6ba, primary #ff3d81 with text #16000a, border #716a80, gold #ffc94d for money-on only). Already in `app/tokens.css` and `native/src/theme/tokens.ts`.
2. Minimal text on screens: labels, titles and at most one short line. No helper paragraphs or annotations.
3. App name DramaClips, logo L3 (`docs/app/brand/`).
4. Fonts: bundle Outfit (headings) + DM Sans (body), SIL OFL, self-hosted (no Google Fonts calls at runtime). Native may add `expo-font` (free).
5. Both platforms, kept in step through `shared/contract/*.cases.json`.
6. Commit per finished, tested work package on `free-launch-mode` and push it to GitHub right after (owner, 2026-12-05). Push with `git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push origin free-launch-mode` (plain `git push` picks the wrong stored account and gets "Repository not found").
7. Zero cost: no paid service or paid dependency.
8. (Phase 0 gate, 2026-12-05) All 18 UX defaults in `design/FREE_MODE_SPEC.md` section 6 accepted as written.
9. Native may install expo-font, expo-notifications, expo-clipboard, expo-sharing (free, MIT) via `npx expo install`.
11. (Phase 1, manager on the owner's accept-defaults rule) ADR-010 Needs-owner defaults built: iPad off, toast 5 s / 8 s with action, store ids stay room-12, old #/watch/N links redirect to the first series.
10. Copy: the designs' wording wins; web and native end up on one shared copy source that matches the boards.

## Phases and status
| Phase | Team(s) | Output | Status |
|---|---|---|---|
| 0 | Research (fonts), Web scout, Native scout, UX spec | fonts + LICENSES entry, `design/FREE_MODE_GAPS_WEB.md`, `design/FREE_MODE_GAPS_NATIVE.md`, `design/FREE_MODE_SPEC.md` | fonts done (da33ac3), both gap reports done, UX spec done; owner gate passed |
| 1 | System design | `adr/010-free-mode-ui.md` + `FREE_MODE_WORK_PACKAGES.md` (46 WPs, waves 1a-3) | done |
| 2 | Shared-core, Web-frontend, Native-frontend (per FREE_MODE_WORK_PACKAGES.md) | code + tests | Wave 1a/1b done: W1-01 161dba5, W1-07 9e6ec07, W1-08 b9ea4be, W1-09 949dea1, W1-02 c39066c, W1-03 4eac14f, W1-06 c115032, W1-04 06ba0a7, W1-05 5a29dd3, W1-10 0fe0a80, W1-11 44515bb (resumed 2026-12-05 after the owner's pause). Wave 1 complete. Wave 2a: packages 5c65498, W2-02 05ec36b, CSP/allow-list 9f9a30e, W2-01 7a41a0d. Wave 2b: W2-04 605ed50, W2-07 79b25c3, W2-05 e903fa9, W2-06 6a1f570, W2-03 5794782. Wave 2c batch A done (W2-10..13, 15, 18, 30..33, 35, 38; last b5b26bb); batch B: done W2-14, 17, 19, 20, 34, 37, 39, 40, 42; W2-36 and W2-41 running. OWNER 2026-12-06: native app only, no more web work. Web W2-21 (finished, unverified) + W2-16 (partial) are in `git stash` "web WIP paused by owner" |
| 3 | Code quality, QA (functional + a11y), Critics (UX, product) | `reviews/`, `qa/`, `critics/` | todo |
| 4 | Fix round, manager integration, commit | | todo |

Manager: the lead session (orchestrator) plans, writes briefs, reviews diffs, runs the gates and commits.

## Commands (verified 2026-12-05)
- Web tests: `cd app && node --test tests/*.mjs` (285 pass)
- Native: `cd native && npx tsc --noEmit && npx jest` (425 pass)
- Security gate: `bash scripts/security/run-all.sh` (ALL OK; `--release` is red by design)

## Log
- 2026-12-05: Phase 0 first launch lost to a network outage (ENOTFOUND); the fonts run had downloaded files of unknown origin before dying. Relaunched all 4; fonts team must verify provenance by sha256.
- 2026-12-05: checkpoint commits 6d73e79 (brand) and 791d337 (schema 3 + Home selectors). Canvas exported to `docs/app/design/canvas/`.

## Phase 0 findings to carry into Phase 1 (verified by the manager)
- Web CSP in app/index.html has no font-src (default-src 'none'), so bundled fonts are blocked until `font-src 'self'` is added; fonts must also join the sw.js shell list.
- Native has 3 tabs (home/library/profile, native/src/core/nav.ts:9); the design has 4 (Home / For You / My List / Me). Header logo is still the ROOM 12 mark (native/src/components/brand/Logo.tsx:14).
- core/home.{js,ts} have no UI consumer on either platform (only tests).
- AppState v1 is single-series (myList boolean, likes as episode numbers); load drops unknown fields, so per-series state needs a schema change (affects sync.ts and state tests).
- Live catalog has one series and no release dates, badges, shelves, featured or synopsis.
- Copy files disagree with designs (~15 native, 22 web) and app/data/copy.json != docs/app/design/copy.json.
- Not installed (native): expo-notifications, clipboard, expo-sharing, expo-localization; expo-font comes only via expo.

## Manager to-do (between waves)
- DONE (after W1-10/11): privacy copy names `r12:v2`; web privacy texts say Reset also clears settings (spec 2.23).
- Native privacy/reset texts (`privacy_body*_native`, `home_reset_confirm_native`) still say Reset clears demo unlocks and keeps preferences. Native resetDevice keeps unlocks in every mode and resets v2 settings, while `r12:ui` prefs are separate. Web money-on `resetDemo` still clears unlocks; native removed `resetDemo`. Reconcile in W3-03 (money stays off, so no user sees it now).
- Brand: native Logo now draws mark.svg exactly (pinned by fonts.test). render_icons.py draws the outer ring around (256,256) instead of (281,256), so the PNG app icons are off-centre vs mark.svg/icon.svg. Ask owner, then fix render_icons.py and regenerate app/icons + native/assets/images. Retire native/assets/brand/build_icons.py (it would overwrite geometry.ts) and the old ROOM 12 SVGs there (W3-02).
- Native: 31 `fontWeight` uses in old screens/components still on the system font; Wave 2c screens use `type.*` only.
- Native packages: `npx expo install` fails on an old react-dom 19.3.1 / react 19.3.0 peer conflict; install with `npm install --force <pkg>@<expo version>` (never --legacy-peer-deps: it drops react-dom and Metro config). expo-doctor: expo 58.0.25 vs ~58.1.1 and patch drift (not acted on).
- Optional copy key "See all {title}" for distinct shelf link names (W2-01).
- Batch A follow-ups (fix round): catalog has no alt-text field for hero/key art (propose `heroAlt`/`posterAlt` + `hero_art_alt`); tile names lack episode titles (`tile_aria`/`tile_watched_aria` have no {title}; spec wants it; board cases pin today's text); optional keys `hero_dot_series_aria`, `shelf_back_aria`; `meta_episodes` has no plural ("1 episodes"); date formatting differs per screen (no shared helper); native: tab bar not hidden while the Search keyboard is up (Root change), Cancel focus back to Home search (HomeTab), DcSheet has no closeLabel/returnFocusRef wiring; web skeleton never shown (app.js only renders Home with a catalog); detail_meta hard-codes "Free" (money-on).
- Rename native `AppState`/`ViewState` once `state.ts`/`progress.ts` retire (W3-02). Web `flow.js resetProgressOnly` is now unused by app.js (W3-01).
- Maybe a copy key for the bare range tab label "1–25" (W1-06; only `sheet_episodes_range` exists) — decide in W2-38 / web sheet WP.
- DONE: pending W1-07 markers removed (9e6ec07).
- W1-11: add `r12:v2` to native persist.ts KEYS (W1-02 report).
- Add copy keys later WPs need (from W1-01 report): about_rule_authorship (Q17), reminders section heading + remove-reminder aria label (Q9), language/caption option "English", speed labels if not formatted in code, D-settings caption preview line, native share text if different, player "Captions" accessible name once native shows "Captions" instead of "CC".
- W1-11 must wire the 10 `*_native` keys (until then native shows web wording for privacy/reset/settings title/library title).

## Conventions fixed by Wave 1b (later WPs follow these)
- `historyGroups(..., tzOffsetMin)`: minutes EAST of UTC; callers pass `-new Date().getTimezoneOffset()`.
- `dueReminders` rows carry `{seriesId, n, id}` and go straight into `takeDueReminders(s, rows)`.
- `upNextPlan` takes the flow `nextActionFor` result `{type, n}`; only `type:"play"` can count down (5 s, `UP_NEXT_MS` in detail.*). Native `playerUi.ts` still has 3000 until W2-36.
- `homeSections` opts are `{windowDays, max, genre, sort}`; `heroItems` is an alias of `heroSlides`.
- `resetDevice` keeps `firstRunDone` and clears `tipsDismissed` (spec 2.23 + ADR); spec 3.2's "clears firstRun/tips" line is stale (doc fix in W3-03).

## RESUME POINT (paused by the owner again, 2026-12-05)
- Last WP commit: 5794782 (W2-03). Waves 1, 2a, 2b done. Tree clean; the 12 stopped Wave 2c agents wrote nothing.
- Next: Wave 2c in two batches (8 GB machine; native agents run `npx jest --maxWorkers=2`). Batch A: W2-10, 11, 12, 13, 15, 18 (web) + W2-30, 31, 32, 33, 35, 38 (native). Batch B: W2-14, 16, 17, 19, 20, 21 (web) + W2-34, 36, 37, 39, 40, 41, 42 (native).
- Common briefs: docs/app/briefs/WEB_2C.md and NATIVE_2C.md. Key facts: ctx = {t, tm, store, catalog (v3), now, go, back, toast(msg,{action,replace}), openSheet, layout}; sheets render(#sheets, ctx, {...params, name, inertEls}) -> {close}; overlay render(#playerOverlay, ctx, {name, seriesId, n}) -> true; no new ui/ files (SHELL); native props {params, dispatch, nav, scrollTop}, useApp().fullCatalog is v3, old screens keep Root adapter props; copy keys only, missing -> Needs-manager.
- Open owner question: regenerate PNG app icons to match mark.svg (even ring)?
- Per WP: rerun web + native suites and the gate on a snapshot, commit only that WP's files, push with the gh credential command in decision 6.
