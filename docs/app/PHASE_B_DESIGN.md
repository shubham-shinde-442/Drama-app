# Phase B design: optional accounts, progress sync, account deletion (vendor-neutral)
Date 2026-11-29. Status: DESIGN, nothing implemented or run. Read: CLAUDE.md, FREE_LAUNCH_DESIGN, PRODUCTION_READINESS_PLAN, ADR-008/009, SECURITY_STAGE2_DESIGN, `native/src/core/{accounts,entitlements,state,progress}.ts`, `app/core/{entitlements,state,progress}.js`, `shared/contract/`. No official web page was fetched for this document: **every external fact (store rules, laws, vendor limits) is UNVERIFIED** and tagged so. Payments are Phase C and out of scope. No vendor is chosen; picking one needs owner approval (zero-cost rule).

## 1. Goals / non-goals
Goals
- G1 An optional account lets a viewer keep watch progress, likes and My List across devices (web PWA, iOS, Android) and survive reinstall.
- G2 In-app account deletion that removes server data end to end.
- G3 The client core stays pure and testable; the vendor sits behind two ports and can be swapped.
- G4 Web and native cannot drift: one set of shared fixtures drives both test suites.

Non-goals
- No payments, receipts, coin ledger, server-side entitlement enforcement (Phase C). Entitlements get a reserved, inert field only.
- No analytics, no social features, no chat/UGC, no video gating (mp4s stay public; see FREE_LAUNCH_DESIGN risk 9).
- No password handling by us. No admin tooling beyond what deletion/export needs.
- Not choosing a vendor, host, or auth method here (options in section 15).

## 2. What stays local-first
- The app must work with no account, offline, and with storage blocked, exactly as today. `accountsEnabled()` false or "signed out" = Phase A behaviour, byte for byte.
- `r12:v1` (localStorage / AsyncStorage) remains the single source the UI reads. The server is a replica for sync, never a runtime dependency: no screen waits on the network except the sign-in and delete screens.
- Sign-in is only offered from Profile/Settings and (optionally) a soft prompt after an episode ends. Never a gate before playback (also Apple 4.2/5.1.1 posture, UNVERIFIED reading; P6 recorded "5.1.1(v) allows no accounts" in RESEARCH_POLICY_VERIFIED.md, re-read before submission).
- Sync is best-effort and silent on failure; the UI shows a small "not synced" state, never blocks, never loses local data.
- Signing out keeps local data on the device (see 9.3 for the shared-device caveat).

## 3. Data model
Principle: sync only what the user created; derive nothing server-side. Everything is keyed by `(seriesId, n)`; today the client has one series, so progress is keyed by `n` only (client state `progress: {"3": 41.2}`). The wire format already includes `seriesId` so a second series is not a breaking change; the client maps legacy keys to `seriesId = catalog.series.id` at the sync boundary.

### 3.1 Client sync envelope (new, pure, in core)
Local state `r12:v1` stays as is (no key change). Sync metadata lives beside it in a new key `r12:sync:v1`:
```
SyncMeta {
  v: 1
  clientId: string            // random per install, 128-bit, not a user id
  userId: string | null       // server user id after sign-in
  fields: {                   // per-field logical stamp, ms epoch from injected `now`
    "progress/<series>/<n>": { t: number, del?: true }   // t = last local change
    "like/<series>/<n>":     { t: number, on: boolean }
    "myList/<series>":       { t: number, on: boolean }
    "last/<series>":         { t: number }
  }
  cursor: string | null       // opaque server cursor of the last pulled snapshot
  dirty: string[]             // field keys changed since last successful push
  migrated: boolean           // first-sign-in merge done (section 8)
}
```
Reason for a side key: `r12:v1` has no timestamps and `sanitizeState` rebuilds state from a whitelist, so adding stamps inside it would force a v2 migration on both clients. A side key keeps `STATE_KEY` untouched and web/native stay readable by old builds.

Drift noted: native `AppState` has `likes: number[]` and `myList: boolean`; web `defaultState()` has neither. Phase B WP-B1 must first bring web state to parity (add `likes`, `myList` with the same sanitizers) behind the shared fixture below, or restrict sync v1 to `progress` + `last` on web. Decision needed: owner question Q6.

