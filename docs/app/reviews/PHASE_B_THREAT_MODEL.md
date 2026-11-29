# Phase B threat model: optional accounts, progress sync, account deletion

Date 2026-11-29. Author: application security and privacy review. Scope: Phase B only (optional sign-in, server-side progress sync, in-app account deletion, data export). Payments, coins, passes, webhooks and signed-video URLs are Phase C and out of scope, except where a Phase B choice would make Phase C unsafe.

**Sources read in the repo:** CLAUDE.md, reviews/SECURITY_STAGE2_DESIGN.md (called "S2" below; its 18 CI gates are "S2-G1..G18"), LEGAL_AND_STORE_DRAFTS.md, RESEARCH_POLICY_VERIFIED.md, native/src/core/accounts.ts, native/src/core/report.ts, scripts/security/. I did not read ADR-009 or fetch any web page this session. **Every external fact (store rules, laws, library behaviour, vendor limits) is UNVERIFIED unless it is marked "VERIFIED in RESEARCH_POLICY_VERIFIED.md", which is a prior fetch by someone else, not mine.** Nothing here is legal advice. No vendor is chosen; every vendor, sender and paid service needs owner approval (CLAUDE.md).

## 0. Starting state and open design decisions

- Today: no backend, no accounts, no analytics. `accountsEnabled()` is true only for the literal `expo.extra.accountsEnabled === true` in app.json (default off). The policy draft and store drafts say "Data Not Collected / no data collected". **Those statements become false the moment Phase B ships**; they must change in the same release (section 6).
- Only `@react-native-async-storage/async-storage` is in native/package.json. `expo-secure-store` is not a dependency. Adding it is a new dependency and needs the CLAUDE.md "ask first" step (it is free, but the rule is to ask).
- S2 section 2.1 recommends anonymous server-issued device identity and defers email to Phase C, while S2 section 3 (Phase B) lists an `email_hash/email_enc` column and ADR-009 is named "no-accounts-first". **Open decision D1 for the owner:** does Phase B sync need a real sign-in (cross-device, needs email or Apple/Google), or only an anonymous device identity (no cross-device, restore only via the same device)? This model covers both; the email path adds the most risk (sections 3 rows T1, T2, T9). Smallest-risk option: ship Phase B as anonymous-device sync with no email at all, and add email only when needed. An email sender is a service and needs owner approval.
- Open decision D2: Sign in with Apple. Apple's rule that an app offering a third-party/social login must also offer an equivalent privacy-preserving login is UNVERIFIED (I did not re-read it); if Google sign-in is added on iOS this must be checked first. Prefer not to add social login in Phase B.

## 1. Assets and trust boundaries

**Assets (Phase B)**
| # | Asset | Why it matters |
|---|---|---|
| A1 | Account identity: user id, email (if any), session secrets, magic-link tokens | takeover = access to someone's history; later = money (Phase C) |
| A2 | Progress rows: series, episode, position, completed, timestamps | viewing history, sensitive by inference (S2 section 1) |
| A3 | Device-held session secret (on phone / in browser) | bearer credential |
| A4 | Email address and any derived hash | PII; spam and phishing target |
| A5 | Backups, logs, rate-limit counters, idempotency rows | residue that outlives deletion |
| A6 | Aggregated `events_daily` counters | must stay non-personal |
| A7 | Report mailbox (owner inbox) | receives untrusted input from anyone |
| A8 | Owner's free-tier quotas and bill | cost exhaustion = outage |
| A9 | Secrets: DB credentials, HMAC/signing keys, email-sender key | server-side only |

**Trust boundaries**
1. App/PWA (untrusted client, on a possibly rooted/shared device) to API. Everything from the client is attacker-controlled, including ids, timestamps and "who am I".
2. API to database (API role must have least privilege; no DDL, no access to other tables than it needs).
3. API to email sender (third party; sees address and message content).
4. Browser origin: PWA storage is readable by any script on the origin (XSS = full session theft unless cookie is HttpOnly).
5. Device OS backups (iCloud/Google/iTunes) and screenshots/screen-recording.
6. Mail client opened by mailto (Report flow): the app sends nothing; the user's mail app and provider do. The mailbox is a boundary to the owner.
7. Host/CDN and log pipeline (sees IPs and URLs).
8. Provider backups and restores (copies of A2/A4 outside the live DB).

## 2. Actors

Remote anonymous attacker; attacker who knows a victim's email; malicious signed-in user (IDOR, abuse); bot farm (mass signup, quota burn); phisher/mail-scanner (prefetches links); someone with brief physical access to an unlocked device; malicious or buggy browser extension/XSS payload; owner's own mistakes (log line with a token, backup never purged); the user themselves (wants deletion/export, wrongly handed an "anonymous" account that cannot be recovered).

## 3. STRIDE-style threat table

