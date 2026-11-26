# ROOM 12 app: ARCHITECTURE
Status: DRAFT (2026-11-14). Companion to `SPEC.md` (AC numbers) and `adr/001..007`. Code citations are to v0 `app/` files. Anything not checked is marked "unverified".

## 1. Principles
Dependency-free (plain HTML/CSS/ES modules), static hosting only in Stage 1, pure logic separate from DOM, one state shape that maps cleanly to a future server (ADR-001, 002, 005). No hosting or payment provider is chosen anywhere in this document (ADR-007).

## 2. Stage 1 structure
Current v0: one IIFE mixing state, rendering, routing and player events (`app/app.js:1-116`), plus `index.html` (63 lines) and `style.css` (64 lines).

Proposed layout (all under `app/`, served as static files):
```
app/
  index.html            shell, CSP meta, manifest link, <script type=module src=js/main.js>
  style.css             (later split tokens.css / components.css if it grows)
  manifest.webmanifest  icons/ (192, 512 png), no external URLs
  sw.js                 service worker (ADR-006)
  terms.html privacy.html   placeholders (AC-61)
  data/catalog.json
  media/                epN.mp4, epN.jpg (+ epN.vtt optional)
  js/
    main.js             wiring only: load catalog, create store, router, screens
    core/               PURE, no DOM, no window, unit-tested
      catalog.js        validateCatalog(raw) -> {ok, catalog, errors}
      access.js         canWatch(ep, catalog, ent, now) -> {ok|locked|soon}
      progress.js       shouldSave(), resumeTime(), nextAction()
      route.js          parseHash(), buildHash()
      entitlement.js    grantWeekly(), grantEpisode(), isActive(), expire()
      state.js          defaults, migrate(oldStored) -> state v1, sanitize()
      time.js           formatTime(), clamp()
    io/                 thin wrappers over browser APIs, injectable for tests
      storage.js        safe get/set with in-memory fallback, throttled flush
      clock.js          now() (injectable)
      api.js            Stage 2 client; Stage 1 = local implementation of same interface
    ui/                 DOM only
      home.js player.js paywall.js toast.js focus.js (trap, inert, restore) router-view.js
  tests/                *.test.js using node:test (ADR-004)
```
Rules: `core/` imports nothing from `io/` or `ui/`; `ui/` receives dependencies by argument (no globals); each file <= ~150 lines; no module-level side effects except `main.js`.

### Responsibilities (replaces v0 mixing)
| Concern | v0 location | New home |
|---|---|---|
| playable/free/open predicates | app.js:11-13 | `core/access.js` |
| next-episode decision (play, paywall, soon, end) | app.js:73-80 | `core/progress.js` `nextAction()` returning `{type:"play"|"paywall"|"soon"|"end", n}` |
| storage + JSON safety | app.js:4-8 | `io/storage.js` + `core/state.js` |
| history/popstate | app.js:64, :108 | `ui/router-view.js` + `core/route.js` |
| paywall open/close/focus | app.js:82-85 | `ui/paywall.js` + `ui/focus.js` |
| toast | app.js:15-18 | `ui/toast.js` (persistent live region) |
| video event handlers | app.js:89-105 | `ui/player.js` |

### UI state machine (single source of truth, derived from route)
`home` <-> `watch(N)` <-> `unlock(N)` (modal over `watch` or `home`). Route change is the only way to change screen; handlers set the hash, a `render(route)` function reconciles DOM, focus and the video element. This removes the v0 divergence between `hidden` flags and history (B-1..B-3 in SPEC section 7).

Player error/edge handling lives in `ui/player.js`: listens to `error`, `stalled` (10 s timer), `ended`, `pause`, `play`, `timeupdate` (throttled), and `visibilitychange`/`pagehide` for saving. On leave: `pause()`, `removeAttribute("src")`, `load()` (AC-15).

