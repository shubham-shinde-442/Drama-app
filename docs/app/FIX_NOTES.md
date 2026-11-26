# Fix round notes (app/), 2026-11-14
Source: docs/app/reviews/standards.md (S-*) and security.md (X-*).

## Fixed
S-1 (`last` now set only by real watching or `ended`: new `recordPlayed`, `markOpened` removed; under 3 s nothing is saved), S-2, S-3 (name "CC, captions"), S-4, S-5, S-6, S-7, S-8, S-9 (new tests for `createDialog` with DOM stubs, `seekKeyTarget`, `backPlan`; app.js/player.js wiring is still browser-checked only), S-11, S-12, S-14 (unused copy keys removed from app/data/copy.json; design/copy.json untouched), S-17, X-3, X-4, X-5, X-6, X-8, X-9 (`default-src 'none'`, `object-src 'none'`, no `data:`, `referrer no-referrer`; trusted types not tried).
Also: VTT larger than 256 KB is treated as unavailable (X-6 cap); dead `fallbackFocus` removed (part of S-13).

## Deferred
- S-10 resume guard 2 s vs 3 s: the task rule (t < duration-2) conflicts with SPEC AC-16; needs an owner/lead decision.
- S-13 rest (unused `repaint`, `noticeShown`, `store.migrated`, `onRetryBack`): harmless, removal touches tested API; do with the next refactor.
- S-15 hard-coded values vs tokens, S-16(a,b,d,e) SW list test / timeout, S-18 copy fallback strings, S-19 pause on hidden (intent unverified), S-20 PNG icons (needs Chrome installability check).
- X-1, X-2, X-10 dev server and .DS_Store (outside app/), X-7 catalog type/length caps, X-11..X-26 info and Stage 2 contract items.

## QA fix round (DECISIONS "QA gate triage")
Fixed: AC-16 guard now 3 s at both ends (`resumeTime`: 3 <= t <= duration-3; tests updated first, incl. QA F-1 case 84.3 of 86.823; code comment and TEST_PLAN corrected, closes S-10). AC-27/42 deep-link paywall focus (home fallback focuses the requested row when the opener was body or hidden; `dialog.close` never "restores" to body). Q-A-1/Q-A-3 stage is now at least 360 px wide or the viewport width (video letterboxed), top row wraps, label no longer collapses; short viewports keep captions clear of the play mark. Q-A-4 label on a scrim chip. Q-C-2/3/4/5/6/7 and "Demo Demo" copy in app/data/copy.json (privacy mentions host IP/logs, r12-shell-* cache, complete owner to-do lists, no "contract or offer" sentence, "Suggested for ages 16 and up", AI footer limited to images/video/voices with script/music unconfirmed; paywall line now "Test only. ..."). Reset demo deletes only caches starting `r12-shell-` and its confirm text says so. Video is paused when the route becomes unlock. Manifest orientation lock removed. aria-valuenow/valuemax use floor like the valuetext. Reset dialog is `alertdialog` with title + aria-describedby.
Not fixed: Q-A-2 (audio description/transcript, owner decision), Q-C-1 re-check done only visually (below), Q-C-8/9 owner items, remaining low a11y items, Lighthouse, offline/service worker test. Known residual: at 320x256 while paused the 48 px play mark still overlaps the bottom of the caption box by about 20 px.