S=Spoofing T=Tampering R=Repudiation I=Info disclosure D=DoS E=Elevation. "Control IDs" (C-xx) are defined in section 4. Likelihood/impact are my judgment, not measured.

| ID | Threat | STRIDE | L / I | Controls |
|---|---|---|---|---|
| T1 | **Account takeover** via guessable/stolen sign-in link, link prefetched or intercepted, email account compromise, SIM/email-recovery abuse, session fixation | S, E | M / H | C-01..C-06 |
| T2 | **Account enumeration** (sign-in, signup, resend, timing, error text, rate-limit differences) | I | H / M | C-07 |
| T3 | **Token storage on device** (secret in AsyncStorage / localStorage readable by XSS, backups, other apps on rooted device) | I, S | M / H | C-08, C-09 |
| T4 | **Replay**: reused magic link, captured bearer token, replayed `PUT progress` (older data overwrites newer), replayed delete-intent | S, T | M / M | C-10 |
| T5 | **IDOR** on per-user rows: `PUT /progress/{series}/{n}` or export/delete with another user's id; guessable ids; user id in path/body | E, I, T | M / H | C-11 |
| T6 | **Abuse / rate-limit evasion**: progress spam (write amplification), export spam, signup/login floods, oversize bodies, key-space exhaustion (arbitrary series/episode ids) | D, T | H / M | C-12 |
| T7 | **Mass signup / free-tier exhaustion** by bots; later Phase C free grants attach to accounts | D | H / M | C-13 |
| T8 | **Deletion leaves residue**: soft-deleted rows, sessions still valid, email hash re-linkable, rate/idempotency tables, analytics linkable, backups, logs, email provider copies, device copy, caches | I, R | H / H | C-14..C-17 |
| T9 | **Wrong-person deletion / export**: attacker or shoulder-surfer deletes or exports someone's data | E, D, I | L / H | C-18 |
| T10 | **Backups** keep deleted data, are unencrypted, restore resurrects deleted users | I | M / H | C-19 |
| T11 | **Logs leak PII/tokens** (magic link in URL query, bearer in header dump, email in error, IP + user id join, third-party APM) | I | H / H | C-20 |
| T12 | **Tampering with progress** (impossible positions, far-future timestamps, "completed" on locked episodes) | T | M / L | C-21 |
| T13 | **Report mailto abuse** (section 7) | S, T, D, I | H / L-M | C-22..C-24 |
| T14 | **Sign-in / account UI reachable when flag is off, or mock auth shipped** (store review builds; mock sign-in exists in native today per LEGAL 3.7) | E, I | M / M | C-25 |
| T15 | **Phase B data model blocks Phase C safety** (client-supplied user ids, device-bound entitlements, no tombstone design) | E | M / H | C-26 |
| T16 | **Email provider / third party** receives address and link, logs them, or is breached | I | L-M / M | C-27 |
| T17 | **Account merge / anonymous-to-email upgrade** abuse (attacker merges victim's anonymous device data, or second device clones) | S, E | L / M | C-28 |
| T18 | **Minors**: child creates account, data collected without parental consent | I | M / H (legal) | C-29, section 6 |
| T19 | **Dependency / supply chain** for auth libs, new SDKs (secure-store, email, analytics) silently changing the "no data" claims | T, I | M / M | C-30 |
| T20 | **Clock abuse**: client time used for expiry, or tokens valid beyond intent | T | L / M | C-10, C-21 |

## 4. Required controls (per threat)

**Takeover (T1) and sign-in design**
- C-01 No passwords. Email magic link (or one-time code) only if D1 says yes. Token 256-bit CSPRNG, stored only as a hash, single use, 15 min TTL (S2 value, tuning UNVERIFIED). The emailed URL opens a page that does a **POST** to confirm; a GET (scanner/prefetch) must never consume it.
- C-02 Sessions: server-issued secret (256-bit), stored as hash, 30 days sliding and 180 days absolute (S2 2.1), rotated on sign-in/merge; `DELETE /v1/sessions/current` revokes; "sign out everywhere" revokes all of a user's sessions.
- C-03 Bind sign-in to the browser that requested it where possible (a nonce cookie or in-app code entry) to reduce link-forwarding and cross-device interception (login CSRF). If the link is opened on another device, the user must re-enter a short code. UNVERIFIED as best practice detail; decide in design.
- C-04 Changing the email or adding a sign-in method requires a fresh confirmation from both old and new address; rotate all sessions on change.
- C-05 Per-account and per-IP limits on sign-in attempts and code guesses (S2 2.5: 3/h/email, 10/h/IP); one-time codes (if used) 6+ digits with attempt lockout.
- C-06 Notify the account email on new sign-in from a new device and on email change (no PII beyond the event).

**Enumeration (T2)**
- C-07 `POST /v1/auth/magic-link` always returns the same 202 body, same headers, and a similar response time for known and unknown addresses (send mail via an async queue, not inline). No "user not found" anywhere, including delete-intent, export and error pages. Per-email and per-IP limits return the same 429 for unknown and known emails.

**Token storage on device (T3), what to use in Expo**
- C-08 Native (iOS/Android): store the session secret in the OS secure store, not AsyncStorage. The standard Expo choice is `expo-secure-store` (Keychain on iOS, Keystore-backed encrypted storage on Android; behaviour and size limits UNVERIFIED, read the Expo docs for the pinned SDK before use). It is **not currently a dependency**: asking the owner first is required (free, but new dependency). Store only the session secret there; keep progress and settings in AsyncStorage as today. Set the least permissive "accessible" option the app can live with (after first unlock, not "always"; the exact option name UNVERIFIED) and consider excluding it from device backup/transfer so the secret does not migrate to another device (platform behaviour UNVERIFIED, test on real devices). Never store the secret in `app.json` extra, in a route param, in a deep-link URL kept in history, or in `console.log`.
- C-09 Web/PWA: there is no OS secure store. Preferred: an `HttpOnly; Secure; SameSite=Lax; __Host-` cookie on the same origin as the API (S2 2.1), so script cannot read it; CSRF defence per S2 (Origin check, JSON content type, no state change on GET). Do **not** put the bearer secret in localStorage/IndexedDB (readable by any XSS; Service Worker caches must also never store authenticated API responses). Strict CSP as a header (S2 Phase A item 1). If a cross-origin API is forced, say so as an explicit design exception and re-review.
- Shared device note: sign out must clear secret, in-memory state, cached progress for that account, and (web) call the server to revoke.

**Replay (T4, T20)**
- C-10 Magic-link and delete-intent tokens single use (atomic `UPDATE ... WHERE used_at IS NULL`); all expiry decided by the server clock; bearer sessions revocable; progress writes carry a server-assigned version or compare-and-set on `updatedAt` so an old captured request cannot overwrite newer data (last-write-wins by server time only, never client time); `Idempotency-Key` not needed for progress, but writes must be safe to repeat. TLS only; HSTS (S2).

**IDOR (T5)**
- C-11 The user id comes only from the authenticated session, never from path, query or body. Every query is scoped `WHERE user_id = :session_user`. Progress primary key `(user_id, series_id, episode_n)`; series/episode must exist in the catalog (404 for unknown, same 404 for hidden). Row ids are not exposed or are random (128-bit). DB-level defence in depth: row-level security if the platform has it (UNVERIFIED which platform). Export and delete take no id parameter (`/v1/me/...`).

**Abuse and rate limits (T6)**
- C-12 Reuse S2 2.5 limits; add: export 2/h/account, delete-intent 3/h, sign-in code guesses lockout, `PUT progress` 1 per 10 s per key plus 60/min per session, max rows per user = catalog size (also bounds storage), body cap 64 KB, handler timeout 5 s, strict schema (finite numbers, integer episode, positions within duration, unknown fields rejected). Global circuit breaker and budget alert so free-tier quota exhaustion is noticed (S2 Phase B).

**Mass signup (T7)**
- C-13 Per-IP and global account-creation ceilings (S2: 10/h/IP, 1000/h global; UNVERIFIED tuning); an account is only "created" after email confirmation (unconfirmed rows expire and are purged in 24 h); disposable-domain blocklist optional; no CAPTCHA vendor without owner approval (third-party, privacy impact); no free grants/entitlements attach to a new account in Phase C (S2 2.1). Optional proof-of-work or email-confirm-first flow is a free alternative.

**Deletion (T8, T9) and backups (T10)**
- C-14 `POST /v1/me/delete-intent` then `DELETE /v1/me` (S2 2.2). In Phase B (no payments) prefer **hard delete** in one transaction of: users row, sessions, progress, magic-link/code rows, device links, idempotency rows, email hash/ciphertext; revoke all sessions first; no 7-day soft-delete grace unless the owner decides it is worth the residue (a grace period is a deliberate retention and must be in the policy). If a grace period is used, deleted users must be unusable (all sessions dead) and the purge job must be tested.
- C-15 Re-signup with the same email after deletion creates a fresh user with no link to old data (no persistent `email_hash` tombstone unless a legal reason is documented; a hash of an email is still personal data, since it is reversible by guessing).
- C-16 Counter/aggregate tables (`events_daily`) carry no user id and no per-user dimensions, so deletion needs no change there; a test enforces the schema stays that way.
- C-17 Client side: on delete, clear secure store, AsyncStorage keys for the account, caches; keep or clear local-only progress by an explicit user choice shown in the dialog (the on-device data is the user's own; say what remains).
- C-18 Delete and export require a recent proof of control: a fresh sign-in (within 5-10 min) or a single-use confirmation, plus an in-app confirm dialog naming what will be erased. Send an "your account was deleted" notice to the email, which gives a recourse path if the delete was not the user's. Anonymous sessions: confirm dialog only, with a clear warning that without an account the data cannot be recovered or moved.
- C-19 Backups: encrypted at rest, access limited to the owner, rotation <= 35 days (S2 2.6, UNVERIFIED legal); documented in the privacy policy; a **restore runbook step re-applies the deletion log** (keep a minimal list of deleted user ids/hashed ids with a TTL equal to the backup rotation, so a restore does not resurrect deleted accounts); restore drills run in a scratch DB with no real emails where possible. Third-party copies (email sender's logs of the address, host logs): record retention and a deletion path per vendor (UNVERIFIED per vendor).

**Logs (T11)**
- C-20 Structured logs only, with an allowlist of fields (S2 2.6). Never log: query strings, `Authorization`, `Cookie`, `Set-Cookie`, request/response bodies, emails, magic-link URLs, signed URLs. Sign-in link tokens go in the POST body or the URL fragment, never a server-visible query string where avoidable (a fragment is not sent to the server; verify the page script then POSTs it). Access logs truncate or daily-salt-hash IPs; no IP-to-user-id join stored. Error handlers must not echo input. Third-party APM/crash tools are a new SDK and change the privacy label (C-30). Retention 14 days (UNVERIFIED legal).

**Tampering with progress (T12)**
- C-21 Server stamps `updatedAt`; clamp client hint to now+5 min (S2); positions 0..duration; `completed` only if position >= a threshold; progress for non-free episodes is accepted only if the user may watch them (in Phase B all are free; encode the rule now so Phase C does not need a migration). Progress is a convenience, never an entitlement source.

**Flag and mock auth (T14)**
- C-25 No auth/delete/sign-in UI in a build where the flag is off (LEGAL 3.7; existing tests in native/src/__tests__/accountsFlag.test.ts). Mock sign-in code must not ship in a build where `accountsEnabled()` is true: a gate checks that no `mock`/`fake` auth module is imported by production screens. Flag is compile-time/config, not remotely switchable by an attacker (server-side config only, never client-supplied).

**Phase C readiness (T15)**
- C-26 Use opaque server-generated user ids; never accept a client `deviceId`; keep one `user_id` per person with sessions as a child table (S2 table design); schema migrations expand/contract so a `transactions` tombstone (user_id nulled) can be added without touching progress.

**Third parties (T16)**
- C-27 Email sender: owner approval; data-processing terms read; sends only the link and fixed text; no tracking pixels or link-click rewriting (click tracking rewrites the magic link through a third-party domain and can leak/consume the token), no marketing use; SPF/DKIM/DMARC configured so links are not phished easily (UNVERIFIED mechanics).

**Merge (T17)**
- C-28 Anonymous-to-account merge only from the live session of that device; move rather than copy; merging is progress only in Phase B (low stakes); re-confirm email before merge. Define conflict rule: newest server `updatedAt` per episode wins.

**Minors (T18)** C-29: no age data collected (data minimisation); if the age rating or country rules require parental consent for accounts, keep accounts off (the whole app works without them) until a lawyer decides (section 6).

**Supply chain (T19)** C-30: every new dependency (secure-store, any auth/email SDK, any analytics) needs an owner-approved review note and a privacy-label diff in the same PR.

## 5. Data minimisation and label implications

**Collect (Phase B):** opaque user id; hashed session secrets with created/last-seen/expiry; progress rows (series, episode, position, completed, server `updatedAt`); email only if D1 requires it (store ciphertext plus a keyed hash for uniqueness, or only a keyed hash if the product can live without being able to read it; sending mail requires the plaintext at send time, so plaintext or reversible encryption is needed unless the sender holds it); coarse app/version. **Do not collect:** name, date of birth, phone, contacts, location, advertising id, device identifiers, per-play event streams, fingerprinting data, free-text fields, third-party analytics ids. IP addresses: transient rate-limit counters only, not stored in the DB (S2).

**Aggregated `events_daily`:** counters with no user id. Caution: low counts per day on a tiny user base can single out a person; apply a minimum bucket (do not publish counts under N; N is a policy choice) and keep it out of any per-user join.

**Apple App Privacy label (UNVERIFIED against the live form; VERIFIED in RESEARCH_POLICY_VERIFIED.md only that on-device-only data is not "collected" and a privacy policy link is required):**
- "Data Not Collected" must be **withdrawn** in the Phase B release. Expect to declare at least: Contact Info (email address) if emails are stored; Identifiers (user ID); possibly "Usage Data / Other usage data" for progress or product interaction tied to an identity. Purpose likely "App Functionality". Linked to the user: yes for ID/progress. Tracking: No if nothing is shared for tracking. Third-party SDKs and the email processor must be included in the answers. Final categories to be decided against the live form and a lawyer.
**Google Play Data safety (UNVERIFIED against the live form):** collection becomes "Yes"; likely "Personal info: email address" and "App activity" and "Device or other IDs: user ID", collected, for app functionality and account management, possibly shared with the email service provider (whether a processor counts as "sharing" is a form-definition question, UNVERIFIED); encrypted in transit: yes; **data deletion request path required** when accounts are created (the form's account-deletion questions and a web URL for deletion requests: UNVERIFIED, read the live requirement; Google asks for a deletion path usable outside the app as well, this is my recollection and must be checked). The in-app delete (Apple 5.1.1(v), VERIFIED in RESEARCH_POLICY_VERIFIED.md) is required if accounts can be created.
**Store review notes** (LEGAL 3.6) currently say "no accounts, no login": must be rewritten and a demo account or a flow that the reviewer can complete without a mailbox must be provided (a reviewer cannot receive your magic link; plan for a review-only test account that is disabled outside review, and that must not weaken production auth: a fixed code that works in production is a backdoor).

## 6. Obligations to put to a lawyer (items, not conclusions)

I give no legal conclusion; each line is a question with the reason it arises. Applicability depends on where the owner and the users are, and on the owner's legal entity (not yet set: LEGAL drafts have [OWNER] placeholders).
1. **Which regimes apply?** EU/UK GDPR (users in the EU/UK), India's Digital Personal Data Protection Act 2023 and its rules (owner in India; status of rules and commencement dates UNVERIFIED, check current text), US state laws, children's laws (COPPA, GDPR-K), others by launch country.
2. **Role:** is the owner a controller (GDPR) / data fiduciary (DPDP) for account and progress data? Are the host, database and email providers processors / data processors; do their terms include a data-processing agreement; any cross-border transfer mechanism needed (database region, email provider region)?
3. **Lawful basis and consent:** which basis for account data and progress sync (contract/legitimate interest versus consent); how consent is requested, recorded and withdrawn if consent is needed (DPDP is consent-centred; notice content requirements UNVERIFIED); whether a separate consent is needed for progress sync versus basic accounts.
4. **Notice/privacy policy content:** purposes, retention periods, recipients (hosts, email provider), transfers, rights, contact/grievance officer if required (DPDP names a grievance mechanism; exact requirement UNVERIFIED), data protection officer or representative thresholds.
5. **Data subject rights:** access/export (format and deadline), correction, erasure (and backups: is "purge on natural rotation <= 35 days" acceptable), withdrawal of consent, nomination of another person (DPDP right to nominate; UNVERIFIED), response times and identity verification for requests made by email.
6. **Children:** minimum age for an account in each target country; whether verifiable parental consent is required; whether the thriller content plus accounts changes the rating or store treatment; DPDP's treatment of children's data and any restriction on tracking/behavioural monitoring of children (UNVERIFIED).
7. **Retention:** how long progress, logs, backups, report emails (A7) and deletion logs may be kept; the deletion-log-for-restore list (C-19): is keeping hashed ids for the rotation window acceptable.
8. **Breach notification:** duties, deadlines and who to notify (regulator/users), and an incident runbook.
9. **Security safeguards "reasonable security"** standards expected by each law; whether this threat model's controls meet them is not for me to say.
10. **Email address hashing:** whether a keyed hash of an email is still personal data (my assumption: yes, treat it as such).
11. **Report mailbox:** the owner receives emails from third parties that may name real people or contain their emails; lawful basis, retention and deletion for that mailbox.
12. **Terms of use** for accounts: termination, abuse clauses, governing law.
13. **Store consistency:** that privacy policy, App Privacy label and Data safety form all say the same true thing (a mismatch is itself a store-rejection and legal risk).

## 7. Deletion and export requirements (engineering acceptance)

**Deletion**
- Reachable in at most 3 taps from Settings in the app (iOS, Android, web); no email-only or support-ticket-only path; works for accounts created in the app (Apple rule VERIFIED in RESEARCH_POLICY_VERIFIED.md; Google's deletion-path rules UNVERIFIED).
- Server: revoke sessions, then purge `users`, `sessions`, `progress`, token/code tables, idempotency rows, device links, any email data, in one transaction; return 204; idempotent (repeat returns 204/404 uniformly, no enumeration).
- Within a stated time (owner/lawyer set) all residue is gone: caches/CDN of API responses (API responses are `Cache-Control: private, no-store`), logs by rotation (14 days), backups by rotation (<= 35 days), the email provider's copy (vendor-specific), search indexes if any. Document each in the privacy policy with its period.
- Tombstones: none in Phase B. In Phase C, only payment transaction rows may remain, pseudonymised (S2 2.6).
- Client wipes local copies of server data and tokens; says what stays on the device (local-only progress) and offers a clear "also reset on-device data".
- Unconfirmed/abandoned signups purged in 24 h; inactive-account expiry (policy choice, e.g. delete after N months idle, owner/lawyer decision).

**Export**
- `GET /v1/me/export` returns JSON of every field the server holds about the user (profile fields, progress rows, session metadata with hashed secrets omitted, timestamps), generated on demand, not stored; rate limited (2/h); needs recent sign-in (C-18); delivered in the response or to the email on file (never to an address supplied in the request); no secrets, no other users' data, no internal ids of other tables. Format documented. Legal need for export is UNVERIFIED (section 6 item 5); cheap to build, so I recommend it.

## 8. Abuse of the mailto Report flow

What it is (native/src/core/report.ts, app/core/report.js, shared/contract/report.cases.json): the app builds `mailto:<REPORT_EMAIL>?subject=...&body=...` from series id, episode number and a reason from a fixed list; the app sends nothing; inputs are validated and replaced with "unknown"/"other" when bad; the URL is capped at 1800 characters; email must match a plain regex. `REPORT_EMAIL` is currently `report@example.invalid` (a placeholder; check-placeholders fails `--release`).

Threats and what holds:
| ID | Abuse | Holds today? | Required control |
|---|---|---|---|
| R1 | Header/parameter injection into the mailto (extra `?cc=`, `bcc`, CRLF in subject) via series/episode/reason | Mostly: series/episode/reason are validated and `encodeURIComponent` is used; the email address itself is regex-checked and fixed | C-22: tests with CR/LF, `%0d%0a`, `&bcc=`, `?`, `#`, unicode, very long values (section 9) |
| R2 | **Spoofed reports / spam**: anyone can email the mailbox without the app, so report volume is not evidence of anything; takedown spam or fake "copyright" claims to harass | Not preventable; mailbox is public | C-23: triage process; do not auto-act on a report; do not auto-reply with details; treat attachments and links as hostile; mailbox spam filtering; rate of reports is not an abuse signal |
| R3 | **Mailbox flooding / DoS** by scripted mail, filling the quota | No control | C-23: use a dedicated report address (not the owner's main one) with provider spam filtering; alert on volume |
| R4 | **Disclosure of user data via the report**: the user's own mail app adds their email address, name and possibly device signature; the optional free-text field (LEGAL 3.8 proposes one) invites personal content | Prefill is non-personal; user adds personal data themselves | C-24: privacy policy says reports go to the owner's inbox through the user's own mail provider, include the sender address and message, and are kept for N days; no logging of report contents by the app; do not add the account id or email to the prefill in Phase B (it would link a report to an account; if linking is wanted, make it an explicit opt-in checkbox) |
| R5 | **Phishing via the address**: a tampered app build or remote config pointing `REPORT_EMAIL` somewhere else | Constant in source; placeholder gate exists | C-22: the address never comes from the server, deep link or other remote input; a test fails if a different `mailto:` target is built from any parameter |
| R6 | **Content-based abuse** of the mail client: mailto handlers differ; very long URLs truncate; some clients auto-send? (they do not, the user presses send; UNVERIFIED across clients) | Length cap exists | keep the cap and test with the shared cases |
| R7 | **The "report" becomes a tracking beacon** if someday implemented through a web form/URL | Not today | If the flow ever moves to an HTTP endpoint, it needs its own threat model, rate limit, CSRF and no-PII design (LEGAL 3.8 "revisit when a backend exists") |
| R8 | Reports are the only moderation channel: an attacker reports everything to waste time, or a genuine rights/safety report is missed | n/a | owner SLA text must be one the owner can meet (LEGAL 3.8); keep a simple log of reports received/closed (in the mailbox itself, no new service) |
| R9 | Account deletion interacting with reports: a user reports, then deletes the account; the mailbox still holds their email | n/a | policy states reports are kept separately; lawyer item 11 |

## 9. Negative-test list (what the tests must prove)

Existing tests cover the flag, copy and the report builder; the items below are the new "must fail/must not" proofs for Phase B. Each should be an automated test against the real handler or built bundle unless marked manual.

**Authentication / takeover**
1. Magic link: used twice -> second fails; expired (15 min + 1 s) fails; token for email A cannot sign in email B; token altered by one character fails; a plain GET with the token does not consume it and does not create a session.
2. Token is stored hashed (DB and logs contain no raw token); a DB dump does not allow sign-in.
3. Sign-in confirm from a different browser/device than the requester does not silently log that device in (per C-03 decision) or requires the code.
4. Session fixation: a pre-set session cookie/secret is not accepted as authenticated after sign-in; secrets rotate on sign-in and on email change.
5. After sign-out, "sign out everywhere", account deletion and email change, previously issued secrets return 401.
6. Absolute and sliding expiry enforced using the server clock; client-supplied times ignored.
7. Email change requires confirmation from both addresses and sends a notification.

**Enumeration**
8. Known and unknown emails: identical status, body, headers (excluding request id) and statistically indistinguishable latency (assert under a threshold, not exact) for magic-link, resend, delete-intent; rate-limit 429 identical for both.
9. Signup/sign-in error messages never contain "exists", "not found", "registered".

**Token storage**
10. (Native) Unit/integration: the auth module reads and writes the secret only through the secure-store wrapper; a grep gate proves no `AsyncStorage.setItem` is called with a token-like key (`token`, `secret`, `session`, `auth`).
11. (Web) Session cookie has `Secure; HttpOnly; SameSite; __Host-; Path=/` and no `Domain`; no auth secret is present in `localStorage`, `sessionStorage`, IndexedDB, Cache Storage or the service-worker precache list after sign-in (browser test).
12. Service worker never caches `/v1/` responses (assert fetch handler bypass); authenticated responses carry `Cache-Control: private, no-store`.
13. Sign-out clears the secure store and local caches (test with a fake store).

**Replay / tampering**
14. Replaying an old `PUT progress` (older `updatedAt`/version) does not overwrite newer data; a request with `clientUpdatedAt` far in the future is clamped; `positionSec` NaN, Infinity, negative, > duration, non-number -> 400; unknown series/episode -> 404; extra fields -> 400.
15. Replay of a captured bearer after revocation -> 401.
16. Delete-intent token: single use, 5 min expiry, bound to the session that created it; a token from session A fails in session B.

**IDOR / authorization matrix (extends S2-G6)**
17. For every Phase B route and each identity {none, malformed, expired, revoked, other user, owner, anonymous-session-of-same-device-after-merge}: exact expected 401/403/404. A request that names another user's id in path, query or body is ignored or rejected, never honored.
18. Two users writing the same (series, episode): each reads only their own row; export and delete of user A never touches user B (seed two users, assert counts before and after).
19. Row ids and user ids are unguessable (length/format asserted); sequential-id enumeration not possible.

**Abuse / rate limits**
20. Each Phase B limit (C-12) returns 429 with `Retry-After`; progress rows per user never exceed catalog size; 10 000 distinct (series, episode) writes do not create rows; oversize/deeply nested JSON rejected; flood of signups with unconfirmed emails is purged by the job and does not exhaust storage.
21. Per-email limit cannot be bypassed by case changes, `+tag` aliases (documented behaviour), whitespace or unicode confusables (decide policy, test it); per-IP limit uses the right client IP behind the proxy (no trust of arbitrary `X-Forwarded-For`).

**Deletion / residue**
22. After `DELETE /v1/me` and the purge job: zero rows with that user id in every table (generic test enumerates all tables via the schema, so a new table fails the test until it is covered); sessions return 401; the email can re-register as a brand-new user with no old progress; no row reachable by email hash.
23. Delete without recent sign-in or without delete-intent token -> 401/403; delete for another user impossible; double delete is idempotent and uniform.
24. Backup-restore drill: restore a pre-deletion backup into scratch, run the deletion-log re-apply step, assert the deleted user is gone (the C-19 mechanism).
25. Log/privacy scan (extends S2-G15): scripted run of sign-in, sync, export, delete; grep application logs, DB, error output and test-run stdout for the raw token, session secret, the test email, the magic-link URL and raw IP; none may appear. Include error paths (500s, validation failures, 429s).
26. Export returns only the caller's data, includes no secrets or hashes of secrets, and is not cacheable.
27. Client: delete flow wipes the secure-store entry and account-scoped storage keys (fake store assertions).

**Flag / build**
28. With `accountsEnabled()` false, none of: sign-in, create account, delete account, Apple/Google, mock auth routes is reachable in the bundle (static scan of the built JS plus a route test); with `true`, the delete entry exists (Apple 5.1.1(v)).
29. Flag cannot be enabled by URL parameter, deep link, localStorage or server response in release builds.
30. Production build contains no mock auth, no fixed test code, no review-bypass backdoor (grep + a test that the review account path is disabled when `ENV=production`).

**Report flow**
31. Extend shared/contract/report.cases.json: series/episode/reason with `\r\n`, `%0d%0a`, `&cc=`, `?bcc=`, `#`, `@`, `<script>`, 10 000 chars, unicode normalisation tricks -> output has exactly one `?`, only the keys `subject` and `body`, the fixed address, length <= 1800; invalid email -> null.
32. No code path builds a `mailto:` from a query string, deep link, route param or network response; `REPORT_EMAIL` is a compile-time constant (grep gate), still failing `--release` while the placeholder remains.
33. Report flow performs zero network requests (mock fetch/XHR and assert not called), works offline, and Phase B prefill contains no user id/email/device info unless an explicit opt-in is set.

**Privacy copy / consistency**
34. A test (or release checklist script) that fails if copy.json still contains "no accounts", "no data collected" or "Data Not Collected" while `accountsEnabled()` is true; privacy policy and store-draft docs list the same data items as this model's section 5.
35. Lint of the API response schema: no field named email/ip/token in non-auth responses.

## 10. CI gates to add (numbered after S2's 18; each is new, not a duplicate)

Existing S2 gates already cover: secrets scan (1), dependency audit (2), static analysis incl. XSS sinks (3), deploy bundle (4), headers and cookie flags (5), authz matrix (6), locked media (7), entitlement bypass (8), concurrency (9), idempotency (10), webhooks (11), open-redirect/CSRF (12), rate-limit (13), magic-link auth tests (14), log/privacy and deletion test (15), migration/restore (16), schema fuzz (17), licence manual (18). Where a Phase B test above extends one of these, the gate grows in scope; the gates below are separate checks.

| Gate | Check | Fails when |
|---|---|---|
| S2-G19 | **Token storage lint**: grep/AST rule over native/src and app/ for auth secrets going to AsyncStorage/localStorage/sessionStorage/IndexedDB/Cache API/console | any match outside the one secure-store wrapper (items 10-12) |
| S2-G20 | **No unapproved new dependency**: diff of native/package.json and lockfile; `expo-secure-store`, any auth/email/analytics SDK must be listed in an `APPROVED_DEPS.md` entry with date and privacy-label note | a new package with no approval line (C-30) |
| S2-G21 | **Privacy-label consistency**: script compares data items declared in the privacy policy doc, App Privacy/Data safety drafts and the API response/DB schema field list | schema holds a field class (email, ip, device id, name) that the policy/labels do not declare, or labels claim "no data" while accounts flag is on (test 34) |
| S2-G22 | **Schema PII allowlist**: migrations parsed; any new column or table must be on an allowlist with a retention and deletion note | a column outside the allowlist, or a table not covered by the generic delete test (test 22) |
| S2-G23 | **Deletion completeness**: generic test that enumerates all tables/collections and asserts zero rows after delete + purge | new table not covered (test 22) |
| S2-G24 | **Backup restore + deletion-log re-apply drill** run weekly (extends S2-G16 which tests plain restore) | deleted user reappears (test 24) |
| S2-G25 | **Account-enumeration differential test**: replay known vs unknown inputs, compare status, headers, body, coarse timing | any difference (test 8) |
| S2-G26 | **Build-flag scan**: scan built bundles (native JS, web `dist/`) for sign-in, delete-account, mock auth strings and routes in flag-off builds, and for mock/test-code in flag-on production builds | tests 28-30; extends scripts/security/check-bundle.mjs |
| S2-G27 | **Log field allowlist test**: logger wrapper unit test plus a runtime grep of captured logs in the integration run for tokens, emails, IPs, query strings | tests 25 |
| S2-G28 | **Email-template/link test**: magic-link mail contains only the expected URL host and path, no tracking redirects or third-party domains, token in fragment or POST step as designed | link host not the app origin (C-27) |
| S2-G29 | **Mailto/report invariant test**: shared cases extended (test 31-33) in both JS and TS test runs; grep gate that no other `mailto:` construction exists | any new `mailto:` site or case failure |
| S2-G30 | **Cache-control gate**: every `/v1/*` response except public catalog is `private, no-store`; SW does not cache `/v1/` | tests 12, 26 |
| S2-G31 | **Quota/budget alert present**: infra check (manual evidence file dated within 30 days) that budget alerts and free-tier quota alerts are configured (S2 Phase B "alerts") | missing or stale evidence file |
| S2-G32 | **Release checklist** (manual, signed by owner, stored in docs/app/RELEASE.md): policy, labels, review notes updated, lawyer items (section 6) answered or explicitly accepted by the owner, review-account plan, deletion tested on a real device | any box unchecked |
| S2-G33 | **Placeholder gate extension**: `check-placeholders.mjs --release` also fails on `example.invalid`, `[OWNER` strings in shipped copy and legal pages (some exist already, extend to the new Phase B policy text) | any placeholder remains |

Wire G19-G23, G25-G30 into scripts/security/run-all.sh (npm-free style, as today) or the CI file; G24, G31, G32 are scheduled/manual. Note that run-all.sh currently runs only app/tests/*.test.mjs; native jest tests (native/src/__tests__) are not part of it (reading of the script only; not verified how native tests are run in CI).

## 11. Top residual risks and honest limits

- Without a decision on D1 the biggest risk is building email sign-in that Phase B does not need. Anonymous sync is far smaller.
- Web PWA cannot match native secret storage; cookie (HttpOnly) design depends on the API being same-origin, which depends on a hosting choice not yet made.
- "Delete" is only as complete as backups, logs and third parties; the promise in the policy must match the actual rotation.
- Store reviewers cannot use a magic link; a review account is a classic backdoor; design it so it cannot work in production.
- Privacy statements in the current drafts become wrong the day accounts ship.
- No test here proves legal compliance; section 6 is a list of questions, not answers.