### 3.2 Server records (logical; any SQL/KV/document store)
| Entity | Key | Fields | Notes |
|---|---|---|---|
| `users` | `id` | `createdAt`, `deletedAt?`, `status` (`active\|pending_delete`), `schemaV`, `authSubjects[]` (provider, opaque subject id) | No name/DOB. Email only if the auth method needs it; store as the provider returns it, never copy into other tables. |
| `progress` | `(userId, seriesId, n)` | `positionSec`, `completed`, `t` (client stamp), `serverT` (server stamp), `deleted?` | Row ceiling = catalog size (series x episodes), reject beyond. |
| `likes` | `(userId, seriesId, n)` | `on`, `t`, `serverT` | `on:false` kept as tombstone until compaction. |
| `mylist` | `(userId, seriesId)` | `on`, `t`, `serverT` | Native today has one global boolean; wire format is per series. |
| `lastWatched` | `(userId, seriesId)` | `n`, `t`, `serverT` | |
| `entitlements` | `userId` | `schemaV`, `payload` (opaque, **unused in Phase B**) | Placeholder so Phase C adds no table to the sync path. Phase B clients never write it and ignore it on read. Entitlements are NOT synced in Phase B: client entitlements are forgeable and the app is free (monetization off), so syncing them would create a false server truth. |
| `deletionRequests` | `userId` | `requestedAt`, `purgeAfter`, `state` | See section 9. |

Schema versioning
- `schemaV` on the user record and `v` on every wire message. Server accepts `v` in `[minV, curV]`, responds `426`-like `{error:"upgrade_required"}` below `minV`. Client treats an unknown higher `v` from the server as "sync paused, app still works" (never destructive).
- Forward-only, expand/contract migrations (as SECURITY_STAGE2 s3 Phase B); a client never needs a server migration to ship.
- Unknown fields are preserved on the server and ignored by clients (forward compatibility); sanitizers drop them locally.

## 4. Ports and adapters
Core rule (existing style): pure functions, injected `now`, no storage/DOM/RN/network imports in `core/`. Ports are plain interfaces; adapters (vendor, fetch, SDK) live outside `core/` (`native/src/services/`, `app/adapters/`). Result types, not exceptions, cross the port; an adapter that throws is caught by the sync runner and mapped to `{ok:false, kind:"unknown"}`.

Shared TS signatures (native TS; web gets the same shape as JSDoc typedefs in `app/core/sync.js`):
```ts
// ---- common
export type ErrKind = "offline" | "unauthorized" | "rate_limited" | "upgrade_required" | "conflict" | "server" | "unknown";
export type Res<T> = { ok: true; value: T } | { ok: false; kind: ErrKind; retryAfterMs?: number };

// ---- AuthPort: who is the user. No tokens leak into core; adapters keep them in Keychain/Keystore (native) or the vendor's cookie/storage (web).
export interface AuthSession { userId: string; provider: string; createdAt: number }
export interface AuthPort {
  /** Current session or null. Must not hit the network when it can answer locally (offline start). */
  current(): Promise<AuthSession | null>;
  /** Begin a sign-in; method names are adapter-defined strings from a fixed enum in config, never free text. */
  signIn(method: "email_code" | "apple" | "google"): Promise<Res<AuthSession | { cancelled: true }>>;
  signOut(): Promise<Res<void>>;
  /** Fresh re-authentication, required before deletion. */
  reauthenticate(): Promise<Res<void>>;
  /** Server-side deletion of the identity itself (separate from SyncPort.deleteAllData). */
  deleteIdentity(): Promise<Res<void>>;
  /** Fires on external sign-out / token revoked. Returns unsubscribe. */
  onChange(cb: (s: AuthSession | null) => void): () => void;
}

// ---- SyncPort: move field records. Dumb transport; ALL merge logic is in core (sync.ts), not in the adapter.
export interface FieldRecord { key: string; value: unknown; t: number; deleted?: boolean }   // key grammar in 5.1
export interface PullResult { records: FieldRecord[]; cursor: string; serverNow: number }
export interface PushResult { accepted: string[]; rejected: { key: string; kind: "stale" | "invalid" }[]; cursor: string; serverNow: number }
export interface SyncPort {
  pull(sinceCursor: string | null): Promise<Res<PullResult>>;               // full snapshot when cursor null
  push(records: FieldRecord[], baseCursor: string | null): Promise<Res<PushResult>>;  // idempotent by (key, t)
  /** Remove every server record of the signed-in user (not the identity). */
  deleteAllData(): Promise<Res<{ purgeAfter: number }>>;
  /** User's own data as JSON (data-access; legal need UNVERIFIED). Optional in v1. */
  exportData?(): Promise<Res<unknown>>;
}
```
Core module `sync.ts` / `sync.js` (pure, both clients, fixtures-driven):
```ts
export const syncKey = { progress: (s: string, n: number) => `progress/${s}/${n}`, like: ..., myList: ..., last: ... };
export function snapshotToRecords(state: AppState, meta: SyncMeta, seriesId: string): FieldRecord[];
export function noteLocalChange(prev: AppState, next: AppState, meta: SyncMeta, seriesId: string, now: number): SyncMeta; // diff -> stamps + dirty
export function mergeRecord(local: FieldRecord | undefined, remote: FieldRecord): { winner: FieldRecord; changedLocal: boolean };
export function applyRecords(state: AppState, meta: SyncMeta, remote: FieldRecord[], seriesId: string, now: number): { state: AppState; meta: SyncMeta };
export function firstSignInMerge(local: AppState, remote: FieldRecord[], meta: SyncMeta, seriesId: string, now: number): { state: AppState; meta: SyncMeta; toPush: FieldRecord[] };
export function planSync(meta: SyncMeta, online: boolean, now: number): "idle" | "pull_then_push" | "backoff"; // backoff schedule below
export function nextBackoffMs(attempt: number): number; // deterministic, no jitter in core; adapter adds jitter
```
Runner (impure, outside core): `createSyncRunner({ auth: AuthPort, sync: SyncPort, store, now })` mirrors `createAuthStore({ storage, now })`; the existing `native/src/state/auth.ts` and its mock providers are replaced by an `AuthPort` adapter only when `accountsEnabled()`.

