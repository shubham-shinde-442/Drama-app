# ADR-009: Production path: iOS + Android, free viewing, accounts deferred, Apple fee approved
Status: Accepted by the owner's answers (2026-11-29). Supersedes the "$0, free tiers only" assumption for the Apple fee only.
## Decisions (owner)
- Platforms: Android AND iOS (native, Expo). The owner approved the Apple Developer Program fee (about $99/yr, UNVERIFIED figure). Google Play's one-time fee (about $25, UNVERIFIED) was NOT approved yet: it needs a separate yes.
- Everything else stays at $0 / free tiers; every other paid item (hosting beyond free tiers, domain, payment provider, legal review) needs its own approval.
- Launch scope: free viewing. Accounts are deferred to Phase B; Phase A has local progress only.
- Content: episodes in progress; seller country/entity undecided.
## Risks recorded (from docs/app/critics/CRITIC_PRODUCTION_READINESS.md, opinion)
- The critic recommended web-first (PWA is $0, fits organic clip links, no store review, one codebase). Native-first adds App Review (AI content, mock auth), install friction from clip links, and two codebases that already drift. Mitigation: keep the web PWA as the shareable landing/player for clip links.
- Apple/Google fees, IAP rules and hosting figures came through a summarising tool and are unverified.
## Consequences
- The mock sign-in in native must be removed or hidden before any store review (UX finding 5), since accounts are deferred.
- Nobody but the owner can enrol in the Apple/Google programmes (identity, payment); agents do not sign up for anything.
