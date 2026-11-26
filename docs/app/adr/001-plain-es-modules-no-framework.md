# ADR-001: Plain HTML, CSS and ES modules; no framework, no build step
Status: Proposed (2026-11-14)
## Context
Zero-cost rule, solo owner, tiny UI (home, player, paywall). v0 is one 116-line IIFE (`app/app.js:1`). Frameworks and bundlers add dependencies, licences and update work.
## Decision
Keep static files. Split `app.js` into native ES modules loaded with `<script type="module">`. Pure logic in modules with no DOM access. No npm runtime dependencies.
## Consequences
+ Nothing to install to run or deploy; works from any static host.
+ Pure modules testable with `node:test`.
- Manual DOM code stays verbose; discipline needed to keep modules small.
- ES modules need serving over http (not `file://`), so a tiny local server is needed (`python3 -m http.server`, no install). Unverified on every target browser, but ES modules are widely supported.