Rule on the port: SyncPort never decides who wins. It stores records and returns them. This keeps the vendor swappable (hosted DB, serverless function, anything) and keeps the conflict rule testable in Node with no backend.

## 5. Sync and conflict rule
### 5.1 Record granularity and keys
`progress/<series>/<n>`, `like/<series>/<n>`, `myList/<series>`, `last/<series>`. Each is an independent last-write-wins register.

### 5.2 Rule
1. Timestamp `t` = client `now` at the moment of the user action (injected clock). The server also stamps `serverT`.
2. **Clamp**: a remote `t` more than 5 min ahead of `serverNow` is clamped to `serverNow` (a bad device clock cannot win forever; same idea as SECURITY_STAGE2 `clientUpdatedAt` clamp). The server does the clamp on push; the client re-clamps on pull using `serverNow`.
3. Per field: higher `t` wins; tie on `t` -> higher `serverT`; still tied -> the "safer" value (see per-field table). Deterministic and commutative so every device converges.
4. **Per-field exceptions (the point of not using plain LWW everywhere):**

| Field | Rule | Why |
|---|---|---|
| `progress` position | LWW by `t` normally, BUT `completed` is sticky and a "finished" record (deleted/cleared by `markEnded`) beats any older position; a position write older than a completion is dropped | Today `markEnded` deletes the progress key and sets `last`; naive max-position would resurrect a finished episode's resume point |
| `like` | LWW by `t`; tie -> `on:true` | Unlike then like on two devices should not flicker |
| `myList` | LWW by `t`; tie -> `on:true` | same |
| `last` | LWW by `t` | Resume target |

Rejected alternative: global "max position wins". It is simpler but wrong when the user rewatches from the start on purpose or after finishing; it also cannot express unlike or un-list. Max position is kept only as the tie-breaker inside a single device's own monotonic stream (the existing `recordProgress` clamp to duration is unchanged).

5. Deletion is a tombstone record (`deleted:true`, with `t`) so an offline device cannot resurrect a cleared episode. Tombstones older than 90 days and acknowledged by `cursor` are compacted server-side (period is a proposal; no external fact).

