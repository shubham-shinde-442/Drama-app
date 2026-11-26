# Hosting / backend / payments: free-tier research

Checked: 2026-11-14. Researcher: Claude (agent). Nothing was signed up for. No provider is chosen here; the owner decides.

**Pricing and limits change often. Re-check each source before committing.** Fetches were summarised by a small model, not read raw, so exact wording and figures should be spot-checked on the source page before relying on them. "Unverified" means I could not read an official page that states it.

Workload assumed: 3-10 vertical videos, 60-90 s, 10-40 MB each (so roughly 30-400 MB total). Stage 1 static site; Stage 2 tiny API; Stage 3 payments in test mode (needs approval).

Quick sizing: one full view of a 25 MB video = 25 MB. 100 GB/month = about 4,000 full views of a 25 MB video. 10 GB/month = about 400.

## 1. Static hosting and video delivery

### GitHub Pages
- Site size max 1 GB; soft bandwidth 100 GB/month; soft 10 builds/hour (not for custom Actions workflow). Source: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits (checked 2026-11-14).
- Commercial: "not intended for or allowed to be used as a free web-hosting service to run your online business"; e-commerce sites and sites mainly for commercial transactions or SaaS are named. Same page. **A paywalled streaming app is likely in this category (my reading, not a GitHub ruling).**
- Streaming/video: the limits page does not mention it. Per-file limit not stated on that page (separate large-files article, not read: unverified). Also the page says do not use it to send passwords or card numbers.
- Charge trigger: none (no paid overage); over-limit means GitHub may contact you or throttle (wording is "soft"; exact enforcement unverified).

### Cloudflare Pages
- Free: 20,000 files/site, 25 MiB max per file, 500 builds/month, 1 build at a time. Source: https://developers.cloudflare.com/pages/platform/limits/ (2026-11-14).
- **25 MiB per file: videos above that need R2 (the page itself suggests R2) or must be re-encoded smaller.**
- Bandwidth for static assets: the limits page lists no cap on Free (it did not state "unlimited" either; treat as unverified).
- Terms: Cloudflare's service-specific terms (CDN section) say non-Enterprise customers must use certain paid services (e.g. Stream, Images, Developer Platform) to serve video/large files via the CDN, and Cloudflare may limit access if you serve a disproportionate share of such files without them. The clause as read does not name Pages or R2. Source: https://www.cloudflare.com/service-specific-terms-application-services/ (2026-11-14). **Risk: serving video from the plain CDN path is grey; R2 is Cloudflare's storage product for this, but R2-specific video terms were not confirmed.**
- Commercial-use restriction for Pages: not found on pages read (unverified).

### Cloudflare R2 (object storage for the video files)
- Free per month: 10 GB-month storage (Standard only), 1M Class A ops, 10M Class B ops, **egress free**. Source: https://developers.cloudflare.com/r2/pricing/ (2026-11-14).
- Egress is free via Workers API, S3 API, or r2.dev domains; other metered services attached to a bucket may charge separately. Failed-auth requests not charged.
- Charge trigger: exceeding the free amounts bills at paid rates (rates not captured; see the same page). Whether an account needs a card on file to enable R2: unverified.
- Note: r2.dev public URLs are described by Cloudflare as for development (rate limited); a custom domain is normally used for production. Not confirmed from a page I read: unverified.
- 10 GB easily fits 3-10 videos (30-400 MB).

### Netlify
- Free plan is credit-based: 300 credits/month, hard limit, no auto-recharge. Costs: 20 credits per GB bandwidth, 2 credits per 10,000 web requests, 15 credits per production deploy. Source: https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/ (2026-11-14) and https://www.netlify.com/pricing/.
- So 300 credits = at most about 15 GB bandwidth if you did nothing else (computed by me: 300/20); deploys and requests eat into it.
- When credits run out: the docs I read do not state it explicitly; they link to "Resume paused projects", so a pause is likely (unverified).
- Commercial use on Free, max file size, video-specific terms: not found (unverified).

