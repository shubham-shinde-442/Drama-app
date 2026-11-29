# Integration check, 2026-11-29

Branch `free-launch-mode`, working tree not committed. This checks the work of agent A (Phase B sync core) and agent B (web likes / My List parity) run together for the first time.
Read-only run. Only this file was written. `dist/web` was built for the check and then deleted (`dist/` is left empty and is gitignored by `.gitignore:12`).

**Verdict: GO for committing.** No blocking defect was found. Three minor notes are listed at the end. None of them blocks a commit.

## 1. Test and gate runs

| # | Check | Exact command | Result | Status |
|---|---|---|---|---|
| 1.1 | Web unit tests | `node --test app/tests/*.test.mjs` | 212 tests, 212 pass, 0 fail, 0 cancelled, 0 skipped | PASS |
| 1.2 | Native typecheck | `cd native && node_modules/.bin/tsc --noEmit` | exit 0, no output | PASS |
| 1.3 | Native tests | `cd native && node_modules/.bin/jest --ci` | 31/31 suites, 387/387 tests | PASS |
| 1.4 | Security gate (dev) | `sh scripts/security/run-all.sh` | exit 0, `ALL OK`. check-bundle: 61 files, 0 problems. check-placeholders: 2 WARN (the REPORT_EMAIL placeholder in `app/core/report.js` and `native/src/core/report.ts`). scan-secrets: 438 files, 0 findings. node 212/212. tsc OK. jest 31/31, 387/387 | PASS |
| 1.5 | Security gate (release) | `sh scripts/security/run-all.sh --release` | `FAILED` (expected). check-bundle: 61 files, 5 problems: `.DS_Store`, `tests/`, and the placeholder media for episodes 1, 2 and 3. check-placeholders: 2 FAIL (REPORT_EMAIL, web and native). scan-secrets: 0 findings. node 212/212. tsc OK. jest 387/387 | PASS (all red items are on the expected list, nothing else is red) |
| 1.6 | Web build | `node scripts/build-web.mjs` | `build-web: 39 files -> dist/web`, plus BUILD_MANIFEST.txt (40 files) | PASS |
| 1.7 | Build output is clean | `find dist/web \( -name tests -o -name '.*' -o -name '*.map' -o -name '*.test.*' \)` | 0 matches | PASS |
| 1.8 | Delete the build | `rm -rf dist/web` | removed. `dist/` is empty and gitignored | done |

## 2. Integration checks