### 5.3 Worked examples (to become fixtures)
Times are ms epoch shortened to seconds for reading; series `room12`.
1. Two devices, different episodes. Phone: `progress/room12/2 = 30 s @ t=100`. Web: `progress/room12/3 = 12 s @ t=110`. Different keys, both kept. Result: both rows on both devices.
2. Same episode, newer wins. Phone `ep3 = 40 s @100`; tablet `ep3 = 10 s @200` (user restarted). LWW gives 10 s. Max-position would wrongly give 40 s; this is the reason for LWW.
3. Finished vs older position. Phone finishes ep3 (`deleted:true @300`, `last=3 @300`). Offline web still has `ep3 = 55 s @250`. After sync web receives the tombstone (300 > 250): no resume point on ep3. Reverse: web writes `ep3 = 20 s @350` (rewatching) beats the tombstone @300 and becomes the resume point.
4. Clock skew. A phone with a clock 3 days fast pushes `ep2 = 5 s @ now+3d`. Server clamps to `serverNow` (+/- 5 min allowance). Another device writing a minute later wins. Without the clamp the skewed phone would pin that field for 3 days.
5. Tie. Both devices like ep1 and unlike ep1 within the same ms (`t` equal, `serverT` differs): higher `serverT` wins; if equal, `on:true`.
6. Idempotent retry. Push of `like/room12/1 @100` is sent twice after a timeout: second is `accepted` (same key,`t`), no change.
7. Stale push. Device offline for a week pushes `myList=false @50` while server holds `myList=true @400`: server returns it in `rejected: stale`; the client then applies the server value locally (pull wins for that key).

### 5.4 Scheduling
- Pull on app start (if signed in and online), on foreground, after sign-in. Push debounced: on `pause`/`ended`/`pagehide`/app background, plus at most once per 30 s while playing (aligned with `SAVE_INTERVAL_MS = 5000` local saves, which stay local-only).
- Only `dirty` keys are pushed; a failed push leaves `dirty` untouched.
- Backoff on failure: 5 s, 30 s, 2 min, 10 min, 1 h, cap 1 h (proposal); `retryAfterMs` from the server overrides; reset on success. Auth `unauthorized` stops sync and shows "Sign in again" (local data untouched).
- Server enforces: payload 64 KB, record count <= catalog size, min write interval per key (SECURITY_STAGE2 2.5 proposes 1 per 10 s; tuning UNVERIFIED).

## 6. Flag gating: `accountsEnabled()`
- Source: `expo.extra.accountsEnabled === true` in `native/app.json` (existing, default OFF, `accounts.ts`). Web needs the same: add a `window`-free equivalent read from a `app/data/config.json` key `accountsEnabled`, with an `accountsFromConfig(obj)` twin pinned by a shared fixture (WP-B1; today the web has no such flag).
- When OFF: no sign-in/delete/sync UI, `SyncRunner` is never constructed, no network calls, `r12:sync:v1` never written, no auth SDK code reachable. Test: with flag off, a recording fake of both ports asserts zero calls.
- When ON but signed out: UI shows "Sign in to sync" only; behaviour otherwise identical to OFF.
- The flag is a build-time/config switch; it is not a remote kill switch. A separate server-side `syncEnabled` response field (`pull` returns `{disabled:true}`) lets the owner stop sync without a release (proposal, Q8).
- ADR-009 consequence: store builds with the flag OFF must contain no account UI (P1 done). Flipping it ON for a store build is a release decision tied to the store questionnaires and privacy policy update (section 9.6).

## 7. Offline and error states
| Situation | Behaviour |
|---|---|
| No network at start | `AuthPort.current()` answers from local session; app runs; sync status "Offline, will sync later" |
| Offline while signing in | Sign-in screen shows an inline "No connection. Try again" with Retry; nothing local changes; Back always works |
| Push fails (offline / 5xx / 429) | Keep `dirty`, backoff, silent; Profile shows "Last synced <time>" and a small "Sync now" button |
| `unauthorized` (token revoked / user deleted elsewhere) | Stop sync, keep local data, show "You were signed out" banner and Sign in again; no data wipe |
| `upgrade_required` | Sync paused with "Update the app to keep syncing"; app keeps working |
| Server returns higher `v` / unknown shape | Treated as `upgrade_required`; sanitizers drop unknown fields; never throw into UI |
| Storage blocked (private mode) | Sign-in still possible; sync meta in memory only; warn "Progress can't be saved on this device" (reuses existing `persistent=false` notice) |
| Sign-in cancelled | `{cancelled:true}`, no error toast |
| Deletion fails midway | See 9.4; never claim success until both calls succeed |
| Account deleted on another device | Next call -> `unauthorized`; client treats as signed out and offers to keep or clear local data |
All error copy goes through `copy.json` keys (web and native, parity-tested as today) and must be actionable plain language; no codes shown.