## 3. Routing
| Hash | Screen | Notes |
|---|---|---|
| `#/` (or empty) | home | default |
| `#/watch/N` | player for episode N | if N unknown/soon -> replace with `#/`; if locked -> replace with `#/unlock/N` |
| `#/unlock/N` | paywall over home (or over player if arrived from `watch`) | N is the requested episode |
| `#/terms`, `#/privacy` | or separate html pages (preferred: separate pages so they work without JS) | |

History policy: `home -> watch`: `pushState`/hash set (adds 1). `watch(N) -> watch(N+1)`: `location.replace` (adds 0). `watch -> unlock`: push. Close paywall: `history.back()` if we pushed it, otherwise replace to `#/`. Esc on home: no-op. Esc elsewhere: same as the Back button. Router remembers `pushedByApp` count in `history.state` to avoid leaving the app. Maps to AC-35..40.

## 4. Data model: localStorage
Single key `r12:v1` (ADR-002). JSON:
```json
{
  "v": 1,
  "last": 2,
  "progress": { "1": 31.4, "2": 12.0 },
  "entitlements": {
    "weeklyUntil": 1760000000000,
    "episodes": [4]
  },
  "settings": { "muted": false },
  "noticeShown": { "storage": true }
}
```
- `progress`: seconds per episode number; deleted at `ended`. Write throttle: at most 1 per 5 s plus on pause/hide/pagehide (AC-16).
- `last`: last episode number opened or finished (AC-2, 3, 17).
- `entitlements.weeklyUntil`: epoch ms; `episodes`: demo coin-unlocked episode numbers (AC-31, 33). In Stage 2 these become server-provided and the local copy is a cache.
- Validation on read: unknown version -> `migrate()` or reset; wrong types -> default for that field; never throw (AC-56, 57).
- Migration from v0: keys `r12_unlocked` (bool), `r12_progress` (object), `r12_last` (number) read once; `r12_unlocked === true` becomes `weeklyUntil = now + 7 days` (or is dropped; owner may prefer reset); then old keys are removed.
- Unverified: localStorage quota (commonly ~5 MB per origin; this state is < 2 KB) and Safari's 7-day storage cap for script-writable storage after no interaction (documented by WebKit; not re-verified here). Treat all state as losable.
- Session fallback: if `localStorage` throws, state is kept in memory for the page lifetime and the AC-56 notice is shown.

## 5. Catalog schema (`data/catalog.json`)
Current file: `app/data/catalog.json:1-19` (one series object, flat episodes array, internal `note` field at :9).
Proposed v1 (backwards-compatible; validated by `core/catalog.js`):
```json
{
  "schema": 1,
  "series": {
    "id": "room-12", "title": "ROOM 12", "tagline": "...", "genre": "Thriller",
    "aiLabel": "AI-generated fictional series",
    "freeEpisodes": 5,
    "poster": "media/series.jpg"
  },
  "episodes": [
    { "n": 1, "title": "Too Late", "video": "media/ep1.mp4", "poster": "media/ep1.jpg",
      "durationSec": 65, "captions": "burned", "placeholder": true, "publishedAt": "2026-11-14" },
    { "n": 4, "title": "Coming soon" }
  ]
}
```
Validation rules: `schema` known; `series.title`, `aiLabel` non-empty strings (aiLabel required => AC-59); `freeEpisodes` integer >= 0; `episodes` array, `n` unique integers starting at 1 and sorted; playable episodes require `video` (relative path, same origin, no `..` and no scheme) and `captions` in `{"burned"}` or a `.vtt` path; `poster` optional; `durationSec` optional informational. Invalid -> AC-52. Internal `note` goes to a separate dev doc, not shipped.
Stage 2 maps `series`/`episodes` to API resources (section 6); `video` becomes a signed or tokenised URL fetched at play time for locked content.

