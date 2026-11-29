# Stage 2 security and backend design (first production backend)
Date 2026-11-29. Author: security/backend reviewer (did not write the design). Read-only on the repo; this is the only file written. Sources read: CLAUDE.md, ARCHITECTURE s6, SECURITY.md, reviews/security.md (X-17..X-26), ADR-007/008, RESEARCH_STORE_FEES.md, REVIEW_FREE_LAUNCH.md. All prices, store rules, laws and vendor limits below are **UNVERIFIED** (not read from official pages this session) and every vendor is **needs owner approval**. Not legal advice.

## 1. Threat model
**Assets:** (a) paid video files (the revenue); (b) entitlements and coin ledger (money-like); (c) viewing history tied to a device or account (sensitive by inference); (d) email addresses (Phase B); (e) payment-provider secrets and webhook secret; (f) owner's origin bandwidth bill (a cost-exhaustion asset).

**Actors:** casual free-rider (copies a URL); scripted scraper/ripper (bulk downloads, re-uploads to TikTok); account-takeover attacker; malicious client forging requests; replaying/forging webhook sender; minor using the app; the owner's own mistakes (leaked key, public bucket).

| Abuse case | Today | Required control |
|---|---|---|
| Free-riding on paid episodes | Locked MP4s are public static paths in `catalog.json` (X-14/X-21); client entitlements are forgeable localStorage | Locked bytes never at a stable public path; server decides; short-lived signed URL |
| Receipt/webhook replay | n/a | Raw-body signature, timestamp window, event-id dedupe table, state machine, out-of-order handling |
| Account takeover | n/a | Server-issued secrets, hashed at rest; magic link single use; no enumeration |
| Scraping/hotlinking | Public | Free episodes may stay public but are rate-limited and hotlink-checked; locked ones tokenised; accept that a viewer can always screen-record (DRM is out of scope and costs money) |
| Viewing-history privacy | None collected | Minimise: store only last position per episode, no per-event log, no third-party analytics |
| Minors | No age gate | Rate the app conservatively, no accounts required to watch, no behavioural ads, no chat/UGC, treat any under-13/16 data rules as UNVERIFIED legal item |
| Cost exhaustion (bandwidth) | Open origin | Egress-free or capped CDN, hard budget alert, per-IP limits |

Honest limit: signed URLs stop casual sharing and bulk crawling, not a determined viewer who re-records the screen. The goal is "not worth it", not "impossible".

## 2. API contract changes (fold X-17..X-26 into ARCHITECTURE s6)

### 2.1 Identity: minimum that works
Recommendation: **anonymous server-issued device identity first, optional email account only when charging starts (Phase C prerequisite), never a password.**
- `POST /v1/sessions` (X-17): body `{client:{app,ver}}` only. Server generates `deviceId` (128-bit CSPRNG) and a `sessionSecret` (256-bit), stores `sha256(secret)`, returns secret once. Client `deviceId` is not accepted (advisory field dropped). Strict per-IP limit (e.g. 10 creates/hour/IP, UNVERIFIED tuning) plus a global creation ceiling; no free grants attach to a new session (one-time grants only by account or purchase).
- Transport (X-22): web = `__Host-sid` cookie (`Secure; HttpOnly; SameSite=Lax; Path=/`), API on the same registrable origin (e.g. `/v1` behind the same domain), so no CORS at all. Native iOS = bearer in the Keychain (`Authorization: Bearer`). Server accepts both; CSRF defence applies to cookie auth only: require `Content-Type: application/json`, check `Origin` equals the site origin on every non-GET, no state change on GET.
- Lifetime (X-24): 30 days sliding AND absolute 180 days; rotate secret on login/merge/restore; `DELETE /v1/sessions/current` revokes.
- Phase C: `POST /v1/auth/magic-link` `{email}` always returns 202 (no enumeration), emails a link to a page that does a **POST** confirm (scanner prefetch cannot consume it); token 256-bit, hashed, single use, 15 min TTL; limits 3/hour/email and 10/hour/IP. `POST /v1/auth/verify` merges the anonymous device's entitlements into the account: merge only if the presenting session is the live session of that device, and move (not copy) the ledger so a second device cannot clone it (X-25). Native later may add Sign in with Apple (see 2.7), **needs owner approval**.