| # | Check | How | Result | Status |
|---|---|---|---|---|
| 2.1 | Web state shape matches what sync expects | Read `app/core/state.js:10,29-31,51-52,115-122` and `app/core/sync.js:154,165,180-182,216-221,236-244` | `likes` is a sorted, de-duplicated array of positive integers (`number[]`). `myList` is a boolean. sync.js reads them with `likesOf` (an array filtered by posInt) and `myList === true`, and writes back the same shapes | PASS |
| 2.2 | Web state.js round trip through web sync.js (scratch probe outside the repo) | sanitizeState, then toggleLike/toggleMyList, then noteLocalChange + dirtyRecords, then snapshotToRecords, then applyRecords on a fresh defaultState, then re-sanitize | dirty records `like/r12/2=true`, `myList/r12=false`. Round trip gave likes `[1,2,3]` (all numbers) and myList `false`. Re-sanitizing gave the same value. `firstSignInMerge` returns `{state, meta, toPush, backup, reset}` | PASS |
| 2.3 | Web state matches native state (scratch probe: native `state.ts` + `entitlements.ts` transpiled with the repo's own typescript) | 7 sanitizeState inputs (null, `{}`, bad types, 5000 likes, wrong version), 8 like/list toggles, then resetDemo, outputs compared as JSON | 0 differences | PASS |
| 2.4 | Native AppContext | `native/src/state/AppContext.tsx` uses `AppState` from `core/types.ts:41,43` (`likes: number[]`, `myList: boolean`). Its diff only adds a Retry for boot | same shape | PASS |
| 2.5 | Generated JS matches its TS source | the jest test `native/src/__tests__/sync.test.ts:224` (sync.js and fakes.js are an exact transpile of their TS) passed in 1.3 | no drift | PASS |
| 2.6 | `ports.js` matches `ports.ts` (not covered by the drift test) | Compared `app/core/ports.js:3` `ERR_KINDS` with `native/src/core/ports.ts:3` `ErrKind` and with `app/core/sync.js:393` | the same 7 kinds in the same order | PASS |
| 2.7 | Every module that app.js imports is in the sw.js SHELL | Followed the full import graph from `app/app.js` (router, store, state, catalog, entitlements, flow, dialog, player, time, progress, vtt, captions, report) and compared it with `app/sw.js:4-7` | all 13 are in SHELL. `core/report.js` was added in this change and the cache was bumped v4 to v6. accounts.js, sync.js, ports.js and fakes.js are not imported by the app, so they do not need to be in SHELL | PASS |
| 2.8 | DOM ids and copy keys | Ids used by app.js, player.js and dialog.js through `$()` / getElementById, checked against index.html. tm/t keys checked against copy.json | 68 ids used, 0 missing from the 85 in the HTML. 41 copy keys, 0 missing (`report_reason_` and `ep_tag_` are prefixes that are built at runtime) | PASS |
| 2.9 | Tests that only passed in isolation | Each of the 20 web test files run alone. jest run with `--runInBand` and with `--randomize` (seed 112150765) | The single-file runs add up to 212, the same as the combined run, with 0 failures in any file. jest gave 387/387 both times | PASS |
| 2.10 | Catalog monetization is "off" | `grep monetization app/data/catalog.json native/src/data/catalog.json` | both files have `"monetization": "off"` at line 10 | PASS |
| 2.11 | accountsEnabled is off by default | Web: `app/core/accounts.js` is on only with `<meta name="r12-accounts" content="true">`, and index.html has no `r12-accounts` meta (also checked by `app/tests/accounts.test.mjs:17`). No app code imports accounts.js. Native: `native/src/core/accounts.ts` needs `expo.extra.accountsEnabled === true`, and `native/app.json` has no `extra`/`accountsEnabled` and is not modified | OFF on both | PASS |
| 2.12 | No new dependencies | `git diff HEAD -- '*package*.json'` | 0 lines. `native/package.json` and `native/package-lock.json` are unchanged and are the only package files | PASS |
| 2.13 | No secrets | scan-secrets (438 files, 0 findings). A regex grep of every changed and untracked file for hf_ / sk- / AKIA / AIza / ghp_ / xox / PRIVATE KEY | 0 hits. `scripts/security/secrets-allowlist.txt` has no entries, only its header comment | PASS |
| 2.14 | No stray files | `git status --porcelain --untracked-files=all` checked for orig, rej, bak, swp, tmp, old, log, `~`, scratch, backup and copy names | None. The only matches were `copy.json` / `copy.ts` / `copy.test.mjs`, which are real files. `.DS_Store` exists in `./`, `app/`, `episodes/` and `assets/`, but `.gitignore:8` ignores it and build-web leaves it out | PASS |

## 3. Local server smoke test

The server was `node docs/app/tools/serve.mjs <port> <dir>` on 127.0.0.1, ports 18741 and 18742. Both were stopped afterwards, and `lsof` showed 0 listeners.

| Root | SHELL entries + sw.js returning 200 | `tests/state.test.mjs` | `core/fakes.js` | `media/ep1.mp4` with Range 0-99 | Status |
|---|---|---|---|---|---|
| `app/` | 27/27 (all 26 SHELL entries, including `./` and index.html, plus sw.js) | 200 (dev root, expected) | 200 | 206 | PASS |
| `dist/web` | 27/27 | 404 (left out, correct) | 200 | 206 | PASS |

## 4. git status by area

72 paths in total: 25 modified and 47 untracked (counted with `--untracked-files=all`).

| Area | Modified | Untracked |
|---|---|---|
| Root | `.gitignore` (adds `dist/`) | (none) |
| Web app (B, plus report) | app.js, core/flow.js, core/state.js, core/store.js, data/copy.json, index.html, style.css, sw.js (11 paths, the 3 tests included) | core/accounts.js, core/report.js |
| Web sync (A) | (none) | core/sync.js, core/ports.js, core/fakes.js |
| Web tests | copy, flow, state | accounts, build, library, report, security, sync (6) |
| Native | `__tests__/nav.test.ts`, core/episodes.ts, core/nav.ts, data/copy.json, data/copy.ts, screens/Home, Player, Root, Simple, tabs/Profile, tabs/logic.ts, state/AppContext.tsx (12) | core/accounts, fakes, ports, report, sync (.ts), screens/ReportSheet.tsx, and the tests accountsFlag, freeLaunchUx, report, sync (10) |
| Shared fixtures | (none) | delete.flow, report, sync.firstsignin, sync.merge, sync.state, sync.wire (.cases.json) (6) |
| Scripts | (none) | build-web.mjs and security/ (check-bundle, check-placeholders, scan-secrets, run-all.sh, headers.example, secrets-allowlist.txt) (7) |
| Docs | tools/serve.mjs | 13 docs (PHASE_B_DESIGN, PRODUCTION_READINESS_PLAN, RELEASE, LEGAL_AND_STORE_DRAFTS, RESEARCH_*, SECURITY_HEADERS, adr/009, critics/2, reviews/3) |

## 5. Minor notes (not blocking)

1. **The production web build ships test-only and unused modules.** `dist/web` contains `core/fakes.js` (in-memory fake adapters for tests), plus `core/sync.js`, `core/ports.js` and `core/accounts.js`, which the app never imports. Nothing loads them, so they are harmless now, but fakes.js should not be deployed. The cause is `scripts/build-web.mjs:16-18` (`excluded()` leaves out only `tests/`, dotfiles and maps). Suggestion: also exclude `core/fakes.js`.
2. **Small TOCTOU in the dev server.** `docs/app/tools/serve.mjs:20` checks the realpath with `fs.stat(real)`, but `:30` and `:34` stream the non-resolved `file`. If a symlink is swapped between the check and the read, the check can be bypassed. This is a localhost-only dev tool, so the risk is low. Suggestion: stream `real`.
3. **ports.js has no automated drift check.** `app/core/ports.js` is written by hand and is not part of the transpile test at `native/src/__tests__/sync.test.ts:226`. The two match today (2.6). `sync.js:393` also keeps its own copy of `ERR_KINDS`.

Still open for release (expected, already tracked by `--release`): real episode media, a real REPORT_EMAIL, and a deploy that leaves out `tests/` and `.DS_Store` (the build script already does this).