## 6. Stage 2 API CONTRACT (contract only, nothing built; host and provider = OWNER DECISION)
Conventions: JSON over HTTPS, `Content-Type: application/json; charset=utf-8`, base path `/v1`, times ISO-8601 UTC strings, ids opaque strings, `Idempotency-Key` header on all POST/PUT that change money-like state. Unverified: all of this is design, not tested against any host.

### 6.1 Errors (all endpoints)
```json
{ "error": { "code": "entitlement_required", "message": "Human readable", "requestId": "abc123", "details": {} } }
```
| HTTP | code | Meaning |
|---|---|---|
| 400 | `invalid_request` | schema/field errors, `details.fields` |
| 401 | `unauthenticated` | missing/expired session |
| 403 | `entitlement_required` | episode locked; body includes `details.episode`, `details.options:["weekly_pass","coins"]` |
| 404 | `not_found` | unknown series/episode |
| 409 | `conflict` | idempotency key reused with different body; stale `version` |
| 410 | `expired` | pass or signed URL expired |
| 422 | `insufficient_coins` | balance < price; `details.balance`, `details.price` |
| 429 | `rate_limited` | `Retry-After` header |
| 500/503 | `server_error` / `unavailable` | retryable with backoff |

### 6.2 Auth and session approach
Stage 2a: anonymous device session, no PII. `POST /v1/sessions` returns an opaque session token for a random `deviceId` generated client-side; stored in an `HttpOnly; Secure; SameSite=Lax` cookie if API shares the site origin, otherwise a bearer token in memory plus refresh in storage (tradeoffs: unverified; prefer same-origin cookie to avoid token in JS). Stage 2b (optional, owner decision): email magic-link account to restore purchases on a new device; needs a mail service (cost: owner decision). Session lifetime 30 days sliding; `DELETE /v1/sessions/current` signs out and erases the device association.

### 6.3 Endpoints
| Method and path | Auth | Request | Response (200 unless noted) |
|---|---|---|---|
| `POST /v1/sessions` | none | `{ "deviceId": "uuid", "client": {"app":"web","ver":"1.0.0"} }` | `201 { "sessionExpiresAt": "..." }` + cookie |
| `GET /v1/series/{id}` | optional | n/a | `{ "series": {...}, "episodes": [ {"n":1,"title":"","posterUrl":"","durationSec":65,"access":"free|locked|soon|unlocked","captions":"burned"} ] }`; `access` computed for the caller |
| `GET /v1/episodes/{seriesId}/{n}/playback` | required | n/a | `{ "videoUrl": "https://...", "expiresAt": "...", "captionsUrl": null }`; `403 entitlement_required` if locked; free episodes may be served unsigned |
| `GET /v1/me/entitlements` | required | n/a | `{ "weeklyPass": {"active":true,"startsAt":"...","expiresAt":"..."}, "coins": 120, "unlockedEpisodes": [{"seriesId":"room-12","n":4}], "version": 7 }` |
| `POST /v1/me/unlocks` | required | `{ "seriesId":"room-12", "n":4, "method":"coins" }` + `Idempotency-Key` | `{ "unlocked": {"seriesId":"room-12","n":4}, "coins": 80, "version": 8 }`; `422 insufficient_coins` |
| `GET /v1/me/progress` | required | n/a | `{ "items": [ {"seriesId":"room-12","n":2,"positionSec":31.4,"updatedAt":"..."} ], "last": {"seriesId":"room-12","n":2} }` |
| `PUT /v1/me/progress/{seriesId}/{n}` | required | `{ "positionSec": 31.4, "completed": false, "clientUpdatedAt": "..." }` | `{ "positionSec":31.4, "updatedAt":"..." }`; last-write-wins by `clientUpdatedAt`, server clamps to duration |
| `DELETE /v1/me` | required | n/a | `204`; deletes session, progress, entitlement links (privacy: erasure) |
| `POST /v1/checkout` (Stage 3 only) | required | `{ "product": "weekly_pass" or "coins_100", "returnUrl": "..." }` | `{ "checkoutUrl": "..." }` hosted by the provider; app never sees card data |
| `POST /v1/webhooks/{provider}` (Stage 3 only) | provider signature | provider payload | `204`; creates or extends entitlement idempotently by provider event id |