### 2.2 Endpoints (delta from s6.3)
| Endpoint | Auth | Notes |
|---|---|---|
| `POST /v1/sessions` | none | as above, 201 |
| `GET /v1/series/{id}` | optional | unauthenticated allowed; returns `access` per caller; no video URLs; unreleased episodes return the same 404 as unknown ones |
| `GET /v1/episodes/{series}/{n}/playback` | required for non-free | server order: free, weekly active, unlocked, else 403. Returns tokenised HLS manifest URL + poster/caption URLs, all signed, TTL 5 min for the manifest (see 2.4). Rate limited (see 2.5) |
| `GET /v1/me/entitlements` | required | `version` from server |
| `POST /v1/me/unlocks` | required, `Idempotency-Key` | atomic (2.3); body must include `expectedVersion` optional, price comes from server catalog, never from client |
| `PUT /v1/me/progress/{series}/{n}` | required | server stamps `updatedAt` with its own clock (X-24); `clientUpdatedAt` only advisory and clamped to now+5 min; `positionSec` finite, 0..duration; unknown ids 404; min interval 10 s per key enforced server side; max rows = catalog size |
| `DELETE /v1/me` | required + `X-Confirm` token from `POST /v1/me/delete-intent` (valid 5 min, single use) | soft delete with 7-day grace then purge (2.6); for anonymous sessions the token is minted only in the same session and shown to the user in an explicit confirm dialog |
| `GET /v1/me/export` | required | JSON of own rows (data-access right, UNVERIFIED legal) |
| `POST /v1/checkout` (web, Phase C) | required, `Idempotency-Key` | body `{product:"weekly_pass"|"coins_100"}` only; success/cancel URLs are server config exact-match, no `returnUrl` (X-18) |
| `POST /v1/iap/apple` (native, Phase C) | required | body `{signedTransaction}`; server verifies Apple JWS chain against Apple root, checks `bundleId`, `environment`, `productId` allowlist, dedupes on `transactionId`/`originalTransactionId` (X-19) |
| `POST /v1/webhooks/{provider}` | signature | `{provider}` must be in a server allowlist; route excluded from cookie, CSRF and Origin logic |

### 2.3 Entitlement, unlock, idempotency (X-20)
- Entitlements are recomputed server-side on every playback request from tables; client cache is display only.
- Unlock in one DB transaction: `INSERT idempotency row`, `UPDATE wallets SET coins=coins-:price WHERE user_id=:u AND coins>=:price` (0 rows => 422), `INSERT ledger`, `INSERT unlocks ... ON CONFLICT DO NOTHING`, bump `version`. Also `CHECK (coins >= 0)`.
- Idempotency: header required on unlocks, checkout, iap; 16..64 chars `[A-Za-z0-9_-]`; scope = (user, method, path); store `request_hash` and the stored response; same key + same hash => replay the stored response; same key + different hash => 409; first still in flight => 409 `in_progress` with Retry-After; retention 24 h then purge.
- Refund/chargeback event: insert a negative ledger row; if balance would go negative, allow the negative balance and block spending until cleared (never reject the provider event); revoke the unlock only for the refunded transaction's grant.

### 2.4 Signed video URLs and HLS tokens (X-21): what it costs
- Storage layout: locked originals in a **private** bucket/prefix; `catalog.json` carries only episode ids and poster of episode 1-N free, never locked paths. Free episodes may be public (they are the marketing funnel) but should still sit behind the CDN with hotlink Referer checks (weak, advisory) and bandwidth alerts.
- Mechanism option 1 (cheapest, **recommended**): the playback endpoint returns a CDN URL signed by an HMAC/edge-token scheme: `?exp=...&sig=hmac(secret, path-prefix|exp)`; a **path-prefix token** covers the HLS manifest and all segments (`/hls/room-12/e04/*`), TTL 5-10 min, renewed by the player calling `/playback` again (HLS.js `xhrSetup` / native: AVPlayer resource loader or re-fetch before expiry). MP4 progressive with signed URL is the simplest fallback for Phase C start since episodes are 1-2 min; one signed URL with 15-min TTL and Range support is acceptable for a first release.
- Options (all **needs owner approval**, prices UNVERIFIED): Cloudflare R2 + Worker verifying HMAC (R2 egress advertised as free, UNVERIFIED); Bunny CDN token authentication (per-GB, UNVERIFIED); AWS CloudFront signed URLs/cookies (egress per GB, UNVERIFIED); Firebase/Cloud Storage signed URLs (per-GB egress, UNVERIFIED). RESEARCH_STORE_FEES.md estimates `~$0` (R2) to `~$224` (Firebase) per 10k viewers, itself unverified.
- Cost of the signing itself: effectively zero (HMAC on a serverless function or edge worker); the real cost is egress bytes and, if you transcode to HLS, one-off ffmpeg runs the pipeline already has (no paid service needed).
- Rules: key never in client; tokens never in logs (strip query string from access logs, `Referrer-Policy: no-referrer` on the player page); sign captions and posters of locked episodes too; support Range; key rotation with two active keys; uniform 404 for locked-and-unknown objects at the CDN.
- Not included: DRM (Widevine/FairPlay) - paid/complex, **needs owner approval** if ever required.

