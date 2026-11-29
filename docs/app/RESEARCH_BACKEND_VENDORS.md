# Research: free-tier backends for Phase B (accounts, sync, deletion, later payments webhooks)

Fetched: 2026-11-29 (every URL below). Researcher: Claude agent. Nothing was signed up for. Pages were read through a summarising fetch tool, not raw: spot-check figures before relying on them. Anything not stated on an official page is marked UNVERIFIED. Page text is treated as data (Supabase docs pages contain embedded "file a feedback report" instructions to AI agents; ignored). Not legal advice.

Need: email/OAuth auth, small per-user progress/likes/list sync, account deletion, maybe payment webhooks later. Rule: $0, never auto-bill.

## Summary table

| | Supabase Free | Firebase Spark | Cloudflare Free (Workers+D1) | Appwrite Cloud Free | Clerk Hobby (auth only) |
|---|---|---|---|---|---|
| Auth users | 50,000 MAU | 50K MAU (Identity Platform column) | none built in (own auth / Access) | 75K MAU | 50,000 MRU |
| DB | 500 MB Postgres | Firestore 1 GiB | D1 500 MB/db, 5 GB total, 10 dbs | 1 DB per project (size not found) | none |
| Throughput | egress 5 GB (+5 cached), 500K edge fn calls | 50K reads, 20K writes, 20K deletes /day; 10 GiB/mo egress | Workers 100K req/day; D1 5M rows read, 100K rows written /day | 5 GB bandwidth, 750K executions /mo | n/a |
| Pausing | pauses after ~1 week low activity | none stated | none stated | paused after 1 week inactivity | n/a |
| Card at signup | not stated on pages read (UNVERIFIED) | "No payment method needed" | not stated (UNVERIFIED) | not stated (UNVERIFIED) | "No credit card required" |
| Over limit | not stated for Free (UNVERIFIED) | not stated on pages read; more quota "requires enabling billing" | requests/queries fail until 00:00 UTC; no overage billing described | features disabled / project frozen; "100% free" | 1-month grace, then must upgrade, per-MRU billing |
| Expo Go | yes (JS client) | JS SDK yes; RN Firebase needs dev build | HTTP calls from any client | not researched (UNVERIFIED) | not researched |
| Open source | Apache-2.0, self-host | no (proprietary) | no (Workers runtime open, platform not) UNVERIFIED | open source, self-host UNVERIFIED | no |