## 8. Migration of existing local state on first sign-in
Situation: an install has months of local progress/likes/list and may sign in on a device where the server already has data.
1. Precondition: `meta.migrated === false`. Take a pre-merge backup copy of `r12:v1` as `r12:v1:bak-presync` (single slot, deleted after 30 days or on successful second sync; proposal). This makes the merge reversible.
2. Pull full snapshot (`cursor=null`).
3. `firstSignInMerge`:
   - Local records that have no stamp (legacy state never had stamps) get a **synthetic `t`**: `t = now` for `last`, and for each progress/like/myList `t = firstSeenAt` if known, else `0`. Using `0` for unstamped local data means "server wins any real conflict", while local-only keys (not on the server) are kept and pushed. Rationale: legacy data has no honest timestamp; claiming "now" would let stale local state overwrite newer server data from another device.
   - Union by key; conflicts resolved by 5.2 with those stamps.
   - Exception: for `last`, if both exist and local `t=0`, server wins.
4. Apply merged state locally, push `toPush` (local-only keys), set `migrated=true`, persist meta.
5. UI: a one-time sheet "Your progress on this device was combined with your account" with no choice required; Undo available for the backup window (restores `bak-presync` and re-marks the keys dirty). A per-key choice UI is explicitly not built (over-engineering for a progress counter).
6. Local entitlements (`weeklyUntil`, `episodes`) are NOT uploaded and not touched in Phase B (section 3.2).
7. Signing out then signing in as a **different** user on the same device: before step 1, ask "Keep this device's progress for the new account?" (default No: reset local progress/likes/list to defaults, keep settings). Prevents one person's history merging into another's account (shared-device privacy). Settings (`muted`, `captions`) are device-local and never synced.
8. Web <-> native schema drift: any key a client does not understand is skipped, never dropped from the server copy.

## 9. Account deletion end to end
### 9.1 Requirement (UNVERIFIED)
Apple App Review Guideline 5.1.1(v) is believed to require in-app account deletion for apps that support account creation; P6 recorded it as verified in RESEARCH_POLICY_VERIFIED.md but this document did not re-read the page. Google Play is believed to require a deletion path (in-app and a web URL) for apps with accounts and a Data safety declaration (UNVERIFIED here). Re-read both before submission.
**Sign in with Apple: ITEM TO VERIFY ONLY.** Apple has had a rule that apps offering third-party/social sign-in must also offer an equivalent privacy-preserving option; whether and how it applies depends on which sign-in methods are chosen (e.g. email-code only may be exempt). Do not decide it here; owner/lead verifies against the current guideline text once the method list (Q2) is fixed.
Also UNVERIFIED: whether Apple requires token revocation at the Apple identity provider when deleting an Apple-sign-in account.

### 9.2 Flow (user-visible)
Profile -> Account -> "Delete account" (visible only when `accountsEnabled()` and signed in; two taps from Profile) ->
1. Explain exactly what is deleted and what stays on the device (local data) and how long server purge takes.
2. `AuthPort.reauthenticate()` (fresh sign-in; guards against a stolen unlocked phone).
3. Confirm button labelled "Delete my account" (destructive style, not a bare "OK"); optional checkbox "Also clear progress on this device" default ON.
4. Progress state; success screen "Account deleted" -> app returns to signed-out local-first mode.
### 9.3 Local effects
- `AuthPort.signOut()`, drop `r12:sync:v1`, remove `r12:v1:bak-presync`. If the checkbox is on: reset progress/likes/myList/last (reuse `resetDemo`-style helper, settings kept). Entitlements untouched.
### 9.4 Server effects and ordering
Order matters so a failure leaves a recoverable state:
1. `SyncPort.deleteAllData()` -> server marks `pending_delete`, immediately revokes all sessions, hides data, returns `purgeAfter`.
2. `AuthPort.deleteIdentity()` -> removes identity at the auth vendor.
3. Server purge job at `purgeAfter` hard-deletes users/progress/likes/mylist/lastWatched/entitlements/deletionRequests. Grace period proposal: 0 days for data a user explicitly deletes (immediate, irreversible) vs SECURITY_STAGE2's 7-day soft delete; the 7 days exist for "recover from mistaken deletion" and conflict with "delete means delete". Decision Q4; default proposed: immediate hard delete of progress data, identity removed at once, backups age out on natural rotation (upper bound UNVERIFIED, SECURITY_STAGE2 says <= 35 days, documented in the privacy policy).
- If step 1 succeeds and step 2 fails: server data is gone, identity remains -> client shows "Almost done, tap to finish" retrying step 2; a re-sign-in with that identity creates an empty account. If step 1 fails: nothing happened; show retry; never display success.
- Idempotent: repeating delete on an already-deleted user returns ok.
- Offline: deletion is NOT queued silently; the screen says "You need a connection to delete your account". (A queued deletion the user believes happened is worse.)
### 9.5 What is retained
Nothing user-linked in Phase B (no payments). Aggregate counters, if the owner ever adds them, carry no user id (SECURITY_STAGE2 `events_daily`). Phase C will add retained pseudonymised transaction rows (out of scope).
### 9.6 Companion obligations (owner / legal)
Privacy policy must describe server storage, retention and deletion (LEGAL_AND_STORE_DRAFTS.md needs updating, human review). A public web deletion URL/page with the same function and a support contact may be required by Google Play (UNVERIFIED). Data export (`exportData`) is optional for v1; legal necessity UNVERIFIED. Minimum age: the existing mock auth stores an "ageOk 16+" flag; minimum-age rules and whether to collect age are a legal question (Q5).

