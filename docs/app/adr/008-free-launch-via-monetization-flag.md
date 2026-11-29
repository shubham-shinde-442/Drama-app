# ADR-008: Launch free via a `monetization` flag; charging comes later
Status: Accepted by the owner's instruction (2026-11-29: "at starting this app should be free, later we will charge"). Implementation details are the lead's and have not been reviewed by the owner.
## Context
SPEC, ROADMAP and ADR-005 describe a few free episodes and then a demo paywall (weekly pass or coins). The owner wants the app free at launch and paid later, without a rewrite. No payment provider, backend or hosting is chosen (ADR-007). Locked episode MP4s are public static URLs, so a paywall cannot be enforced yet.
## Decision
One config value, `series.monetization: "off" | "demo" | "live"`, in the catalog (both clients). Shipped value: `"off"`. Absent means `"demo"`. `"live"` validates but behaves as `"demo"` until a payment provider exists. Every access decision goes through `accessFor`; with "off" the only tags are "open" and "soon". Only the literal "off" turns money off (fail-safe: unknown values keep the paywall). Persisted entitlements are never cleared or changed by mode, so flipping back restores them. Copy has `_free` variants chosen by `tm()`; wording is "free for now", with no promise that it stays free.
## Consequences
+ Charging later is a flag flip plus a payment provider and backend; the entitlement code and its tests stay.
+ Both clients read shared fixtures (`shared/contract/`) so they cannot drift silently.
- Free viewers cost video bandwidth: hosting is still undecided and the zero-cost rule needs the owner's approval (see RESEARCH_STORE_FEES.md, figures unverified).
- Do not market a paid tier before a backend can enforce it (public mp4 URLs).
- Open owner questions: grandfathering free users, store IAP rules for coins/weekly pass, seller country/entity.
