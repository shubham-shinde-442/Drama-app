# Production plan (PLAN ONLY - nothing built, nothing signed up for)
Owner answers (2026-11-14): plan only; free tiers only; legal seller and region NOT decided.
Figures come from COSTS.md and are UNVERIFIED until spot-checked on official pages.

## 1. What "production" needs beyond Stage 1
| Area | Needed | Status |
|---|---|---|
| Hosting + video delivery | A host that allows a commercial paywalled site and serves ~15-25 MB episodes | Owner decision; free tiers narrow (see 3) |
| Backend (Stage 2) | Entitlements, progress sync, device session; contract in ARCHITECTURE.md | Contract written, not built |
| Payments (Stage 3) | Provider in test mode first; coins ledger, weekly pass, refunds, receipts | Blocked on legal seller decision |
| Legal | Real Terms, Privacy, refund policy, age rating, AI-content disclosure by country, tax | Placeholders only; needs a qualified human |
| Security | Real CSP headers (meta CSP cannot do frame-ancestors), rate limits, secrets handling, no card data on our side | Reviewed in the review gate |
| Video | Encode 720x1280 H.264+AAC faststart, later HLS; content moderation of AI output | Pipeline is another session |
| Operations | Admin upload, backups, monitoring, error reporting, privacy-respecting analytics | Stage 4 |
| Accessibility | Audio description decision (A-2) | Pending owner |

## 2. Blocking decisions for the owner
1. Legal seller: individual or company, and which country. Decides payment providers, tax and Terms.
2. Is the app commercial from day one? Several free tiers forbid that.
3. Where do videos live (host or object storage) and is a card on file acceptable for the host?
4. Payment route: Razorpay looks feasible for India per COSTS.md (unverified); Stripe India is invite-only; Paddle/Lemon Squeezy India support unverified.
5. Anonymous device accounts only, or email accounts (adds privacy duties)?
6. Target countries and age rating (16+ is currently an unresearched assumption).
7. Who writes the final Terms/Privacy/refund text.

## 3. Hosting options under "free tiers only" (from COSTS.md, unverified)
- GitHub Pages: terms probably bar running an online business -> likely unsuitable for a paywall.
- Vercel Hobby: personal/non-commercial only -> unsuitable for a paywall.
- Cloudflare Pages (+R2, free egress, 10 GB): 25 MiB per-file limit on Pages, so video goes to R2; Cloudflare's video-serving terms are a grey area. Best technical fit, terms to verify.
- Netlify Free: ~15 GB bandwidth cap, commercial terms unverified.
- Firebase Spark: ~360 MB/day transfer, too small for video.
Practical note: free tiers cap out quickly with video (one 20 MB episode x 750 views = 15 GB). Expect to outgrow free tiers as soon as the app gets real traffic; plan the first paid step now.

## 4. Proposed sequence (each step needs owner approval)
1. Finish Stage 1 gates (in progress): review, QA, critics, owner demo.
2. Close the decisions in section 2; verify the hosting terms on official pages (lead + one research agent).
3. Stage 2 spike: minimal API on the chosen free backend, anonymous device session, entitlement check, progress sync; contract tests; security review.
4. Stage 3: payment provider in TEST mode only; coins + weekly pass; webhook signature checks; idempotent ledger; no card data on our servers.
5. Legal review by a qualified human; real Terms/Privacy; age and AI-disclosure checks per target country.
6. Private beta with the owner's own devices, then public launch decision.
7. Stage 4: admin upload, encoding/HLS, backups, monitoring.

## 5. Risks
- "Free forever" is unlikely for a paywalled video app; a small monthly cost is probable by launch.
- Payments and tax rules depend on the seller and country; an agent cannot make that call or set up real payments.
- AI-generated video may face platform and legal disclosure rules that are not yet researched.
