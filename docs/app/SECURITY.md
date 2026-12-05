# Security notes (Stage 1 web prototype + native scaffold)
Source: reviews/security.md (0 high, 8 medium of which 7 are Stage 2 design gaps, 12 low). Stage 1 medium X-3 fixed.
- No third-party requests, cookies, dependencies (web) or PII; state is localStorage `r12:v2` (migrated once from `r12:v1`); CSP default-src 'none' with same-origin allowances (incl. font-src 'self' for the bundled fonts) (meta CSP cannot do frame-ancestors; needs a real header once hosted).
- Entitlements are client-side demo state and can be forged by design; locked video files are public static URLs. Real gating needs server checks and signed URLs (Stage 2, X-14/X-21).
- Test hook `window.__r12` exists only on exact hostname localhost/127.0.0.1 with ?test=1 (verified in browser).
- Dev server docs/app/tools/serve.mjs binds 127.0.0.1; NUL-byte crash fixed 2026-11-14 and re-tested; Host-header/symlink hardening deferred (dev only).
- Secrets: none in the repo. Open owner item from CLAUDE.md: revoke the Hugging Face token.
- Stage 2 findings X-17..X-26 (device identity, returnUrl redirect, webhook replay, atomic unlocks, signed URLs, cookies/CSRF/CORS, rate limits) must be folded into the API contract before any build.
