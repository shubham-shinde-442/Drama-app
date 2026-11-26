# ADR-005: Stage 1 paywall is a labelled demo with local entitlements
Status: Proposed (2026-11-14)
## Context
No backend and no payment provider are allowed in Stage 1 (CLAUDE.md). The owner wants to see the flow.
## Decision
Paywall unlocks via a local entitlement record (weekly pass with `until` timestamp from device clock; coin-unlock of one episode). Every plan surface shows "Demo only. No real payment is taken." No personal data is requested. Entitlement logic is a pure module whose interface matches the Stage 2 entitlement model so it can be swapped for server data.
## Consequences
+ Realistic UX test at zero cost.
- Trivially bypassed (edit storage); acceptable because nothing is sold.
- Must not be shipped publicly as a "real" paywall; the label stays until Stage 3.
