# ADR-004: node:test for logic; browser checks for DOM and flows
Status: Proposed (2026-11-14)
## Context
No paid or heavy dependencies allowed. Node v24.15.0 is installed locally (checked 2026-11-14), and `node:test` is built in. Player flows need a real browser.
## Decision
Unit tests with `node --test` over pure modules (route parser, entitlement, progress rules, catalog validator, storage wrapper with a fake `Storage`). Flow tests: a documented manual script per AC, plus optional automated runs through the Claude browser tooling available in the session. Adding Playwright is NOT assumed (it downloads browsers, a heavy dependency); proposing it needs owner approval.
## Consequences
+ Zero install for logic tests; fast.
- DOM, video events and focus handling are verified manually or by the browser tools, not in CI. Regression risk is higher there.