### 2.5 Rate limits (X-23; tuning UNVERIFIED, enforced by the edge plus a DB counter)
| Endpoint | Key | Limit |
|---|---|---|
| sessions create | IP | 10/h, global 1000/h |
| playback | session, IP | 30/min and 300/h per session, 10 distinct locked episodes/min; alert on >50 distinct episodes/h |
| unlocks / checkout / iap | session | 10/min |
| magic-link | email, IP | 3/h, 10/h |
| progress PUT | session+episode | 1 per 10 s, 60/min per session |
| series GET | IP | 120/min (enumeration) |
| webhooks | none by IP; reject on bad signature; 1 MB body cap | |
Global: 64 KB JSON body cap, 5 s handler timeout, `429` + `Retry-After`.

### 2.6 Data minimisation, deletion, logging (X-26)
- Collected: opaque ids, hashed secrets, last position per episode, entitlements/ledger, optional email, coarse client app/version. Not collected: names, DOB, location, ad ids, per-play event stream, third-party SDKs. IPs are used for rate limiting in memory/edge counters with 24 h expiry, not stored in the database.
- Logs: structured JSON, fields `ts, requestId, route template, status, latency, sessionIdHash(prefix)`; never full tokens, signed URLs, emails, request bodies; retention 14 days (UNVERIFIED legal); IPs truncated or hashed with daily salt in access logs.
- Deletion (Apple Guideline 5.1.1(v) requires in-app account deletion where accounts are created; UNVERIFIED, re-read the current guideline before submission): button in Settings -> `delete-intent` -> `DELETE /v1/me`. Purge profile, sessions, progress, email, device links, unlocks. **Retained** (pseudonymised, `user_id` replaced by a tombstone): payment transaction rows (provider id, amount, currency, date) for tax/dispute duration (period UNVERIFIED legal, owner to confirm with an accountant). Cancel any active subscription state or tell the user to cancel it in the store. Purge from backups on their natural rotation (<=35 days), documented in the privacy policy.
- Minors: no age data collected; app rated by questionnaire; if the store classifies it as for-all-ages-with-in-app-purchases, add parental purchase confirmation text and "ask to buy" awareness; COPPA/GDPR-K applicability UNVERIFIED legal.

### 2.7 Native iOS payment constraint
Digital content/coins/weekly pass in the iOS app must use Apple IAP (RESEARCH_STORE_FEES.md, verified there as "must use store billing", US link-out exceptions possible); so the iOS path is `/v1/iap/apple` + App Store Server Notifications V2 at `/v1/webhooks/apple`, and the web path is a hosted checkout. Entitlement is the single server truth for both, so a user can use a web purchase on iOS only if Apple rules allow it (UNVERIFIED, owner/legal decision).

## 3. Phased path

### Phase A: free launch, NO backend
Static hosting (needs owner approval for any host; Cloudflare Pages/GitHub Pages/Netlify all unverified on current free limits). Controls still required:
1. Security headers from a real server (X-11): CSP as header incl. `frame-ancestors 'none'`, `X-Content-Type-Options`, `Referrer-Policy: no-referrer`, HSTS, `Permissions-Policy`.
2. All episodes in the catalog are, by flag `monetization:"off"`, intentionally public. Do not put any not-yet-released or future-paid episode files in `app/media/` or the deploy artifact (X-14). CI gate: deploy bundle lists only catalog-referenced free files. Unreleased files stay off the host.
3. Bandwidth abuse: choose a host with a hard cap or free egress, set a budget alert, `Cache-Control: public, max-age` for media, Range supported; no hotlink security promise.
4. Real Terms/Privacy pages (AC-61 placeholders replaced), "AI-generated" label, a contact address for takedown/reporting.
5. Fix F1 (SW precache) before hosting; SW must not cache by wildcards from other apps (X-3 already fixed).
6. Grandfathering decision (ADR-008 open Q): decide whether episodes released free stay free forever; if they will be paywalled later, serve them from a path you can later retire, and accept that the files already downloaded cannot be recalled.
**Data model:** none server-side. Client `localStorage r12:v1` stays. **Migration:** SW cache version bump + `state.js` migrate (existing). **Backup:** git repo + owner's local `out/`; the media originals backed up off-machine (owner). **Before enabling charging:** not applicable; charging is forbidden in this phase.

