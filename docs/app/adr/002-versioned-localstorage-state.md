# ADR-002: Single versioned localStorage state object with a safe wrapper
Status: Proposed (2026-11-14)
## Context
v0 uses three unversioned keys, trusts parsed values and writes on every `timeupdate` (`app/app.js:4-8, :94`). Storage can be blocked or corrupt.
## Decision
One key `r12:v1` holding `{v:1, progress, last, entitlements, settings}`. A `storage` module validates on read (discard bad parts, never throw), keeps an in-memory fallback, and throttles writes. Migration function per version. Old keys `r12_*` are read once, migrated, then removed.
## Consequences
+ Predictable schema, testable, safe under blocked storage (AC-56, 57).
- One JSON blob rewritten per save (small; throttled to <= 1 per 5 s).
- Stage 2 sync must map this shape to server fields.
