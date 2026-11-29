# Integration check after the red-team fixes (2026-11-29, post-fix)

Scope: the four fix agents' work (build/tooling, sync core, web robustness, native robustness) against
`docs/app/reviews/REDTEAM_REPORT_2026-11-29.md`. Read-only run: no project file changed except this one.
The owner's server on 127.0.0.1:8090 was left running. My probe server (port 18931) was stopped.

**Verdict: GO for commit.** There are no blocking defects. Three non-blocking items are listed at the end.

## 1. Gates

| Check | Result |
|---|---|
| `node --test app/tests/*.test.mjs` | 267/267 pass |
| `native: tsc --noEmit` | clean |
| `native: jest --ci` | 32 suites, 412/412 pass |
| `native: jest --ci --runInBand --randomize` (seed 1399434588) | 412/412 pass |
| `sh scripts/security/run-all.sh` | ALL OK. check-bundle 0 problems, scan-secrets 447 files with 0 findings, placeholders WARN only |
| `sh scripts/security/run-all.sh --release` | FAILED with only the expected items: `.DS_Store`, `tests/`, the placeholder media of episodes 1, 2 and 3, and 2 placeholder `REPORT_EMAIL` (web and native). Secrets, tests and typecheck all green |
| `node scripts/build-web.mjs` | 35 files. It left out `core/accounts.js`, `fakes.js`, `ports.js` and `sync.js` (nothing imports them, or they are test-only). dist/web holds no `tests/`, no dotfiles, no `.map` and no `fakes.js`. All 26 sw.js SHELL entries are present. dist/web was deleted afterwards |

## 2. RT-01..RT-15: regression tests and PoC re-runs

The PoCs were re-run from `.../scratchpad/redteam/`. A PoC asserts that the bug exists, so **a failing PoC means the bug is fixed**.
The original `poc_build.test.mjs` now fails only because its sandbox lacks the new `scripts/security/release-media.mjs` (ERR_MODULE_NOT_FOUND). That failure proves nothing, so I re-ran it as an adapted copy, `.../scratchpad/redteam2/poc_build2.test.mjs`. The copy also copies `release-media.mjs`, `app/core/catalog.js` and a stub `sw.js` into the sandbox.