### Phase B: accounts-lite + analytics-lite (still no money)
Goal: server progress sync, and first real signal on drop-off, without PII.
- Stack suggestion (all **needs owner approval**, UNVERIFIED limits): one serverless function platform + one SQL DB. Candidates: Cloudflare Workers + D1; Supabase Postgres; Fly/Render + Postgres; Firebase. Recommendation criterion: real SQL transactions (needed for Phase C atomicity) and point-in-time backup. D1/SQLite is fine for a solo owner; if row-level conditional updates are used (see 2.3) SQLite semantics are sufficient.
- Tables (Postgres-style; SQLite similar):
  - `users(id pk, created_at, deleted_at null, email_hash null, email_enc null, status)`; unique idx on `email_hash` where not null. Anonymous users are rows with no email.
  - `sessions(id pk, user_id fk, secret_hash unique, created_at, last_seen_at, expires_at, abs_expires_at, revoked_at)`; idx `(user_id)`, idx `(expires_at)` for purge.
  - `progress(user_id, series_id, episode_n, position_sec, completed, updated_at, pk(user_id,series_id,episode_n))`.
  - `events_daily(day, series_id, episode_n, event, count, pk(day,series_id,episode_n,event))`: aggregated counters only (play start, 25/50/75/100%, paywall seen), no user id, so no personal history. Increment by upsert; this is the "analytics-lite".
  - `rate_counters` (or edge KV): `(key, window_start, count)` TTL 24 h.
  - `idempotency(user_id, key, method_path, request_hash, response_json, status, created_at, pk(user_id,key,method_path))`.
- **Migrations:** numbered SQL files in `backend/migrations/`, forward-only with expand/contract (add column nullable -> backfill -> enforce), applied by a script in CI/CD, each wrapped in a transaction, and a `schema_migrations` table. Never destructive in the same release as the code that stops using the column.
- **Backup/restore:** nightly logical dump to a second provider/bucket (encrypted, 30-day rotation), plus provider PITR if available (UNVERIFIED). Restore drill monthly in a scratch DB and once before Phase C: measure RTO, record in a runbook. Secrets live in the host's secret store, not the repo; `.env` ignored.
- **Before Phase B ships:** privacy policy updated (server stores progress), deletion works end to end (test), rate limits live, log scrubber test passes, free-tier quotas cannot silently stop the service (alerts).

### Phase C: payments (charging)
Additional tables:
- `products(id pk, kind weekly|coins|episode, price_minor, currency, coins, store_product_id_apple, store_product_id_web, active)`.
- `wallets(user_id pk, coins int check>=0, version int)`.
- `ledger(id pk, user_id, delta, reason, ref_type, ref_id, created_at)`; unique `(ref_type, ref_id, reason)` makes grants idempotent; idx `(user_id, created_at)`. Append only: no UPDATE/DELETE grants to the app role.
- `passes(id pk, user_id, starts_at, expires_at, source_tx_id)`; idx `(user_id, expires_at desc)`.
- `unlocks(user_id, series_id, episode_n, ledger_id, created_at, pk(user_id,series_id,episode_n))`.
- `transactions(id pk, provider, provider_tx_id, original_tx_id, user_id, product_id, state(pending|paid|refunded|revoked), amount_minor, currency, raw_event_json_redacted, created_at, updated_at, unique(provider,provider_tx_id))`; idx `(user_id)`, `(original_tx_id)`.
- `webhook_events(provider, event_id, received_at, processed_at, status, pk(provider,event_id))`; insert-first dedupe; unprocessed rows retried by a job.
- `audit_log(id, at, actor, action, target)` for admin/support actions; retained 1 year (UNVERIFIED).
Webhook handling (X-19): read raw body; verify HMAC/JWS before parsing; reject timestamp skew >5 min (providers that sign timestamps); dedupe on event id (insert, ignore conflict); process in one transaction; states move forward only (paid -> refunded OK, refunded -> paid ignored with an alert); unknown product => store event, no grant, alert; secrets rotated with an overlap window; endpoint returns 2xx for already-processed events so providers stop retrying.
Payment options (needs owner approval; fees UNVERIFIED): Apple IAP (mandatory on iOS for digital goods); web: Razorpay, Stripe (India invite-only per notes), merchant-of-record (e.g. Paddle, Lemon Squeezy; fees 5%+ per notes). The server never handles card data (hosted checkout).
**Migration:** additive only; `monetization` flag moves from `"off"` to `"live"` only after the gates below, via a catalog change that the client treats server-side-authoritative.
**Backup/restore:** adds PITR requirement on ledger tables (a lost ledger is a refund liability); daily reconciliation job comparing provider transactions to `transactions`/`ledger`, alert on any diff.
**What must be true before charging is enabled (hard gates):**
1. Locked media not reachable without a valid token (automated test below passes against production).
2. Server-side entitlement check proven by tests; a forged client entitlement gets 403.
3. Webhook/IAP replay, bad signature, skew, out-of-order tests green.
4. Concurrent unlock test shows no double spend.
5. Delete flow works and the store-required deletion is in the app; privacy policy and Terms are real and accurate; age rating completed.
6. Backup restored successfully within the last 30 days; reconciliation job running; refund/support process and contact exist.
7. Seller entity, tax and payout set up (owner/legal, UNVERIFIED); owner approved every paid vendor in writing.
8. Grandfathering decision made and communicated; copy says "free for now" already (ADR-008).