### 6.4 Entitlement model
- Free: `n <= freeEpisodes` of the series; no session needed for catalog and free playback.
- Weekly pass: record `{userId, kind:"weekly", startsAt, expiresAt = startsAt + 7d}`; server clock only; active iff `now < expiresAt`; renewals extend or stack (owner decision Q on stacking); covers all non-free episodes of all series (owner decision: per series or global).
- Coins: integer balance in a ledger (append-only rows `{id, delta, reason, ref, createdAt}`), balance = sum; episode unlock costs `episodePriceCoins` per series (owner decision, default 1 coin tier undecided); unlock is permanent per user, recorded in `unlocks`; unlock is atomic with ledger debit and idempotent by key.
- Access check order on `playback`: free -> weekly active -> unlocked episode -> `403`.
- Client treats server as source of truth; local Stage 1 `entitlements` object (section 4) is replaced by `GET /me/entitlements` and cached with `version` for conditional refresh.

### 6.5 Progress sync
Local first: client keeps local progress (section 4), pushes `PUT` at most every 15 s while playing and on pause/hide, pulls `GET /me/progress` at start; per-episode last-write-wins on `updatedAt`; completed episodes retain `completed:true` so Continue picks the next. Offline writes queue (max 50) and flush on reconnect.

### 6.6 Contract versioning
Path prefix `/v1`; additive changes only within v1 (clients ignore unknown fields); breaking change => `/v2`. A machine-readable OpenAPI file can be generated later (not now).

## 7. PWA basics (ADR-006)
- `manifest.webmanifest`: `name`, `short_name`, `start_url: "./#/"`, `display: "standalone"`, `orientation: "portrait"` (portrait-lock behaviour varies by browser; unverified), `theme_color #0b0b0e` (matches `index.html:6`), icons 192/512 (to be created; not existing now), `description` containing "AI-generated" (AC-60).
- `sw.js`: precache shell list with versioned cache name; navigation requests fall back to cached `index.html`; `catalog.json` network-first with cache fallback; do not handle `video/*` or Range requests; skip waiting only after user-visible refresh (avoid mid-playback swap).
- Service worker requires HTTPS or `localhost` (documented platform rule; verified knowledge, not re-checked this session). Therefore offline behaviour cannot be demonstrated from a plain LAN IP over http.
- iOS install prompts differ from Android (unverified); Stage 1 does not add a custom install banner.

## 8. Testing approach
- Unit (`node --test`, Node v24.15.0 present locally, checked 2026-11-14): `tests/*.test.js` for each `core/` module and `io/storage.js` with a fake storage that throws; table-driven tests for `nextAction()` (play, paywall, soon, end), `resumeTime()`, `parseHash()`, entitlement expiry with injected clock, catalog validation with the fixtures in SPEC AC-52, 53.
- Contract tests for `core/state.js` migration: v0 keys -> v1.
- End-to-end feasible without paid tools:
  1. Manual scripted run per AC on Chrome device emulation (360x800), including Network throttling and offline, reduced motion emulation, and a deliberately broken video file.
  2. Browser automation through the session's browser tools (read page, click, screenshot, console and network reads) against `python3 -m http.server`; records pass/fail per AC in `docs/app/qa/`.
  3. Playwright/Puppeteer: free licence but downloads browser binaries (size unverified); do not add without owner approval (ADR-004).
- Test hooks: expose `window.__r12` only when `?test=1` and on localhost, to inject the clock and read state; never in production build.
- Video in tests: `ep*.mp4` placeholders exist in `app/media`. A 2 s generated clip fixture helps `ended` tests (FFmpeg available per CLAUDE.md).
- Coverage goal: all `core/` branches; UI checked by AC list. No coverage tool required.

