# Independent review: free launch (monetization flag), 2026-11-29
Reviewer: independent, read-only. Baselines re-run: `node --test app/tests/*.test.mjs` 141 pass; native `tsc --noEmit` clean, `jest` 301 pass. Adversarial scripts lived only in the scratchpad.
Overall: the flag core is sound. "demo" behaviour matches HEAD on every path I traced, entitlements are never written in "off", deep links are safe. One real offline bug (F1) and several drift/test gaps.

## Findings

### F1 HIGH (CONFIRMED) - service worker does not precache `core/flow.js`; offline launch breaks
`app/sw.js:5-8` (SHELL list) vs `app/app.js:5` (`import ... from "./core/flow.js"`). `SHELL_PATHS` is an allow-list; any path not in it is not intercepted or cached (sw.js:17). flow.js is a new module and is absent. Scenario: user installs the PWA, goes offline, opens it: app.js (cached) imports flow.js (never cached, fetch passes through) -> module load fails -> blank app. Online it works, so no test or manual check noticed. `app/tests/manifest.test.mjs` only checks icons are precached; nothing checks that every `import` in the shell is in SHELL.
Fix: add `"core/flow.js"` to SHELL. Add a test that statically walks `import ... from "./..."` in app.js/player.js/dialog.js/core/*.js and asserts each resolved path is in SHELL (this class of bug will recur on every new module).

### F2 MED (CONFIRMED) - web `privacy_owner_todo` has no `_free` variant; "off" mode still shows money-related copy
`app/data/copy.json:78` ("...once accounts, payments or analytics exist"), rendered via `tm()` at `app/app.js` legal route. Native has `privacy_owner_todo_free` (native copy.json:150) and a test that scans `_free` keys for money words (`homeView.test.ts:64`); web has neither the key nor any copy test. Mild (future tense, owner-only todo), but it is exactly the "off still shows money copy" class. Also `app/index.html:9` meta description and `manifest.webmanifest` description still say "Demo build." (LOW, same class).
Fix: add `privacy_owner_todo_free`; port the "every _free key has a base key and no money words" test to `app/tests/` (also catches below).

### F3 LOW (CONFIRMED) - web copy key `ep_tag_free` collides with the `_free` suffix convention
`app/data/copy.json:25`. It is the "Free" tag label, but `tm(k)` treats any `X_free` as the variant of `X`. A future `tm("ep_tag")` would silently pick the Free label in off mode. The web has an orphan `_free` key (no `ep_tag` base). Rename to `ep_tag_free_label` or use a different suffix (e.g. `__off`).

### F4 MED (CONFIRMED) - web<->native drift: shared fixtures cover only entitlements and catalog, not flow
`shared/contract/` has `catalog.cases.json` and `entitlements.cases.json`; both suites consume them (web `catalog.test.mjs:44`, `entitlements.test.mjs:116`; native `catalog.test.ts`, `entitlements.test.ts:116`). Good. But next-action / home-target / row decisions are two independent implementations: web `core/flow.js` (re-implements) and native `episodes.ts` (wraps `progress.nextAction` and maps paywall->play when off; `targetFor` re-implements homeTarget). Parity is only asserted per side against that side's own `progress` module (`flow.test.mjs:20,29`, `homeView.test.ts:38`), never web-vs-native. Nothing guarantees `#flow.js nextActionFor` == `episodes.ts nextActionFor`. Also `resetProgressOnly` is copy-pasted (flow.js:41 / homeView.ts:27) and `isSafePath`/`validateCatalog` are byte-duplicated (catalog.js / catalog.ts).
Fix: add `shared/contract/flow.cases.json` ({catalog, state, now} -> {nextAction per n, homeTarget}) consumed by both; include modes off/demo/live/absent.

### F5 MED (CONFIRMED) - two production-dead implementations kept alive only by tests
Web `progress.nextAction` / `progress.homeTarget` are no longer called by `app.js` (replaced by flow.js); native `progress.homeTarget` is unused by screens (`targetFor` replaced it); native `isOpenFor`-style `watchable` duplicates web `isOpenFor`. Web `flow.isOpenFor` is exported but used only internally. They now serve as parity oracles, which is defensible, but the comment in flow.js says "equal progress.js" and the real invariant is only tested in demo/live. Risk: someone fixes a bug in one and not the other.
Fix: either make flow.js delegate to progress.js with a mode (native's wrapper approach: `nextActionFor` is 2 lines and cannot diverge), or delete the oracle once shared fixtures (F4) exist. Preferred: make web `nextActionFor` the same thin wrapper as native; `homeTargetFor` could take an `isOpen` predicate parameter in progress.js so there is one implementation per platform.

### F6 LOW (CONFIRMED) - `sources[]` https URLs are barely validated (currently inert)
`app/core/catalog.js:55`, `native/src/core/catalog.ts:63`. Adversarial run (scratchpad `adv.mjs`) accepted: `https://`, `https://a b`, `https://user:p@evil/x`, `https://\u0000`, and any `type` string including `<script>`. Relative paths are strict and correct (rejected: `../`, `a/../b`, `//evil.com/a`, `/a`, `javascript:`, `data:`, backslash, `%2e%2e`, `%2f`, `%5c`, control/bidi chars, `?`, `#`, `./`; double-encoded `%252e` and overlong `%c0%ae` pass but are not traversal at a single-decode static server). Today nothing consumes `sources`, and the CSP (`media-src 'self'`) would block cross-origin anyway, so there is no live exploit. The moment a player reads `sources`, userinfo URLs / absolute external hosts will be accepted by the validator but blocked by CSP, and `type` flows to `video.canPlayType`/`<source type>`.
Also: `out.sources = e.sources` copies the raw array (extra fields, prototype-shaped objects) into the validated catalog; sources on a non-playable (no `video`) episode are silently dropped without error.
Fix: parse https with `new URL`, require no username/password, hostname non-empty, no control chars; restrict `type` to `^[a-z]+/[a-z0-9.+-]+$` (or an allow-list); clone to `{src,type}` only. Add shared-fixture cases for these.

### F7 LOW (CONFIRMED) - `moneyOn` fail-safe direction
`app/core/entitlements.js:32`, `native/.../entitlements.ts`: only the literal `"off"` turns money off; unknown/`"OFF"`/`null` -> money on. Verified. Direction judgement: for a free launch a typo yields a visible demo paywall (annoying, but never gives away entitlements or hides a paid wall later), which is the safe direction for the future "live" mode, and `validateCatalog` rejects unknown strings (`catalog.js:30`) so the catalog path cannot reach it. Only direct callers of `isOpen/episodeAccess` with a bad mode string would hit it. Acceptable; add one test pinning `moneyOn("OFF") === true` as documented behaviour, and note the tradeoff in the design doc (the doc says "absent => demo" but not "unknown => demo").

### F8 LOW (PLAUSIBLE) - flash of demo footer/paywall markup before catalog loads
`app/index.html:101` (`#demoNotice`) and `#paywall` exist in static HTML; `applyMode()` (`app.js:197`) removes/hides them only after `fetch(catalog)` resolves. Screen readers or a slow network could expose "demo paywall" copy briefly; with JS disabled the notice is hidden-by-default only if the screen is. Not reproduced in a browser. Fix: ship `hidden` on `#demoNotice` and let `applyMode` unhide in money mode.

### F9 LOW (CONFIRMED) - default `money = true` global in app.js until `applyMode`
`app/app.js:11`. If `render()` runs for a bad/failed catalog it takes the demo branch; harmless since the error screen returns first, but it contradicts "off by default" semantics. Cosmetic.

### F10 LOW (CONFIRMED) - web and native catalogs already differ
`diff app/data/catalog.json native/src/data/catalog.json`: native has `durationSec` on all three episodes, web has none (pre-existing; durationSec is not in the diff). Both claim `schema: 2`/`monetization: "off"`. There is no test that the two shipped catalogs agree on series fields and episode ids, so flipping `monetization` in one and not the other is possible (the flag is the single most important switch of this change and lives in two files).
Fix: either a parity test on `series`+`episodes[].n/video/captions` or generate one from the other.

### F11 LOW (CONFIRMED) - dev server follows symlinks, no hidden-file filter
`docs/app/tools/serve.mjs:17-19`. Path traversal itself is correctly prevented (`decodeURIComponent` + `path.normalize` + `startsWith(root + sep)`; NUL rejected; binds 127.0.0.1). A symlink inside `app/` pointing outside is followed (`fs.stat` follows). Also `"/..%2f"` decodes then normalises to inside root. Fine for a local dev tool; mention only. Not tested for `%2e%2e/` or backslash; recommend one test or `fs.realpath` check.

## Verified OK (traced, with evidence)
- "off" never reaches paywall/lock/coin UI: web `resolveRoute` maps unlock->watch (router.js:35-37), `nextActionFor` cannot return paywall for open items, `app.js` `r.name === "unlock" && money` guard, `#paywall` removed; native reducer ignores `closePaywall`/`unlock` (nav.ts:35), `Root.tsx:59` second guard, `Player` plan is built from `nextActionFor` so `locked` is never true, Library hides Unlocked. Tags: only "Soon" decorated.
- "demo" vs HEAD: `resolveRoute`, `openEpisode`, home rows, `nextAction`, `homeTarget` identical results (flow/home parity tests plus my read of the diff). `live` equals demo (pinned).
- Entitlements never mutated or cleared in off: `episodeAccess/isOpen` are pure; reset in off uses `resetProgressOnly`; test at `entitlements.test.mjs:~100` asserts snapshot unchanged. Resetting in off keeps entitlements (intentional).
- Deep links: `parseHash` rejects `1e3`, `007`, `%31`, `__proto__`, `999999999`, fullwidth digits, negative, trailing path/query; all -> home. No `innerHTML`/`insertAdjacent`/`document.write` anywhere in `app/*.js`; catalog and copy strings go through `textContent`; `src` assignments are values already passed through `isSafePath`.
- CSP (`index.html:6`) still strict: `default-src 'none'`, no `unsafe-inline`, `connect-src 'self'`, `object-src 'none'`, `base-uri 'none'`. The new apple-touch-icon is `img-src 'self'`-compatible.
- SW: scope is the allow-list only, same-origin GET only, cache key strips query (no query-string cache poisoning), only deletes `r12-shell-*` caches, cache name bumped to v3. Manifest valid, icons exist with correct sizes (tested).

## Not reviewed / could not verify
- No browser run: PWA install, iOS add-to-home-screen icon, offline behaviour (F1 inferred from SW code, traced not executed), VoiceOver/TalkBack, real device native build.
- Concurrent a11y edits in `native/src/components/**` ignored as instructed.
- CSS/visual claims (20px play-mark overlap fix at 320x256) not verified.
- Legal wording ("free to watch", privacy text) and store-listing implications not assessed.
- Did not diff every native screen against HEAD line by line (Home.tsx, EpisodesSheet.tsx, Library.tsx skimmed via greps); the "demo unchanged" conclusion for native screens rests on the pure-core tests plus targeted reads.
