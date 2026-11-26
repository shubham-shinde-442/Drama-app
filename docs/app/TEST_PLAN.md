# ROOM 12 app: TEST PLAN (pass 1 = logic)
Run: `node --test app/tests/*.test.mjs` (or `cd app && node --test`). Note: Node 24 does not accept a bare directory argument (`node --test app/tests/` fails with MODULE_NOT_FOUND). Result 2026-11-14: 109 tests, 109 pass, 0 fail.

## Unit-tested (app/core, no DOM)
| Module | Covered rules (AC) |
|---|---|
| time | m:ss / h:mm:ss, bad input, `aria-valuetext` "0:23 of 1:12", seek clamp 0..duration (AC-12) |
| router | parse/build `#/`, `#/watch/N`, `#/unlock/N`, invalid -> home (flagged), round trip, `resolveRoute` (locked -> unlock, soon/unknown -> home, open unlock -> watch) (AC-35) |
| entitlements | freeEpisodes from config, weekly pass exactly 7 days (boundary), coin unlock = one episode only, idempotent, soon never open, garbage tolerated (AC-31, 33) |
| state | `r12:v1` defaults, per-field repair, unknown/missing version reset, pass cap at now+7d, v0 migration (r12_unlocked/progress/last) and old-key removal, v1 wins over v0, blocked/throwing/failing storage, reset demo (AC-34, 56, 57) |
| store | persistence, subscribers, memory fallback, one-time storage notice, injected clock expiry |
| progress | 5 s save throttle + force, resume rule (3 <= t <= duration-3), per-episode writes (AC-18), ended clears + sets last (AC-17), `nextAction` play/paywall/soon/end, `homeTarget` (AC-2, 3) (AC-16, 20-23) |
| catalog | schema 1, series/episode fields, safe paths, captions "burned"/.vtt, collects all errors, junk -> error result, zero episodes -> ok + `empty` (AC-52, 53, 48); shipped `app/data/catalog.json` validates |
| vtt/captions | BOM, CRLF/CR, missing hours, ids, settings, NOTE/STYLE/REGION, tags/entities, bad cues, bad input -> [], active cue boundaries/overlap; captions default ON, mode on/off/unavailable |

## NOT unit-testable: pass 2 / QA must check in a browser (360x640, 412x915, 430x932, 640x360, 1280x800)
- Wiring: every UI action goes through core (no logic in handlers); `video.currentTime` seeks use `resumeTime` on `loadedmetadata`; saves use `shouldSave` and `force` on pause, `visibilitychange` hidden, `pagehide`.
- History: home -> watch adds 1 entry; Next/auto-advance use `location.replace` (0 added); Back from watch = home in one press; Esc on home does nothing; paywall closes with one Back (AC-36..40).
- Paywall: dialog semantics, `inert` background, focus trap, focus return, unlock lands in requested episode, "Unlocked (demo, nothing was paid)." announced (AC-24..33).
- Player: error/stalled (10 s) message, release of `src` on leave, autoplay-blocked state, mute persistence, CC toggle + app-rendered captions from `activeCue` on `timeupdate`, VTT 404 -> unavailable, burned episodes -> CC disabled (AC-10..15, 54).
- Storage: with cookies blocked / private mode the app works and shows the notice once; corrupt `r12:v1` in DevTools does not break load; legacy v0 keys migrate once.
- Catalog failures: network error, 404 HTML, invalid JSON, zero episodes ("No episodes yet.") with Try again (AC-52, 53).
- Clock: weekly pass expiry via `?test=1` clock hook (localhost only) or by editing `weeklyUntil` in storage.
- A11y/visual: seek slider `aria-valuetext`, 24/44 px targets, contrast, reduced motion, 320 px at 400% zoom, cover/contain rule (D-2).
- Offline/service worker (AC-58) once sw.js exists.