## 10. Contract fixtures (anti-drift)
Existing pattern: `shared/contract/*.json` read by both test suites (`entitlements`, `catalog`, `flow`, `report` cases). Add:
- `shared/contract/sync.merge.cases.json`: `{name, local, remote, now, serverNow, expect:{winner, changedLocal}}` covering all of 5.3 plus clamp, tombstone, tie-break, unknown field preserved.
- `shared/contract/sync.state.cases.json`: `{name, prevState, nextState, now, expectDirty[], expectStamps}` for `noteLocalChange` (including `markEnded`, `recordPlayed` < 3 s no-op).
- `shared/contract/sync.firstsignin.cases.json`: local legacy state + remote snapshot -> merged state + `toPush` + backup flag; including different-user reset.
- `shared/contract/sync.wire.cases.json`: the exact JSON of `FieldRecord`, `PullResult`, `PushResult`, error mapping, `v` handling; valid and invalid samples (oversize, NaN, negative, unknown key grammar).
- `shared/contract/account.flag.cases.json`: `accountsFromConfig` inputs (`true`, `"true"`, `1`, `null`, missing) -> only literal `true` is ON (mirrors `accountsFlag.test.ts`).
- `shared/contract/delete.flow.cases.json`: sequence of port outcomes (each step ok/err/offline) -> expected UI state and local effects (9.4 table).
Rules: fixtures are the spec; both `app/core/sync.js` and `native/src/core/sync.ts` must pass the same files; a fixture change requires both suites green in one PR (CI runs both). Add a "fixture file list is complete" test that fails when a new `sync.*.json` is not referenced by both suites. Also a server-side contract test (WP-B3) runs the SAME merge and wire fixtures against the real backend adapter (or its in-memory fake) so the adapter cannot diverge from the clients. Test doubles `FakeAuthPort` and `FakeSyncPort` (in-memory, deterministic clock) live in `shared/contract/fakes/` as plain JS importable by both suites.

