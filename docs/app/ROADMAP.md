# Roadmap (lead, 2026-11-15) - proposal, nothing here is approved or started unless marked DONE
Principles: zero cash cost until the owner says otherwise; ask before any paid service, account, store program or payment provider; be honest about what is verified; content before polish.

## Where we are (DONE)
- Web prototype (Stage 1) built, reviewed, QA'd, critiqued, fixed. 123 tests.
- Native iOS app (Expo, TypeScript): brand/logo/icon, glass UI, Home, tabs, Library, Profile, Settings, demo auth (local mock), glass player with captions, auto-hide, right rail, Up-next card, episodes sheet, demo paywall. 226 tests, type-check clean, most screens seen on the iPhone simulator. No review/QA/critic pass yet on the NEW native code.
- Docs: spec, architecture, costs, production plan, native plan, market UI research, video quality plan, status.

## Now (next 1-2 weeks, all free)
| # | Work | Owner | Gate |
|---|---|---|---|
| N1 | Re-verify the 5 UI fixes on the simulator; run the not-yet-seen screens (Episodes sheet, Like/My List/Share, Welcome, Forgot password, Sign out, unlock from paywall) | app lead | E2E_IOS.md updated |
| N2 | Review + QA + critic pass on the native code (standards, security, a11y with VoiceOver on a real/sim run, legal copy incl. Privacy text for the local name/email entry) | app lead + review agents | no open high findings |
| N3 | VIDEO: Track A (best-of-N takes, character reference, sound/voice/edit, replace placeholder shots in ep 2-3) and Track B (audio-first or illustrated style test) from VIDEO_QUALITY_PLAN.md; rubric with 5 outsiders | pipeline session + owner | day-8 decision: A or B |
| N4 | Real content: a finished 8-12 episode arc (critics' top finding) | owner + pipeline | arc exists |
| N5 | Owner decisions: company country/entity, web-first vs native-first landing page, audio description / transcript plan, free-episode count (2 vs 5), age rating basis, "ROOM 12" name check | owner | recorded in DECISIONS.md |
| N6 | First git commit + backup of generated assets; revoke the Hugging Face token | owner approves, lead executes | commit exists |

## Next (after N1-N4, still no spend)
| # | Work |
|---|---|
| X1 | UI from the market study: series detail screen, search + genre chips, Home shelves ("New", "Because you watched"), My List/History tab polish, trailer-style hero. Prepare for multiple series (catalog schema v2). |
| X2 | Money-screen design rules in code: cost shown before unlock, no silent spend on autoplay, no charge to rewatch, honest expiry copy; keep demo paywall until payments approved. |
| X3 | Research from OFFICIAL pages: Apple/Google developer fees, in-app purchase rules for digital goods, commission, AI-content disclosure rules, hosting terms for a paywalled video app, payment providers for the company's country. Output: COSTS.md update + options. No signup. |
| X4 | Performance + accessibility hardening: blur surface budget on older devices, Dynamic Type at AX sizes, Reduce Transparency/Motion, VoiceOver pass, keyboard handling. |
| X5 | Android: set up emulator (Android Studio is a large free download; approval needed), check glass fallbacks (no real blur on Android). |

## Later (each needs explicit owner approval; costs money or accounts)
| # | Work | Blocked on |
|---|---|---|
| L1 | Stage 2 backend: device/account sessions, entitlements, progress sync, signed video URLs (fold in security findings X-17..X-26 into the API contract first) | hosting choice, seller country |
| L2 | Hosting + video delivery (HLS, CDN); free tiers likely too small for video | budget, terms check |
| L3 | Payments: provider in TEST mode first; coins + weekly pass (consider one offer); store in-app purchase if releasing in stores | seller entity, store fees, legal |
| L4 | App Store / Google Play release: developer accounts (paid), review guidelines, privacy labels, age rating, AI disclosure | budget |
| L5 | Retention: push notifications (needs APNs/Apple account + backend), privacy-friendly analytics, deep links from social clips, landing page | L1, accounts |
| L6 | Operations: admin upload, encoding pipeline, backups, monitoring, support/refund process | L1-L3 |

## Decision gates
1. Day ~8 of video plan: free Track A vs B, or pause video.
2. After N2/N4: is the product good enough to show strangers? (rubric >= 3.5 and a real arc)
3. Before any L-item: owner states budget, seller country, and whether web-first or native-first.

## Top risks (from the critics, mostly unverified)
- No business model fits zero cost once video bandwidth and store fees appear.
- Store rules for digital goods may block the coins/pass design outside the stores' own purchase system.
- Content quality gap vs live-action competitors is the biggest threat; UI polish does not close it.
- Nothing is committed to git yet; generated assets are not backed up.