## 9. Security and privacy design (Stage 1)
- No PII: no accounts, no names, no emails, no analytics, no cookies (AC-64). Only local keys in section 4.
- No third-party scripts, fonts, CDNs, iframes, or images (AC-62). System font stack already used (`style.css:7`).
- CSP (delivered as `<meta http-equiv="Content-Security-Policy">` in Stage 1 because static hosting headers are unknown; a header is stronger and preferred once the host is chosen):
  `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` (note: `frame-ancestors` is ignored in meta CSP, needs a header; unverified per browser). v0 uses no inline script or style attributes in markup; `element.style.width` assignments via CSSOM (`app.js:92`) are not blocked by `style-src` (unverified in all browsers; if blocked, switch to a CSS custom property set via `setProperty`, which is also CSSOM).
- XSS: render with `textContent`/`createElement` only; remove `innerHTML` (`app.js:38`); catalog values are validated and paths restricted to same-origin relative.
- Other headers when host allows (owner decision on host): `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy` deny camera/mic/geolocation. Unverified availability per host.
- Integrity: since no third-party code, SRI is not needed. Service worker scope limited to `/app/` or site root as deployed.
- Stage 2 additions (design only): SameSite cookies, CSRF token or `SameSite=Lax` plus `Origin` check on POST, rate limits, signed expiring video URLs for locked content, no raw payment data ever touches our origin (hosted checkout), webhook signature verification, idempotency keys, data minimisation and deletion endpoint (`DELETE /v1/me`), log retention minimal. Legal obligations (GDPR/CCPA, AI-content disclosure rules by country, payments/tax) are not researched: unverified, owner/lawyer decision.
- Content safety: AI label cannot be removed by catalog (renders from required field `aiLabel`, validated).

## 10. Free-tier and cost note
Hosting free tiers are researched by another agent in `docs/app/COSTS.md`; this section only lists what matters architecturally. Claim status:
| Claim | Status |
|---|---|
| Stage 1 needs only static file hosting, no server code | Verified by reading the code (no network calls other than `fetch("data/catalog.json")`, app.js:114, and media). |
| Local development costs $0 (`python3 -m http.server`, Node v24.15.0 for tests) | Verified: Node present; Python http.server is stdlib (not run this session). |
| Placeholder episode sizes 4.0 to 8.5 MB (3 files, 16.8 MB total) | Verified (`ls -la app/media`). |
| Real episodes ~15-23 MB each at 2 Mbps for 60-90 s without adaptive streaming | Unverified estimate (arithmetic, depends on encode). |
| Any specific provider offers free static hosting with enough bandwidth for video | Unverified here; see COSTS.md. Video bandwidth, not the app shell, is the likely limit. |
| Free tiers may prohibit commercial or video-heavy use | Unverified; terms differ per provider. Check before choosing. |
| Custom domain and HTTPS are free on some static hosts | Unverified here. |
| Service workers need HTTPS or localhost | Platform rule, not rechecked this session. |
| A backend (Stage 2) with database may be possible within free tiers | Unverified; do not assume. Payment provider fees (Stage 3) are never free: percentage plus fixed fee, unverified, listed in COSTS.md later. |
Cost triggers to watch: video egress bandwidth, storage of video, build minutes (not needed, no build step), serverless invocations and database rows (Stage 2), payment fees (Stage 3), email sending (Stage 2b).

## 11. Open architecture questions (owner decisions)
1. Hosting for static files and video (see COSTS.md); same host for API later?
2. Same-origin API (cookie) versus separate origin (bearer)? Depends on host.
3. Weekly pass scope: per series or global? Stacking on renewal?
4. Coin pricing and coin packs (Stage 3).
5. Accounts: stay anonymous-device only, or magic-link accounts to restore purchases (adds email service and privacy obligations)?
6. Approve a free browser-test tool (Playwright) or rely on manual and in-session browser checks?
7. Streaming format: plain mp4 progressive vs HLS (needs encoding step; Stage 4).
