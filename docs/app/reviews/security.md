# ROOM 12 app: SECURITY REVIEW (Stage 1 code + Stage 2 contract)
Reviewer: security agent, 2026-11-14. Scope: `app/` (index.html, app.js, player.js, dialog.js, sw.js, manifest.webmanifest, core/*.js, data/*.json), `docs/app/tools/serve.mjs`, `.claude/launch.json`, ARCHITECTURE section 6 and 9, SPEC. Nothing under `app/` was edited. Throwaway scripts live in the session scratchpad (`serve_test.mjs`, `serve_test2.mjs`, `validators.mjs`, `sw_sim.mjs`); they are not part of the repo.
Marks: **[verified]** = I ran it. **[read]** = from reading code only. **[unverified]** = not checked / external fact not re-verified.
The skills `security-and-hardening` and `security-review` were not loaded; this review is a manual pass.

## Verdict
**High findings open: NO.** Stage 1 has 0 high, 1 medium (X-3, service worker deletes other apps' caches) and a set of low/info items. The Stage 2 contract has 7 medium design gaps (X-17..X-23) that must be closed in the contract before anything is built; none is a defect in shipped code. The demo paywall is client-side by design and nothing in the UI or docs claims otherwise (X-14).

Counts: high 0, medium 8 (1 code, 7 design), low 12, info 6. Total 26.

## Findings

### X-1 low: dev server crashes on a NUL byte in the path, or on an unreadable file
- Where: `docs/app/tools/serve.mjs:11-16, 25, 29`
- Evidence **[verified]**: `GET /index.html%00` makes `fs.stat` throw `ERR_INVALID_ARG_VALUE` synchronously inside the request handler, the process exits and later requests get connection errors. A file with mode 000 passes `fs.stat`, then the unhandled `error` event on `createReadStream` kills the process (EACCES test). Any web page the developer visits could trigger the first one with `fetch("http://127.0.0.1:8080/%00", {mode:"no-cors"})` (not run from a browser; the raw-socket request is the proof).
- Impact: availability of a local dev tool only. No data exposure.
- Fix: `if (p.includes("\0")) return 400`; wrap `fs.stat` in try/catch; add `stream.on("error", () => res.destroy())` before `pipe`.

### X-2 low: dev server accepts any Host header, follows symlinks, sends no hardening headers
- Where: `serve.mjs:9, 13-17`
- Evidence **[verified]**: `Host: evil.example.com` returns 200 for `/data/catalog.json` (DNS-rebinding precondition). A symlink inside the root pointing outside is served (200, test used a scratch dir; the real `app/` contains no symlinks). No `X-Content-Type-Options`, no CSP header.
- Impact: low. Only the public static app files are reachable (root is `app/`, `docs/` is not exposed). Bound to 127.0.0.1 **[verified in source line 32 and by the listen log]**.
- Fix: reject requests whose `Host` is not `127.0.0.1:<port>` or `localhost:<port>`; `fs.realpath` the target and re-check the prefix; add `X-Content-Type-Options: nosniff`.

### X-3 med: service worker `activate` deletes every cache on the origin that is not its own
- Where: `app/sw.js:7`
- Evidence **[verified by simulation]** (`sw_sim.mjs` ran the real file with stubs): a cache named `other-app-cache-v7` was deleted on activate. The real-browser run could not be completed: the Browser pane refused to register the worker ("unknown error fetching the script", although curl returns 200 `text/javascript`), so the live behaviour is **[unverified]**.
- Impact: hosting is undecided (ADR-007). On any shared origin (a `user.github.io` style project page, `localhost:8080` reused by other dev projects) this app wipes other apps' offline caches. Scope limits which pages are controlled, but Cache Storage is per origin.
- Fix: delete only caches that start with the app prefix: `ks.filter((k) => k.startsWith("r12-shell-") && k !== CACHE)`.

### X-4 low: service worker caches every same-origin GET, including arbitrary query strings and non-excluded media types
- Where: `sw.js:10-11`
- Evidence **[verified by simulation]**: `index.html?junk=1`, `?junk=2` each become a cache entry; `EP1.MP4` (upper case), `.webm`, `.png`, `.webp` are intercepted and cached; only lower-case `.mp4/.vtt/.jpg` and Range requests are skipped. Any other site can open navigations to `https://<host>/app/?r=N` and fill Cache Storage (quota/eviction nuisance). `Vary` is ignored. A soft-404 HTML page with status 200 is cached under a data URL and replayed offline.
- Impact: storage bloat and stale/odd offline responses, not code execution.
- Fix: cache only the `SHELL` allowlist (match on pathname, `ignoreSearch`), make the media exclusion case-insensitive and by Range/`destination` (`video`, `audio`, `track`, `image`), and verify `Content-Type` for `data/*.json` before `put`.

### X-5 low: `isSafePath` lets through URL-equivalent escapes
- Where: `app/core/catalog.js:6-10`
- Evidence **[verified]** with the validator and with WHATWG `URL` against base `http://h/app/index.html`:
  - `media/%2e%2e/%2e%2e/x.mp4` is accepted and resolves to `http://h/x.mp4` (escapes the app directory, still same origin).
  - `ja\nvascript:alert(1)`, with `\t` or `\r`, is accepted and resolves to `javascript:alert(1)` (the scheme regex does not see through control characters that the URL parser strips).
  - Also accepted: `.` segments, `?` and `#`, bidi override characters, `a:b` in a later segment.
- Impact now: none exploitable. The catalog is owner-authored and the values only reach `video.src`, `img.src`, `video.poster` and `fetch()`, which do not execute `javascript:`, and CSP (`img/media/connect-src 'self'`) blocks other origins. It matters if the catalog ever comes from a server or a user (Stage 2/4).
- Fix: validate with the URL parser: `const u = new URL(p, "http://x/app/"); ok = u.origin === "http://x" && u.pathname.startsWith("/app/media/")`; reject `%`-encoded dots/slashes, any char below 0x20 or 0x7f, `?`, `#`.

### X-6 low: VTT tag stripping is quadratic (main-thread freeze)
- Where: `app/core/vtt.js:10` (`/<[^>]*>/g`)
- Evidence **[verified]**: a cue body of N `<` characters with no `>` takes 166 ms (N=20k), 613 ms (40k), 2.4 s (80k). 50,000 well-formed cues parse in 62 ms; 60 `activeCue` calls (one second of animation frames) take 8 ms, so only the regex is a problem.
- Impact: the VTT is same-origin and owner-supplied today. A hostile or accidentally huge file freezes the tab. Becomes real if captions are user-supplied.
- Fix: cap VTT size (e.g. 256 KB, check `r.headers.get("content-length")` and `txt.length`), cap line length, or strip with a linear scan.

### X-7 low: catalog validation is looser than the text of ARCHITECTURE section 5
- Where: `catalog.js:22-27, 30-47`
- Evidence **[verified]**: `series.tagline` as an object passes and is copied through (rendered via `textContent`, shows `[object Object]`). Title of a non-playable episode is unvalidated. `freeEpisodes` accepts `1e15`. 10,000 episodes validate (renders 10,000 rows). `series.id`, `genre`, `placeholder`, `publishedAt` have no type checks. No string length limits. `__proto__` keys in the catalog did not pollute `Object.prototype` (checked).
- Impact: robustness only; rendering is `textContent`.
- Fix: type-check each copied field, add length caps (title 120, tagline 300) and an episode count cap (e.g. 500).

### X-8 low: stored state has no size caps
- Where: `app/core/state.js:16-23, 32`
- Evidence **[verified]**: `sanitizeState` kept 1,000,000 unlock entries and 200,000 progress keys (120 ms to sanitise). `store.commit` re-sanitises and re-serialises the whole object on every save (every 5 s while playing), so a tampered or polluted key makes each save slow and can hit the localStorage quota (handled: falls back to memory).
- Impact: self-inflicted slowdown by the device owner only.
- Fix: cap `episodes` and `progress` entry counts at the catalog length (or 1000) in `sanitizeState`.

### X-9 low: CSP is correct for the code but differs from the documented policy and can be tightened
- Where: `app/index.html:6`; ARCHITECTURE section 9 (line 181)
- Evidence: actual policy `default-src 'self'; media-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'`. The document says `default-src 'none'` and lists `frame-ancestors 'none'`. **[verified in Chrome via the Browser pane on 127.0.0.1:18770]**: no violations during a normal page load (console had only my two deliberate probes); inline `<script>` blocked; `setAttribute("style", ...)` blocked; `element.style.setProperty("--p", ...)` (used at `player.js:40`) works. So the architecture's CSSOM assumption holds in Chromium; other engines **[unverified]**. The app has no inline script/style, no inline event handlers, no `url()`/`@import` in CSS **[verified by grep]**.
- Gaps: `default-src 'self'` leaves `object-src`, `frame-src`, `font-src` at `'self'`; `img-src data:` is not used anywhere (grep: no `data:` URI in JS, CSS or HTML).
- Fix: `default-src 'none'` plus the explicit directives already present; add `object-src 'none'`; drop `data:` from `img-src`; consider `require-trusted-types-for 'script'` (the code has no DOM string sinks, so it should pass; test first). Add `<meta name="referrer" content="no-referrer">` (works in a meta, unlike most headers). Update ARCHITECTURE section 9 to match.

### X-10 low: `app/.DS_Store` is served and not gitignored
- Where: `app/.DS_Store` (8,196 bytes); `.gitignore` has no `.DS_Store`
- Evidence **[verified]**: dev server returns 200 for `/.DS_Store`. `.DS_Store` files normally store directory entry names in UTF-16 (my `strings` run would not show them), so a file list could leak; contents not decoded. It is untracked now but would be uploaded by any "upload the folder" hosting.
- Fix: delete it, add `.DS_Store` to `.gitignore`, deploy from an explicit allowlist (index.html, *.js, *.css, core/, data/, media/, icon.svg, manifest).

### X-11 info: limits of a meta CSP and missing response headers
- A meta CSP cannot deliver `frame-ancestors`, `report-uri`/`report-to`, `sandbox`; browsers ignore them there. `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS are headers only. Result **[read]**: the app can be framed by any site (clickjacking). Impact today is nil because the paywall takes no payment and has no account; it must be fixed with real headers before Stage 3. CSP also does not apply to non-HTML responses (JS/JSON/SVG opened directly); `icon.svg` contains no script **[verified, read]**.
- Fix: choose a host that can set headers (owner decision, ADR-007) and record the header set in the hosting ADR.

### X-12 info: VTT sanitiser order is a latent XSS trap
- Where: `vtt.js:10, 28`; render at `player.js:36` (`captions.textContent`)
- Evidence **[verified]**: input `&lt;img src=x onerror=alert(1)&gt;<script>...` yields the text `<img src=x onerror=alert(1)>alert(1)bold&lt;`. Tags are stripped first, then entities are decoded, so decoded angle brackets survive as literal text. It is safe now only because the sink is `textContent` and the overlay is `aria-hidden`.
- Fix: keep `textContent`; add a comment/test that this output must never reach `innerHTML`. If HTML captions are ever wanted, decode entities then escape on output.

### X-13 info: test hook `window.__r12`
- Where: `app.js:241-243`
- Evidence **[verified in Chrome]**: present at `http://127.0.0.1:18770/?test=1`, absent at `http://localhost:18770/` without the flag (`typeof window.__r12` was `undefined`). The gate is exact string match on `location.hostname` in `["localhost","127.0.0.1"]` plus `?test=1`; a production host name cannot satisfy it (no wildcard, no `endsWith`). `[::1]` and `*.localhost` do not enable it. It exposes `state()` (read the whole stored state) and `setClockOffset(ms)` (shifts the app clock used for pass expiry).
- Residual: the code ships in production bundles (ARCHITECTURE section 8 says "never in production build"; actual meaning is "gated at runtime"). The hook adds nothing an owner of the browser could not do with devtools. It would matter only on a host whose name is `localhost` (a tunnel that rewrites Host to localhost, **[unverified]**).
- Fix (optional): split the hook into a separate module imported only by tests or a dev page, so production has no code path.

### X-14 info: entitlement forgery is trivial, by design, and not misrepresented
- Evidence **[verified]** with `sanitizeState` and `loadState`: `weeklyUntil` is clamped to now+7 days, but any value up to that is accepted, so setting `weeklyUntil = now+7d` again gives a perpetual pass; `episodes` can be set to any list; planting `r12_unlocked=true` while `r12:v1` is absent grants a fresh 7-day pass through the v0 migration (`state.js:61`). Wrong types, `null`, arrays, `__proto__`/`constructor` keys, invalid JSON never throw and never pollute `Object.prototype`.
- Claims check **[verified by reading copy.json and ADR-005]**: copy says "Demo only. Nothing is charged. These buttons only unlock episodes on this device."; footer says "Test build: ... demo paywall"; ADR-005 and SPEC R-2 state the bypass. Nothing implies real protection. Keep the Demo label until Stage 3 (ADR-005).
- Related: locked episode files are plain static files and the catalog lists their paths (`data/catalog.json`, `media/ep3.mp4`), so anyone can fetch them without the app. Acceptable for sample videos; for real episodes the locked files must not be on a public URL (see X-21).

### X-15 info: service worker behaviour differs from its ADR, silent failure, host inconsistency
- ADR-006 says cache-first with a versioned cache name; code is network-first with a constant name `r12-shell-v1` (`sw.js:2, 11`). Network-first avoids staleness, but a changed shell does not change the name, and old entries stay until overwritten.
- `install` swallows `addAll` failure (`sw.js:6`, `.catch(() => {})`): the worker installs with an empty cache and offline mode silently does not work.
- Registration only on `https:` or hostname `localhost` (`app.js:244`); `127.0.0.1` is also a secure context but gets no worker **[verified: registrations list empty on 127.0.0.1]**, while the test hook is enabled on both. Harmless; note for QA.
- Posters (`.jpg`) are never cached, so the offline home has no images (functional, not security).
- Scope is the directory of `sw.js` (`app/` when deployed there) **[read]**; no `skipWaiting`/`clients.claim`, so an updated worker waits for tabs to close (good, avoids mid-playback swap).

### X-16 info: checks that came back clean
- XSS sinks: none. grep for `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function`, `srcdoc`, `cssText`, `window.open`, `postMessage`, `location.href=`, and `setAttribute("style"|"href"|"src"|"on*")` returned nothing **[verified]**. Data from catalog/copy/VTT reaches the DOM through `textContent`, `img.src`, `video.src`, `video.poster`, and fixed-name `aria-label`/`title`. The selector `.ep[data-n="${restoreN}"]` interpolates an integer or null only. `t()` uses `split/join`, not a regex or HTML.
- Hash routing: 16 hostile hashes (`#//evil.com`, `#/\evil.com`, `#javascript:...`, `#/watch/%31`, `#/watch/1e3`, `#/watch/__proto__`, `#/watch/9999999`, ...) all parse to `home` with `invalid:true` or a strict integer route; `buildHash` only ever emits `#/`, `#/terms`, `#/privacy`, `#/watch/N`, `#/unlock/N` **[verified]**. No open redirect (the app never assigns `location.href`; only `history.pushState/replaceState` with built hashes). Locked/unknown routes resolve to unlock/home **[verified]**.
- Third-party requests: grep for `http(s)://` in app code, data, CSS, manifest finds only the SVG namespace string; browser resource list during load shows a single origin **[verified]**. No cookies set; `localStorage` empty until interaction **[verified]**.
- Dependencies/licences: the app has no package.json, no vendored libraries, no CDN, no fonts, no icons from third parties (inline SVG, one hand-made `icon.svg`) **[verified]**. Nothing to licence-check beyond the owner's own media. Tests use `node:test` only.
- Privacy: no PII, no analytics, no accounts; stored keys are `r12:v1` only (plus read-then-removed v0 keys) **[read]**; privacy copy matches behaviour.
- Dev server: path traversal attempts all return 404 (`/../`, `%2e%2e`, `..%2f`, double-encoded `%252e`, backslash, `//etc/passwd`, absolute-form request target, sibling-directory prefix `root-sibling`) **[verified]**; Range handling returns 416/206 correctly (`bytes=-0`, `5-2`, `0-`).
- `.claude/launch.json`: runs `node docs/app/tools/serve.mjs 8080 app`, bound to loopback, root `app/` only **[verified]**.
- Dialog focus trap and `inert`: no security relevance.

## Stage 2 API contract: design findings (ARCHITECTURE section 6)
Severities are "if built exactly as written". All **[read]**; nothing is implemented to test.

### X-17 med [design]: `POST /v1/sessions` is unauthenticated, and the client-generated `deviceId` can become the identity
- Contract: `{deviceId: uuid}` -> session cookie; "restore" semantics for the same device are implied. If the server maps `deviceId` to an account or to purchases, then whoever knows or guesses the id owns the entitlements (session fixation/takeover); client entropy is not specified. Unlimited anonymous session creation is also an abuse and storage-exhaustion vector, and a trial farm if any free grant is added.
- Fix: the server issues the identity and secret (random 128 bit+ token, hashed at rest); `deviceId` is advisory only; per-IP/per-client rate limit and a cap on sessions; define one-time grants server-side.

### X-18 med [design]: `POST /v1/checkout` takes a client-supplied `returnUrl`
- Open-redirect/phishing risk and token leakage via Referer. Fix: no free-form URL; accept a route key mapped server-side, or validate against an exact-match allowlist of origins/paths; provider cancel/success URLs configured server-side.

### X-19 med [design]: webhook replay and provider handling
- Contract: signature + idempotency by provider event id. Missing: signed-timestamp tolerance window, raw-body signature verification, `{provider}` allowlist (path parameter), exclusion from cookie/CSRF logic, secret rotation, out-of-order events (refund before payment), refund/chargeback handling that can drive coins negative.
- Fix: add these to 6.3/6.4; entitlement changes only from verified events, never from `returnUrl` hits.

### X-20 med [design]: unlock atomicity and idempotency details are underspecified
- "Atomic with ledger debit" needs a stated mechanism: a single transaction with a conditional debit (`balance >= price`) or a `CHECK balance >= 0` constraint, so two concurrent unlocks cannot both succeed on one balance (TOCTOU). `version` appears in the response but the request carries no expected version. Idempotency spec lacks: key format/length, scope (per session + endpoint), retention window, request-body fingerprint comparison, behaviour when the first request is still in flight, and replaying the original response. Contract applies the header to "money-like" calls only; define it for `unlocks` and `checkout`.

### X-21 med [design]: signed video URLs
- Contract returns `videoUrl` + `expiresAt`. Gaps: URLs are bearer capabilities that can be shared until expiry; set a short TTL (minutes), bind to path (and optionally session), support Range on the CDN, keep tokens out of logs and Referer (`Referrer-Policy`), sign `captionsUrl` and poster of locked episodes too, and never publish locked files at stable public paths (today's catalog does exactly that, X-14). Also decide whether 403 vs 404 reveals existence of unreleased episodes.

### X-22 med [design]: session transport, CSRF/CORS, destructive `DELETE /v1/me`
- Cookie-vs-bearer is left open (Q2). Define now: `__Host-` cookie with `Secure; HttpOnly; SameSite=Lax` (Lax does not stop same-site sibling-subdomain attacks), `Origin` check on all state-changing requests, `Content-Type: application/json` required (blocks form-post CSRF), no state change on GET. If a separate API origin is chosen, the CORS policy is unspecified: exact-origin allowlist, credentials only for it, never `*` with credentials. Bearer-in-storage is exposed to any future XSS (the strict CSP helps but is not a replacement).
- `DELETE /v1/me` irreversibly erases purchases for an anonymous session with no re-authentication or confirmation token; a CSRF/XSS hit or a stolen cookie destroys paid entitlements. Require a fresh confirmation (recent-auth or a confirm token) and a short grace period.

### X-23 med [design]: rate limits and abuse controls are not specified
- Only `429` is listed. Define per-endpoint limits and keys (IP and session): `sessions` (strict), `playback` (mints signed URLs), `unlocks`, `checkout`, magic-link emails (if 2b), progress `PUT` (contract says 15 s client-side; the server must enforce it), plus request size limits, maximum progress rows per session, and bot/enumeration protection on `GET /series/{id}`.

### X-24 low [design]: progress sync and session lifetime
- `clientUpdatedAt` is client-controlled and decides last-write-wins, so a client can pin its value with a far-future timestamp. Use server time (or clamp to now+skew), validate `positionSec` (finite, >= 0, <= duration), cap rows to catalog size, ignore unknown ids with 404. Session is "30 days sliding" with no absolute maximum or rotation; add an absolute cap and rotate the token on privilege change.

### X-25 low [design]: magic-link accounts (Stage 2b)
- Not designed yet; when it is: single-use, short-lived, high-entropy token stored hashed; mail-scanner prefetch must not consume it (use a confirm page with POST); no account enumeration (same response either way); email-send rate limits (mail relay abuse); define how an anonymous device's entitlements merge into the account without letting a second device steal them.

### X-26 low [design]: privacy classification and erasure vs retention
- `deviceId`, session ids and IPs in logs are likely personal data in some jurisdictions **[unverified, legal]**; treat the "no PII" claim (AC-64) as Stage 1 only. `DELETE /v1/me` promises erasure, while payment/tax records may need retention **[unverified, legal]**; decide which ledger fields survive and for how long. Log retention and request logging of signed URLs should be minimal (see X-21).

## Items tried and results
| Try | Result |
|---|---|
| serve.mjs traversal: `/../CLAUDE.md`, `%2e%2e`, `..%2f`, double-encoded, backslash, `//etc/passwd`, absolute-form request, sibling prefix | all 404, no escape |
| serve.mjs NUL byte in path | process crashed (X-1) |
| serve.mjs unreadable file | process crashed (X-1) |
| serve.mjs foreign Host header | served (X-2) |
| serve.mjs symlink out of root | served (X-2) |
| serve.mjs `/.DS_Store` | served (X-10) |
| serve.mjs Range edge cases | correct 416/206 |
| Hostile catalogs (scheme, `%2e%2e`, `..`, control chars, proto keys, object fields, 10k episodes) | see X-5, X-7; no pollution, no throw |
| Hostile VTT (HTML in entities, script tags, 80k `<`) | text-only output; quadratic regex (X-6, X-12) |
| Hostile stored state (types, proto keys, 1e6 arrays, bad JSON, planted v0 key) | no throw/pollution; forgery possible by design (X-8, X-14) |
| Hostile hashes (16) | all neutralised (X-16) |
| CSP in Chrome (127.0.0.1) | no violations in normal load; inline script/style blocked; CSSOM allowed (X-9) |
| `__r12` gating | present only on 127.0.0.1/localhost + `?test=1` (X-13) |
| Service worker in real browser | could not register in the Browser pane; logic tested by simulation (X-3, X-4); live behaviour unverified |
| Third-party requests / dependencies / cookies | none found (X-16) |

## Suggested order of fixes
1. X-3 (one-line prefix filter), X-10 (delete `.DS_Store`, gitignore), X-1 (two guards in serve.mjs).
2. X-4, X-5, X-9, X-6 together (small edits; X-5 and X-6 add unit tests with the hostile inputs above).
3. Before any Stage 2 build: close X-17..X-23 in ARCHITECTURE section 6.
4. Before any public hosting: headers (X-11), real Terms/Privacy, drop or replace locked-media public paths (X-14, X-21).