| ID | Regression test (file: name), all passing | PoC now | Notes |
|---|---|---|---|
| RT-01 | `app/tests/build.test.mjs`: "RT-01 safeOutDir: refuses /, the repo, app/, native/...", "...symlink inside dist...", "...non-empty folder that is not a previous build...", "RT-01 build(): never deletes a folder outside distRoot...", "RT-01 CLI: --out native, --out ../sibling and --out . are refused..." | build-1 and 1b FAIL (fixed): exit 2, `precious.txt` and `App.tsx` intact. Manual runs of `--out /`, `.git`, `..`, `dist` and `dist/../app` were all refused | build-1c still "passes" because it only evaluates the old predicate, never the script. This is expected |
| RT-02 | `build.test.mjs`: "RT-02 build(): captions/poster on a coming-soon row count as unreferenced and are refused", "...invalid catalog is refused"; `security.test.mjs`: "bundle RT-02: media referenced only by a coming-soon row is not counted, even in --release", "bundle RT-02: an invalid catalog is reported" | build-2 FAIL (fixed): "unreferenced media (no released episode uses it): media/ep2.jpg, media/ep2.vtt" | Both scripts share `releasedMedia()`, built on `validateCatalog`. RT-17 is fixed as well (build-3 now exits 0, and the test "RT-02 build(): local sources[] of a released episode are referenced") |
| RT-03 | `app/tests/scan-secrets.test.mjs`: "RT-03a" long lines, "RT-03b" Stripe, "RT-03c" JWT, "RT-03d" unquoted KEY=value, "RT-03e/f" UTF-16 and keystores, plus false-positive, no-value-leak and allow-list tests | All 6 evasions FAIL (fixed). The control still passes | |
| RT-04 | `app/tests/sync.test.mjs` and `native/src/__tests__/sync.test.ts`: "RT-04 lost update: an edit made while a push is in flight stays dirty and is pushed next"; shared contract "sync.state applyPushResult (RT-04: only what was sent is cleared)" | sync-1 FAIL (fixed) | |
| RT-05 | "RT-05 / RT-06 clock faults never stall sync and never hot-loop" (web and native) | sync-2 FAIL (fixed) | |
| RT-06 | same test; contract cases "RT-06 NaN/Infinity local clock", "NaN now leaves meta untouched" | sync-3 FAIL (fixed) | |
| RT-07 | "RT-07 slow device clock: a finished episode does not come back (skew learned on pull...)", "RT-07 a correct clock that was offline for a week..."; contract "noteServerClock (RT-07 clock skew)" | sync-4 still passes (expected) | The PoC drives the fake server directly and never calls the new `noteServerClock` path. The real end-to-end proof needs a future Phase B runner against a real backend |
| RT-08 | "RT-08 fake server: same key and t with a different value is stored...", "RT-08 contract: every accepted record is readable with the pushed value" | sync-5 FAIL (fixed) | |
| RT-09 | "RT-09 sign-out then a different user: the old user's data and queue never reach the new account"; contract `sync.firstsignin` RT-09 cases; `delete.flow` "RT-09 deleted" | sync-7 still passes (expected) | The PoC uses the old first-sign-in call without `prevUserId` and quarantine. The fix lives in `metaForSession`, so the PoC does not reach it. It needs a future runner wired to real sign-in |
| RT-10 | "RT-10 server contract: after deleteAllData the server refuses writes for that user"; contract "delete.flow metaAfterDelete / cancelDelete (RT-10 pause...)" | sync-8 still passes (expected) | The PoC checks `NO_EFFECTS` and planSync directly. The pause is now applied by `metaAfterDelete`. Server refusal is a contract that a future real-server runner must run |
| RT-11 | `app/tests/copy.robust.test.mjs`: "RT-11: privacy text (both modes) names likes and My List and says what Reset keeps or clears", "RT-11: reset dialog has an unchecked 'also clear likes and My List' checkbox..."; `state.robust.test.mjs`: "RT-11: clearLikesAndList...", "RT-11: store.clearLikesAndList persists..."; native `stateRobust.test.ts` "RT-11 parity/reset" | The core PoC "reset: free-mode ... keeps likes" still passes (expected) | By design Reset still keeps likes and My List. The fix makes the copy accurate and adds an opt-in clear |
| RT-12 | `app/tests/serve.test.mjs`: "RT-12: openInside refuses a file swapped for an outside symlink...", "RT-12: no outside bytes leak while a file flips..." | TOCTOU PoC FAIL (fixed): 2 runs of about 230k and 244k requests leaked 0 times | |
| RT-13 | `serve.test.mjs`: "RT-13: dotfiles, .env, .git, tests/ and source maps are 404...", "...symlink ... type comes from the real file", "...security headers from headers.example are sent..." | `poc_serve.sh` (fixed): `/.env`, `/tests/` and `/sub/.env` return 404. `evil.html` returns 200 as `application/octet-stream` (the type comes from the real `upload.txt`). The headers now include CSP, nosniff, frame-ancestors and COOP/CORP. Traversal still gives 404/403 | |
| RT-14 | `app/tests/state.robust.test.mjs`: "RT-14 PoC: sanitizeState with 999 valid + 300k junk ... stays fast", "RT-14: sanitizeProgress caps at 1000...", "RT-14 PoC via loadState...", "...store commits stay fast..."; native `stateRobust.test.ts` "RT-14 state robustness / parity" | core PoC "sanitizeProgress is quadratic" FAIL (fixed) | See non-blocking item 1 |
| RT-15 | `copy.robust.test.mjs`: "RT-15: validCopy rejects null...", "...keeps only own string values", "RT-15 PoC: t() never throws and always returns a string", "...built-in fallback strings match copy.json", "...boot ... visible error screen with Retry" | `poc_copy.mjs` still throws (expected) | It copies the OLD `t()` verbatim, so it does not test the new code. The new `app.js` uses `validCopy()` and `makeT()`, and the RT-15 PoC test above covers them |

