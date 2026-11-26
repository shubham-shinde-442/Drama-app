# ADR-007: Hosting and payment providers are owner decisions; not chosen here
Status: Proposed (2026-11-14)
## Context
Zero-cash rule and "never add a paid service, hosting plan or payment provider without asking" (CLAUDE.md). Free-tier research is in `docs/app/COSTS.md` (another agent).
## Decision
Stage 1 is host-agnostic static files. The Stage 2 API is specified as a contract only (ARCHITECTURE section 6). No provider, region or vendor SDK is selected or referenced in code.
## Consequences
+ No lock-in, nothing to approve until the owner decides.
- Some design points (signed video URLs, webhooks, cron expiry) depend on the eventual provider and stay as options.