## 11. Test plan
Unit (pure, Node, no network): all merge fixtures; `noteLocalChange` diff; `planSync`/`nextBackoffMs`; wire sanitizers; flag; `sanitizeState` unchanged (existing tests still pass: web 177, native 364 baseline from PRODUCTION_READINESS_PLAN); property-style test: for random op sequences on two replicas, applying records in any order and with duplicates converges (commutative/idempotent/associative).
Runner tests with fakes: sign-in -> first-sign-in merge -> push; offline -> dirty kept -> reconnect -> flushed once; `unauthorized` mid-sync stops and preserves local data; `upgrade_required`; storage-blocked path; flag OFF makes zero port calls; double sign-in (`busy`); sign out/in as different user; deletion table of 9.4 (each failure point).
Security/privacy (adapted from SECURITY_STAGE2 s4, proposals): authz matrix (other user's records -> 403/404, IDOR on `(userId,...)`), payload caps, rate limits return 429 + `Retry-After`, clock-skew clamp, no tokens/emails in logs, after deletion no row references the user (scripted check), dependency audit and secret scan (`scripts/security/run-all.sh` already exists) cover the new adapter, no new dependency without owner approval.
Manual (owner/device, mark UNVERIFIED until done): sign in/out/delete on iOS device, Android device, installed PWA; airplane-mode matrix; VoiceOver/TalkBack on sign-in and delete screens; two devices converging; shared-device change-of-user prompt.
Accessibility acceptance: every new control has label/role, destructive confirm is not colour-only, Dynamic Type safe, errors announced (WP5 style).

## 12. Work packages (disjoint file ownership)
Order: B0 (owner) -> B1 -> (B2 || B3 || B4) -> B5 -> B6. `tsc` must stay clean; run `node --test app/tests/*.test.mjs && cd native && npx tsc --noEmit && npx jest` after each.
| WP | Role | Owns (exclusive) | Depends |
|---|---|---|---|
| B0 | Owner decisions | Q1-Q8 below; vendor shortlist approval | none |
| B1 | Core + contract | `app/core/sync.js`, `native/src/core/sync.ts`, `native/src/core/types.ts` (sync types only), `shared/contract/sync.*.json`, `shared/contract/account.flag.cases.json`, `shared/contract/delete.flow.cases.json`, `shared/contract/fakes/*`, `app/tests/sync.test.mjs`, `native/src/__tests__/sync.test.ts`, web state parity for `likes`/`myList` in `app/core/state.js` + its test | B0 (Q6) |
| B2 | Native client | `native/src/services/auth/*` (AuthPort/SyncPort adapters, stubs until vendor), `native/src/state/sync.ts` (runner), `native/src/state/auth.ts` (replace mock when flag ON), `native/src/screens/tabs/Profile.tsx` (account section), new `native/src/screens/{SignIn,DeleteAccount}.tsx`, `native/src/core/accounts.ts`, matching tests | B1 |
| B3 | Backend | `backend/**` (schema, migrations, handlers, purge job), `backend/tests/**` running the shared fixtures, `docs/app/backend/*` runbook | B0 vendor approval, B1 wire fixtures |
| B4 | Web client | `app/adapters/*`, `app/sync.js` (runner), account/delete UI parts of `app/app.js` and `app/index.html`, `app/data/config.json`, `app/sw.js` (never cache auth/sync endpoints), web copy keys in `app/data/copy.json` | B1 |
| B5 | Copy + legal drafts | `native/src/data/copy.json` + `copy.ts` and `app/data/copy.json` account/error/delete strings (parity test), `docs/app/LEGAL_AND_STORE_DRAFTS.md` (privacy, deletion URL text) | B2, B4 |
| B6 | QA + security | `docs/app/qa/MANUAL_CHECKLIST_PHASE_B.md`, e2e flows, extend `scripts/security/*` (check no tokens in repo, flag OFF bundle contains no account code paths where feasible) | B2-B5 |
Copy-file ownership conflict note: `copy.json` files are touched by B2/B4 only for the key list agreed in B1; B5 owns wording. If that is too fiddly, give B5 sole ownership and have B2/B4 reference keys defined first.

## 13. Risks
- Web/native hand-port drift (existing, ADR-008): mitigated by fixtures; web state already lacks likes/myList.
- Native-first stores: Apple 4.2 and AI-content review are separate from this work.
- Vendor lock-in leaking into core: reject any PR importing a vendor SDK under `core/`.
- LWW loses a legitimate older edit by design; acceptable for progress/likes, not suitable for entitlements/ledger (Phase C must not reuse this rule).
- Deletion: the legal retention and backup-age claims are UNVERIFIED and must not be put in the privacy policy until checked by a human.
- A "free-tier" backend can stop silently at quota; B3 must include quota alerts (SECURITY_STAGE2 Phase B line).
- Mock auth in native today keeps age gate and display name; real adapter must not store more than needed.

## 14. Definition of done for Phase B
Flag OFF build identical in behaviour to Phase A (tests); flag ON: sign in, sync across two clients, offline recovery, first-sign-in merge with undo, delete end to end with the server verified empty, fixtures green on web, native and backend, privacy policy and store answers updated by the owner, deletion path described, quota alerts set, owner has approved every vendor and cost in writing.

## 15. Open owner questions
- Q1 Vendor class and cost: approve one hosted option from a shortlist (hosted BaaS, serverless+SQL, self-run). Free-tier limits and terms are UNVERIFIED for all; needs a research pass (P6-style) before choosing. Any cost needs a yes.
- Q2 Sign-in methods: email one-time code only (simplest, no social SDKs), plus Apple and/or Google? This decides the Sign in with Apple obligation (verify, section 9.1).
- Q3 Should web and native share one account system (same identity on PWA and apps)? Assumed yes.
- Q4 Deletion: immediate hard delete (proposed) or 7-day grace (SECURITY_STAGE2)? Backup retention wording?
- Q5 Minimum age and age collection (legal, UNVERIFIED); existing mock stores "16+".
- Q6 Sync scope for v1: progress + last only, or also likes and My List (web needs state parity work first)?
- Q7 Data export: ship in v1 or later (legal need UNVERIFIED)?
- Q8 Remote switch: add server-side `syncEnabled` kill switch (proposed)?
- Q9 Grandfathering/entitlements: confirm Phase B syncs none; the placeholder row stays unused until Phase C.
- Q10 Where the public deletion/support page lives and which contact address (placeholder `report@example.invalid` still blocks `--release`).

## 16. Red-team fixes (2026-11-29, REDTEAM_REPORT RT-04 to RT-10)
Core only (`native/src/core/sync.ts`, generated `app/core/sync.js`, fakes); pinned by new cases in `shared/contract/sync.{state,wire,firstsignin}.cases.json` and `delete.flow.cases.json`, run by both suites. There is still no runner; the rules below are what the runner (WP-B2/B4) must call.
- **RT-04 lost update.** A re-stamped key is always strictly newer than its previous stamp (`t = max(now + skewMs, prev.t + 1)`; this also makes a local edit beat the remote value it replaces when the clock is behind it). `applyPushResult(meta, res, sent)` now takes the pushed records and clears a key only if it was sent and its current stamp still equals the sent one; an edit made while the push was in flight stays dirty. A key the server lists but that was never sent stays dirty.
- **RT-05 backoff.** `MAX_BACKOFF_MS = 1 h` caps both the schedule and server `retryAfterMs` (was 24 h). `retryAt` is always `now + wait`; `planSync` treats a `retryAt` more than 1 h after `now` as invalid (set under a wrong clock) and syncs.
- **RT-06 non-finite clock.** `planSync` returns `"backoff"` (no network) for NaN/±Infinity/non-number `now`; `noteSyncFailure` counts the failure but never writes a NaN `retryAt`; `noteLocalChange`/`noteServerClock` ignore a bad clock. The runner waits `nextBackoffMs(failures)` and asks again, so there is no tight loop.
- **RT-07 slow device clock (decision: learn the skew, re-stamp, surface).** Server time is the reference but the server does not re-stamp (that would break design 5.3 example 7, where a correct but offline device must lose). Instead every server reply feeds `noteServerClock(meta, serverNow, localNow)` (`applyPull(..., localNow)` does it before the merge). An offset over 5 min is stored as `meta.skewMs` and added to every new stamp. When the clock is found slow, the stamps of this device's dirty keys are moved forward by the offset, so a finished episode, like or My List change made with the slow clock wins as it should and does not reappear. Stamps are never moved back (fast clocks stay with the server clamp). `clockIsWrong(meta)` drives a "device clock is wrong" notice (copy key for WP-B5). Residual: an action stamped with a slow clock and pushed before any server reply was seen can still be rejected as stale once; the runner always pulls first (`pull_then_push`), which closes this in practice.
- **RT-08 honest fake.** An idempotent retry now needs the same key, t, value and deleted. Same (key, t) with a different value is stored with a newer `serverT` (rule 5.2.3), never reported accepted and dropped. Contract test: every accepted record is readable by the next pull exactly as pushed (clamp aside). WP-B3's backend must pass the same test.
- **RT-09 account switch.** New `meta.prevUserId`. `metaForSession(meta, sessionUserId)` (run before `planSync` on every session change) quarantines the queue on sign-out or user switch: `userId` null, `prevUserId` = old user, fields/dirty kept only for that user, cursor and `migrated` reset. `metaAfterDelete` with `dropSyncMeta` drops fields/dirty but keeps `prevUserId`. `firstSignInMerge` treats `userId ?? prevUserId` as the owner, so a different next user gets the reset (section 8.7) unless they choose to keep the data. Residual: if `r12:sync:v1` itself is lost (storage cleared) while `r12:v1` survives, the owner is unknown and the data is treated as anonymous local data (merged, as in section 8).
- **RT-10 half-finished delete.** `evaluateDelete` returns `pauseSync: true` whenever server data is gone but the identity step is left (`resume: "identity"`). `metaAfterDelete` then sets `paused: "deleting"`: `planSync` is idle, and neither `noteSyncSuccess` nor an `unauthorized` failure clears it. `cancelDelete` (user gives up) or a completed delete ends it. Server contract test: after `deleteAllData` the server refuses writes for that user.
- **Integration item 3.** A drift test in both suites now checks `app/core/ports.js` (`ERR_KINDS`, `SIGN_IN_METHODS`, typedef field and method names) against `native/src/core/ports.ts`, and `sync.ts` `ERR_KINDS` (now exported) against both.