RT-16 and RT-18 are Info findings and were not in fix scope. Their PoCs still pass, which is expected.

## 3. Cross-agent consistency

- **Reset and privacy copy, web vs native.** These are not character-identical, and should not be: web mentions the browser cache (`r12-shell-*`), while native mentions the `r12:ui` key and sign-in data. They are consistent in meaning. Both say Reset keeps likes, My List and settings unless the user ticks "Also clear my likes and My List". `home_reset_also_clear`, `home_reset_done*`, `home_reset_demo*` and `privacy_title` are identical. Native has `_noacct` variants for when accounts are off, and `copyKey` selects them.
- **CSP.** The meta CSP in `app/index.html` equals `scripts/security/headers.example`, except for `frame-ancestors 'none'`. That directive is header-only (a meta tag cannot set it), so this is correct.
- **sw.js** is at `v7` (HEAD was `v6`). The SHELL list covers every module reachable from `app.js` (14 modules). Nothing is missing, either in `app/` or in the build.
- **Catalogs.** `monetization: "off"` in both `app/data/catalog.json` and `native/src/data/catalog.json`.
- **Accounts are off by default.** Web turns them on only with `<meta name="r12-accounts" content="true">`, and that tag is absent. Native turns them on only with `expo.extra.accountsEnabled === true`, and `native/app.json` has no such key.
- **package.json and lock files.** No changes against HEAD, and no new package files.
- **Secrets.** scan-secrets reports 0. A manual grep of the diff and the untracked files for live-key patterns found nothing. The test fakes are assembled at runtime.
- **Stray files.** None. `dist/` is ignored by git.

### git status by area

28 tracked files are modified (+2465/-186) and 8 are untracked.

- **Web app:** `app/{app.js,index.html,style.css,sw.js}`, `app/data/copy.json`, `app/core/{fakes,state,store,sync}.js`
- **Web tests:** modified `app/tests/{build,security,sync}.test.mjs`. New: `copy.robust`, `scan-secrets`, `serve`, `state.robust`
- **Native:** `native/src/core/{fakes,state,sync}.ts`, `native/src/data/copy.json`, `screens/tabs/Profile.tsx`. Tests: modified `__tests__/sync.test.ts`, new `__tests__/stateRobust.test.ts`
- **Shared contract:** `shared/contract/{delete.flow,sync.firstsignin,sync.state,sync.wire}.cases.json`
- **Build and security:** `scripts/build-web.mjs`, `scripts/security/{check-bundle,scan-secrets}.mjs`, new `scripts/security/release-media.mjs`
- **Docs:** `docs/app/{PHASE_B_DESIGN,RELEASE}.md`, `docs/app/tools/serve.mjs`, new `docs/app/reviews/REDTEAM_REPORT_2026-11-29.md`
- **Ignored for this check (research agent):** `docs/app/research/`

## Non-blocking items

1. **The RT-14 timing tests can flake.** They assert `took < 150` ms of wall-clock time. I ran the full native suite 8 times. In one verbose parallel run, "RT-14 state robustness > PoC: 999 valid + 300k junk..." failed. The other 7 runs, and every run alone, passed. This could turn `run-all.sh` red on a busy machine. Suggestion: a looser bound, or count operations instead of measuring time.
2. **`app/tests/serve.test.mjs` never deletes its `mkdtemp` folders.** About 95 `serve-*` folders have piled up in `$TMPDIR`.
3. **An orphan dev server is still listening.** PID 47011 runs `serve.mjs 23580 $TMPDIR/serve-sYLVkq` and has been up since 18:06, before this check started, so it was probably left by a fix agent's test run. I did not stop it because it is not mine. The owner can stop it.