### Vercel (Hobby)
- Included/month: Fast Data Transfer first 100 GB, 1M CDN requests, 1M function invocations, 4 CPU-hrs. Source: https://vercel.com/docs/plans/hobby (page dated 2026-11-12; checked 2026-11-14).
- Over the limit on Hobby: typically wait 30 days before use again (same page). Deployments/day: 100.
- CLI deploy source upload max 100 MB on Hobby (https://vercel.com/docs/limits, dated 2026-09-16): large videos should not sit in the deployed repo.
- **Commercial: Hobby is personal/non-commercial only** per Vercel Terms of Service and fair use guidelines (stated in search results quoting https://vercel.com/legal/terms; I did not read the ToS page directly: partly unverified). Taking payments is described as commercial in a Vercel help article (via search summary, unverified). Pro is $20/user/month (same Hobby plan page). **A paywall app is a commercial use, so Hobby is a poor fit once payments are live.**
- Video-specific terms: not found.

### Firebase Hosting (Spark plan)
- Spark: 10 GB storage; transfer listed as 360 MB/day (pricing page) and 10 GB/month (hosting quota page). Sources: https://firebase.google.com/pricing and https://firebase.google.com/docs/hosting/usage-quotas-pricing (2026-11-14). The two pages show the figures differently (daily vs monthly); both are roughly 10 GB/month. Treat the lower daily figure as the safe planning number.
- Max file 2 GB. Quota is per project.
- Over the limit on Spark: after a short grace period, the sites are disabled until the next monthly cycle; no charge. Upgrading to Blaze (pay-as-you-go, needs a payment method: implied, not stated explicitly) re-enables immediately. Blaze: $0.026/GB storage over 10 GB, $0.15/GB transfer over 10 GB.
- **At 360 MB/day, only about 14 views/day of a 25 MB video: the tightest free tier here.**
- Commercial restriction: not found on pages read (unverified).

### Other options (not researched in depth)
- Cloudflare Stream, Bunny, Mux, YouTube/Vimeo embeds: not researched. Likely paid; embeds change the product (ads, branding). Not recommended without the owner asking.
- Free tiers of GitLab Pages / Render / Fly / Backblaze B2: not checked (unverified). Mentioned only so the owner knows the list is not exhaustive.

## 2. Free backend / database for a tiny API (Stage 2)

### Cloudflare Workers + D1 + KV
- Workers Free: 100,000 requests/day (reset 00:00 UTC), 10 ms CPU per request, 50 subrequests, 64 MiB worker size. Over the limit: Error 1027 or the Worker is bypassed (fail open/closed). Source: https://developers.cloudflare.com/workers/platform/limits/ (2026-11-14).
- D1 Free: 5M rows read/day, 100,000 rows written/day, 5 GB total storage, 10 databases. Over the limit: queries fail until reset. Source: https://developers.cloudflare.com/d1/platform/pricing/ (2026-11-14).
- KV Free: 100,000 reads/day, 1,000 writes/day, 1,000 deletes/day, 1,000 lists/day, 1 GB. Source: https://developers.cloudflare.com/kv/platform/pricing/ (2026-11-14). Writes are tight for per-user progress updates; D1 is a better fit.
- No automatic charge on Free: hits a hard stop instead (per the pages). 10 ms CPU is enough for simple entitlement lookups but not for heavy crypto or large JSON work (my judgment).
- Auth is not provided; you build it (or use a third party).

### Supabase (Free)
- 2 active projects; 500 MB database; 5 GB egress (+5 GB cached); 1 GB file storage; 50,000 MAUs; 50 MB max upload; **projects paused after 1 week of inactivity**. Source: https://supabase.com/pricing (2026-11-14).
- Includes auth + Postgres. Card requirement for Free: not stated (unverified).
- Inactivity pause is a real risk for a launch-and-wait app; a cron ping workaround is a known pattern but its permissibility is unverified.

### Firebase (Spark)
- Auth 50K MAUs (Phone auth NOT on Spark); Firestore 1 GiB stored, 10 GiB/month egress, 20K writes/day, 50K reads/day. **Cloud Functions and Cloud Storage are not available on Spark; need Blaze (payment method).** Source: https://firebase.google.com/pricing (2026-11-14).
- Without Functions you cannot run server-side entitlement checks on Spark; Firestore security rules alone are weak for a paywall (my judgment). Stage 3 payment webhooks need server code, which means Blaze or another host.

### Others
- Netlify Database (3 instances on Free, per the Netlify plan page) and Vercel functions (1M invocations on Hobby, non-commercial): seen on plan pages, details not verified.
- Neon, Turso, PocketBase self-hosted, etc.: not researched (unverified).

## 3. Payment providers (list only; nothing to be built now)

The owner appears to be in India. **India support must be confirmed by the owner for each; I verified only what is written below.**

| Provider | Fee (official page) | India / onboarding | Test mode |
|---|---|---|---|
| Stripe | India domestic cards 2%; international cards 3% (3.5% Amex), +2% if currency conversion; no setup/monthly fee. https://stripe.com/en-in/pricing | **Invite only in India**; businesses only, not individuals (per search summary of Stripe docs: https://docs.stripe.com/india-accept-international-payments). Export documentation (IEC for goods; optional for services). | Sandbox/test cards exist (https://docs.stripe.com/testing); whether an invite is needed for test mode: unverified |
| Razorpay | 2% flat platform fee on domestic instruments + 18% GST on the fee; Rs 0 setup. https://razorpay.com/pricing/ . International-card fees: unverified | Indian company; live keys need verified website details (per docs summary) | Yes: test keys (`rzp_test_`) without adding a website. https://razorpay.com/docs/us/payments/dashboard/account-settings/api-keys |
| Paddle (merchant of record) | 5% + 50 cents per checkout transaction. https://www.paddle.com/pricing | Seller countries and India: not stated on pricing page (unverified) | Developer sandbox listed; details unverified |
| Lemon Squeezy (merchant of record) | 5% + 50 cents; extra fees possible outside US. https://www.lemonsqueezy.com/pricing | "200+ countries" for payouts, India not named (unverified); payouts via bank wire or PayPal twice a month | Pricing page does not mention test mode (unverified) |

Notes: Merchant-of-record services (Paddle, Lemon Squeezy) handle sales tax/VAT collection; Stripe/Razorpay do not (the owner would handle GST etc.). That is a legal/tax topic: not advice. Coin/consumable purchases and app-store rules are not covered here. Stage 3 requires the owner's approval (CLAUDE.md).

## 4. Domain name
- Not free. A custom domain typically costs a yearly fee from a registrar (price varies by TLD; I did not check any registrar: unverified). Free subdomains exist on every host above (e.g. `*.pages.dev`, `*.github.io`, `*.netlify.app`, `*.vercel.app`, `*.web.app`): those names are standard, but I did not verify each on a docs page.
- Vercel's Pro page mentions a free first-year domain on paid Pro only (https://vercel.com/docs/plans/hobby, 2026-11-14): not free.
- A custom domain is optional for Stage 1; it matters for sharing links on TikTok/Reels and for payment provider onboarding (providers typically ask for a website URL: stated for Razorpay live keys).

## Comparison table

| Option | Free storage | Free bandwidth | Per-file cap | Commercial / paywall OK? | Over-limit behaviour | Card needed? |
|---|---|---|---|---|---|---|
| GitHub Pages | 1 GB site | 100 GB/mo soft | not stated (unverified) | **No** (online business / e-commerce discouraged) | soft limits, contact/throttle | No (unverified) |
| Cloudflare Pages | 20,000 files | not stated (unverified) | 25 MiB | not found (unverified) | n/a | unverified |
| Cloudflare R2 | 10 GB-mo | egress free | not read | Terms for video on CDN: grey (see section 1) | billed at paid rates | unverified |
| Netlify Free | n/a | about 15 GB-equivalent (300 credits shared) | not read | not found (unverified) | hard limit; pause likely (unverified) | unverified |
| Vercel Hobby | n/a | 100 GB/mo | 100 MB CLI upload | **No** (non-commercial) | wait 30 days | unverified |
| Firebase Hosting Spark | 10 GB | 10 GB/mo (360 MB/day on pricing page) | 2 GB | not found (unverified) | sites disabled, no charge | No for Spark |
| Workers+D1 | D1 5 GB | 100K req/day | n/a | not found | queries fail until reset | unverified |
| Supabase Free | 500 MB DB, 1 GB files | 5 GB egress | 50 MB | not found | unverified; pause after 1 wk idle | unverified |
| Firebase Spark (DB/Auth) | 1 GiB Firestore | 10 GiB/mo | n/a | not found | n/a | No (no Functions/Storage) |

## Decisions the owner must make
1. Is the live app "commercial" from day one (paywall)? That rules out GitHub Pages and Vercel Hobby under their stated terms; the owner should read each ToS themselves.
2. Where do the video files live: same host as the site (limits above) or object storage (R2)? Max video size: Cloudflare Pages caps files at 25 MiB.
3. Accept a card on file for any provider? Which ones ask is partly unverified; Firebase Blaze and Cloudflare paid tiers would charge on overage.
4. What happens at the cap: site goes dark (Firebase, Vercel, Netlify) vs possible bill (R2, Blaze)? Which does the owner prefer?
5. Is a custom domain worth the yearly fee, and when?
6. Stage 2 backend: build auth/entitlements on Cloudflare Workers+D1 (no auth built in), Supabase (auth + DB, pauses when idle), or defer?
7. Stage 3 payments (needs separate approval): which provider and which legal entity (individual vs registered business; Stripe India requires a business and an invite)? Merchant of record (handles tax) vs gateway?
8. Whether the Cloudflare CDN video clause (section 1) is acceptable risk, or whether to ask Cloudflare support before launching.