## 4. Security tests and CI gates
Automated (CI, fail the build):
1. **Secret scan** (e.g. gitleaks) on every push; block `.env`, tokens, private keys, `*.p8`.
2. **Dependency audit** (`npm audit --omit=dev` / `pip-audit`), lockfile required, pinned Actions by SHA, Dependabot-style update PRs; no new dependency without a review note (CLAUDE.md rule).
3. **Static analysis** (Semgrep default rules or CodeQL if free for the repo, UNVERIFIED) incl. the existing XSS-sink grep as a test (no `innerHTML`/`eval`).
4. **Deploy bundle check**: script fails if any file under the publish dir is not referenced by the catalog's free set, or any locked/unreleased MP4 is present (Phase A gate).
5. **Header test** against the deployed preview: CSP, `frame-ancestors`, HSTS, `nosniff`, `Referrer-Policy`, cookie flags `__Host- Secure HttpOnly SameSite`.
6. **Authz matrix test**: table of (endpoint x {none, expired, other user, owner}) expecting 401/403/404 exactly; IDOR on progress/unlocks/entitlements.
7. **Locked-media test** (production-like): GET the locked manifest/segment with no token, expired token, token for another path, tampered signature, token for another episode -> all 403/404; valid token -> 200 with Range 206.
8. **Entitlement bypass test**: tamper with request price, series, `n`, `expectedVersion`; play locked episode with a forged localStorage state.
9. **Concurrency test**: 20 parallel unlocks on a 1-unlock balance -> exactly one success; balance never negative.
10. **Idempotency test**: same key same body replays response; same key different body 409; in-flight 409.
11. **Webhook tests**: valid; bad signature; modified body; stale timestamp; duplicate event id; out-of-order refund; unknown provider path (404); no cookie required; body size cap.
12. **Open redirect/CSRF**: checkout with extra `returnUrl` ignored; cross-Origin POST with cookie rejected; `text/plain` content type rejected.
13. **Rate-limit tests**: each limit in 2.5 returns 429 with `Retry-After`; session creation flood does not exhaust storage.
14. **Auth tests**: magic link single use, expiry, scanner GET does not consume, same response for known/unknown email, token stored hashed.
15. **Privacy/log test**: run a scripted session, grep logs and DB for tokens, signed-URL query strings, emails, raw IPs; none may appear. Deletion test: after `DELETE /v1/me` + purge job, no row with the user id except the tombstoned transaction rows.
16. **Migration test**: apply all migrations on an empty DB and on a seeded previous-version DB; run the restore drill script in CI weekly.
17. **Fuzz/validation**: schema validation rejects oversize, NaN, negative, unknown fields in progress and catalog.
18. **Dependency/licence and `LICENSES.md` check** remains manual (owner).
Manual before each release: re-record-the-screen limitation acknowledged; pen-test checklist from OWASP ASVS L1 (UNVERIFIED version) walked through once before Phase C; owner reviews the vendor list and fees.

## 5. Open owner decisions
Host/CDN, DB platform, email sender (Phase C), payment provider(s), Apple Sign In or magic link only, weekly pass scope (per series vs global), stacking renewals, ledger retention period, whether to offer account export, grandfathering. Nothing here is a purchase; none should be made without approval.
