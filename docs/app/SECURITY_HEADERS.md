# Security headers for the static web host (Phase A)

Status: NEEDS VERIFICATION on the chosen host. No host is chosen or approved yet. Machine-readable copy: `scripts/security/headers.example` (Netlify/Cloudflare `_headers` syntax; translate for other hosts). Header names and semantics below are standard web platform behaviour; the way each host accepts them is unverified.

## Why headers and not only the meta tag
`app/index.html` carries a CSP in a `<meta>` tag. Meta CSP cannot set `frame-ancestors` (ignored in meta), so clickjacking protection and the other headers must come from the server (SECURITY_STAGE2_DESIGN, Phase A item 1).

## Set
| Header | Value | Note |
|---|---|---|
| Content-Security-Policy | same as the meta tag in `app/index.html`, plus `frame-ancestors 'none'` | Keep both in sync; a test should compare them when a host is chosen. The app has no inline script/style, so no `unsafe-inline`. |
| X-Content-Type-Options | `nosniff` | Needs correct Content-Type on `.js`, `.css`, `.vtt` (`text/vtt`), `.webmanifest`. |
| Referrer-Policy | `no-referrer` | |
| Permissions-Policy | `camera=(), microphone=(), geolocation=(), payment=(), usb=()` | The app uses none of these. Revisit if payments are added (Phase C). |
| Cross-Origin-Opener-Policy / Resource-Policy | `same-origin` | Optional hardening; verify video/poster still load. |
| Strict-Transport-Security | start `max-age=300`, raise to 1 year after HTTPS is confirmed on the final domain | Only over HTTPS. Do not use `preload` without a deliberate decision. Many hosts add HSTS themselves; check. |

## Cache rules
- `/sw.js`: `Cache-Control: no-cache` (browsers revalidate the worker script regardless, but intermediaries must not pin it). Bump `CACHE` in `app/sw.js` on every shell change.
- `/index.html`, `/manifest.webmanifest`, `/data/*`: `no-cache` (revalidate, ETag).
- `/media/*`: `public, max-age=31536000, immutable`, and the host must support HTTP Range (206) for video seeking. Replace a file by renaming it, not overwriting. Note the SW does not cache media (ADR-006).
- Bandwidth: choose a host with free egress or a hard cap and a budget alert (Phase A item 3). No hotlink protection is promised.

## Verify after choosing a host (checklist)
1. `curl -sI https://<host>/` shows every header above.
2. `curl -sI -H 'Range: bytes=0-99' https://<host>/media/ep1.mp4` returns `206` and `Accept-Ranges: bytes`.
3. `curl -sI https://<host>/sw.js` shows `no-cache`.
4. Open the app with DevTools console: no CSP violations; install and offline shell still work.
5. `curl -sI https://<host>/.env` and `/app.js.map` return 404, not the SPA fallback with 200.
6. Run `scripts/security/run-all.sh --release` before every deploy; deploy only the output the bundle check accepted (without `tests/`).
7. Optional: a header scanner (e.g. securityheaders.com, free) once deployed. Unverified for current features.

## Not covered
Cookie flags and CORS are not relevant until a backend exists (Phase B). SECURITY_STAGE2_DESIGN section 4 item 5 lists those tests.