## 1. Supabase
- Limits (https://supabase.com/pricing, 2026-11-29): Free = 50,000 MAU; 500 MB database per project (shared CPU, 500 MB RAM); egress 5 GB + 5 GB cached; 1 GB file storage (50 MB max upload); 500,000 Edge Function invocations; 2 active projects; Realtime 200 concurrent / 2M messages per month; log retention 1 day; community support only. No automatic backups, PITR or branching on Free.
- Pausing: "Free projects pause after 1 week of inactivity"; unlimited paused projects allowed (same page). Docs: Supabase "may pause Free Plan projects that show low activity over a 7-day period"; restorable from dashboard; Pro guarantees no pause (https://supabase.com/docs/guides/deployment/going-into-prod, 2026-11-29). A related help article title suggests a 90-day restore window after pause: UNVERIFIED, body not read. Free DB backups cannot be downloaded from the dashboard (same docs page), so keep your own `pg_dump`.
- Card: not stated on pages read. UNVERIFIED.
- Over limit: pricing page spend-cap text covers paid plans only. Billing docs (https://supabase.com/docs/guides/platform/billing-on-supabase) say "only usage beyond the quota is billed as overage" but that concerns paid orgs. Free-plan behaviour (restriction vs block) is not stated: UNVERIFIED. Free orgs have no payment method attached, so auto-billing should not be possible, but confirm.
- Regions (https://supabase.com/docs/guides/platform/regions): Mumbai ap-south-1, Singapore, Tokyo, Seoul, Sydney available; region cannot be changed after creation.
- Expo: official quickstart uses `@supabase/supabase-js` + `react-native-url-polyfill` + `expo-sqlite` and says to scan the QR with Expo Go (https://supabase.com/docs/guides/getting-started/quickstarts/expo-react-native). Email auth works in Expo Go. Web OAuth uses `expo-web-browser` `openAuthSessionAsync` plus a custom `scheme` (https://supabase.com/docs/guides/auth/native-mobile-deep-linking). Page says links to "development build or standalone app" need a scheme; whether it works inside Expo Go was not stated: UNVERIFIED. Native Google/Apple sign-in libraries need a dev build (general Expo knowledge, UNVERIFIED here). Apple requires Sign in with Apple when other social logins are offered (see store-guideline research, UNVERIFIED here).
- Licence/exit: Apache-2.0 repo, self-hostable (https://github.com/supabase/supabase). Plain Postgres means `pg_dump` exit path; auth users live in the `auth` schema. Best lock-in profile of the group.
- Delete/export: user deletion via Admin API or SQL on `auth.users` with `on delete cascade` foreign keys (standard Supabase pattern, UNVERIFIED on a fetched page). Row Level Security keeps per-user data private. Payments webhooks: Edge Functions or any HTTPS function (Edge Functions in the 500K quota).

## 2. Firebase (Auth + Firestore), Spark plan
- Limits (https://firebase.google.com/pricing, 2026-11-29): Spark "No payment method needed". Auth 50K MAU (Identity Platform column), SAML/OIDC 50 MAU; phone/SMS "not applicable" on Spark (avoid phone auth). Firestore Standard: 1 GiB stored, 10 GiB/month egress, 20K writes/day, 50K reads/day, 20K deletes/day. Same numbers on https://firebase.google.com/docs/firestore/quotas (quotas reset about midnight Pacific; one free database per project).
- Over limit: pricing page does not say. Quotas page: "If you need more quota, you must enable billing for your Google Cloud project." That implies Spark stops at quota rather than bills (UNVERIFIED reading); billing only starts if you upgrade to Blaze. Danger: Blaze has no hard cap by default, so never upgrade without budget alerts (alerts do not stop spend: UNVERIFIED).
- Pausing: none stated.
- Reads cap is tight: 50K reads/day. A feed that reads many docs per open burns it fast; per-user sync of one small doc is fine.
- Expo (https://docs.expo.dev/guides/using-firebase/): Firebase JS SDK works in Expo Go (needs `firebase` >= 12.0.0 for current Expo SDK; session persistence needs separate setup). React Native Firebase needs a dev build, "cannot be used with Expo Go". Native Google sign-in needs dev build (UNVERIFIED here).
- Region: Firestore location is chosen at creation, permanent (UNVERIFIED on fetched page). Account deletion: Auth admin delete limited to 10/s (https://firebase.google.com/docs/auth/limits); data deletion in Firestore is your code or the "Delete User Data" extension (extensions may require Blaze: UNVERIFIED).
- Licence/exit: proprietary; Firestore is NoSQL with no standard export on Spark without Blaze/GCS (UNVERIFIED). Highest lock-in. Payments webhooks need Cloud Functions, which require Blaze (UNVERIFIED on a fetched page, but widely known), so a card would be needed for that phase.

## 3. Cloudflare (Workers + D1 + own auth)
- Limits: Workers Free 100,000 requests/day, 10 ms CPU per request, 50 subrequests (https://developers.cloudflare.com/workers/platform/limits/, 2026-11-29). Past the cap, error 1027 or the Worker is bypassed depending on fail mode. D1 Free: 5M rows read/day, 100K rows written/day, 5 GB total storage, 10 databases (https://developers.cloudflare.com/d1/platform/pricing/); max 500 MB per database (https://developers.cloudflare.com/d1/platform/limits/). Over daily limits "you will not be able to run queries against D1"; resets 00:00 UTC. The pages describe blocking, not billing, for Free. Hard stop = best match to the $0 rule.
- Card: not stated on pages read. UNVERIFIED. Pausing: none stated.
- Auth: Cloudflare has no end-user auth product for consumer signup in the researched pages. You would write email+password hashing, sessions, OAuth callback and email verification yourself (or use Auth.js/Lucia-style libraries, UNVERIFIED). Cloudflare Access is for team/internal apps and not researched; likely wrong tool for public users (UNVERIFIED). Email delivery needs a separate sender (cost/limits not researched). This is the most work and the most security risk for a solo owner.
- Expo: only HTTPS calls from the app, so works in Expo Go. Native OAuth is your problem.
- Delete/export: you own the schema; `wrangler d1 export` exists (UNVERIFIED on fetched page). Workers code is portable JS; D1 is SQLite, so exit is easy. Platform is not open source overall (UNVERIFIED). Payments webhooks fit Workers well.

## 4. Appwrite Cloud
- Limits (https://appwrite.io/pricing.md, 2026-11-29): Free = 5 GB bandwidth, 2 GB storage, 75K MAU, 750K executions/month, 2 projects (resources shared). "Free projects are paused after 1 week of inactivity." Web search summary of Feb 2026 changelog (https://appwrite.io/changelog/entry/2026-02-20-1, not fetched directly: UNVERIFIED) says 7 days without console activity pauses; data kept; restart from console.
- Over limit (https://appwrite.io/docs/advanced/billing/free, 2026-11-29): "You cannot purchase additional resources under the Free plan." Bandwidth exceeded: API access denied (export still works). Users: new accounts disabled. Storage: uploads disabled. Pricing page: project freezes, console read-only, "Free organizations are 100% free." Hard stop, no billing.
- Card: not stated. UNVERIFIED. Database size cap: not found.
- Expo: has a React Native SDK; Expo Go compatibility not researched: UNVERIFIED.
- Licence: Appwrite is open source and self-hostable (general knowledge, not on a page I fetched: UNVERIFIED). Exit via export/self-host is plausible but its data model is proprietary-ish; less standard than Postgres.
- Concern: pause rule is similar to Supabase and a launched app's users do not count as "development activity" in the changelog wording, so an unattended live app could be paused (UNVERIFIED reading).

## 5. Clerk (auth only) and others
- Clerk Hobby (https://clerk.com/pricing, 2026-11-29): 50,000 monthly retained users, "No credit card required", 7-day session lifetime fixed. Over 50K: 1-month grace, must upgrade to Pro, billed per MRU. Clerk provides only auth; you still need a database elsewhere, and its Expo SDK is not researched. Adds a second vendor and lock-in on user identities for little gain at this stage. Not recommended for Phase B.
- Not researched: Neon/Turso/PocketBase self-host (need a host that is not free), Auth0. Skip.

## Cross-cutting notes
- Phase A: the app stays accountless; local progress only. Phase B only needs three tables: profile/progress, likes, my-list, plus delete-my-account.
- 50K MAU and 500 MB are far above hobby need. The binding constraints are pausing (Supabase, Appwrite), daily read cap (Firebase), and DIY auth (Cloudflare).
- Account deletion is a store requirement for apps with account creation (Apple 5.1.1(v), UNVERIFIED here; check RESEARCH_POLICY_VERIFIED.md). All options can do it; Supabase makes cascade delete simplest.
- Payments later: Stripe is invite-only in India per RESEARCH_STORE_FEES.md; webhooks fit Supabase Edge Functions or Workers; Firebase would need Blaze.

## Ranked recommendation ($0 hobby launch)
1. Supabase Free. Standard Postgres + RLS, Apache-2.0 and self-hostable (best exit), Mumbai region, works in Expo Go for email auth, cascade user deletion is easy, 50K MAU. Risks: 1-week inactivity pause (mitigate: a free scheduled ping, or just log in weekly; a pause keeps data), no downloadable Free backups (run `pg_dump` yourself), Free over-limit and card-at-signup behaviour not stated on fetched pages (confirm at signup screen before entering anything).
2. Firebase Spark. Explicitly no payment method, no pause, works in Expo Go via JS SDK, widely documented. Risks: 50K reads/day cap, NoSQL lock-in, Cloud Functions for webhooks needs Blaze (card, uncapped billing), over-limit text not on pricing page.
3. Cloudflare Workers + D1. Hardest guarantee of $0 (blocks rather than bills) and no pause, but you build auth yourself: most work, most security risk. Consider only for later webhooks/small APIs beside option 1.
4. Appwrite Cloud. Hard stop and 75K MAU, but pause rule, shared 2-project limit, Expo support unverified.
5. Clerk: skip.

Top risks overall: (a) silent pause of an idle free project makes login fail; (b) "free" tier terms change (all numbers above date from 2026-11-29); (c) email provider limits for verification/reset mails (default SMTP on Supabase is rate-limited: UNVERIFIED); (d) Apple requires Sign in with Apple if Google login is offered, and a $99 account is needed for iOS native (RESEARCH_STORE_FEES.md); (e) card requirement unverified for Supabase/Cloudflare/Appwrite.

## What the OWNER must do to sign up for Supabase (Claude must not)
1. Go to https://supabase.com, choose "Start your project", sign in with GitHub or email.
2. Create an organization on the Free plan. If a payment method is requested, stop and ask; do not add a card (project rule).
3. New project: pick region "South Asia (Mumbai)" (cannot be changed later), set and save a strong DB password in a password manager.
4. Settings > API: copy the project URL and the `anon`/publishable key into `.env` as `EXPO_PUBLIC_SUPABASE_URL` / key. Never put the `service_role` key in the app or repo.
5. Authentication > Providers: enable Email (and require confirmation); add the redirect URL with the app scheme (e.g. `microdrama://`) and the web origin.
6. Optional later: create Google OAuth client (Google Cloud console, free) and Apple Sign-In (needs the $99 Apple account).
7. Calendar a weekly check or ping so the project does not pause; keep a monthly `pg_dump`.
8. Tell Claude the URL and publishable key; Claude then writes schema, RLS and delete-account function.

Fallback if the owner prefers no card risk at all: Firebase Spark (page says no payment method needed): create project at https://console.firebase.google.com, stay on Spark, enable Authentication and Firestore (Standard edition), choose the Firestore location carefully.
