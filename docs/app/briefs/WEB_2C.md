# Common brief for Wave 2c WEB screen WPs (manager, 2026-12-05). Verified against HEAD 5794782.
Repo /Users/newtonuser/testapp, branch free-launch-mode. Do NOT commit or push; the manager does.

READ FIRST
- docs/app/FREE_MODE_WORK_PACKAGES.md: "How to read and run" (lines 6-14), the "Wave 2c" intro paragraph, and YOUR row in the web table. That row is your spec (spec sections, files, tests, traps).
- docs/app/design/FREE_MODE_SPEC.md: the sections your row cites, plus section 2 shared rules.
- Your boards in docs/app/design/canvas/*.dc.html (HTML mock: read markup for layout, sizes, wording). NOTES.md there maps boards.
- docs/app/adr/010-free-mode-ui.md decision 2 (selectors) and 3.1 (routes).

PLATFORM FACTS (verified by the manager in HEAD)
- Each screen module is a stub in app/ui/<file>.js created by W2-03: `export function render() {}`. Implement `render(root, ctx, route)` and optional `leave()`. See app/ui/shell.js (createScreens/createSheets) and app/app.js for exactly how you are called.
- ctx = {t, tm, store, catalog (full v3 catalog), now, go, back, toast(msg, {action?, replace?}), openSheet(name, params), layout()}. Toasts queue by default. store: get(), update(fn), subscribe(f), plus action methods (see app/core/store.js).
- Sheets are called as render(#sheets, ctx, {...params, name, inertEls}) and may return a handle with close(). Player overlay: render(#playerOverlay, ctx, {name, seriesId, n}); return true to take over.
- Building blocks (read-only, do not edit): app/ui/kit.js (h, icon, posterCard, aiChip, tagEl, toggleButton, subTabs, segmentTabs, tileGrid, shelf, listRow, switchRow, radioGroup, skeleton, formatTime, useCopy), app/ui/kit.css, app/dialog.js (createDialog, createSheet incl. side variant), app/ui/reminders.js (reminderToggle, announceDue), app/core/{home,library,search,detail,device,deviceActions,router,report}.js, app/tests/dom-stub.mjs (fake DOM; querySelector has no descendant combinators).
- Selectors take v2 device state (store.get()); per-series reads via seriesView(state, id). LEGACY_SERIES_ID only where a single series is implied.

RULES (decided, do not revisit)
- Only YOUR row's files. No new files (app/sw.js SHELL + manifest.test require every ui/ file be listed; you cannot edit sw.js). Need another file or a new file? STOP that part, report Needs-manager.
- Strings only via ctx.t/ctx.tm with keys in app/data/copy.json; check wording against shared/contract/copy.board.cases.json where listed. A missing key -> list it as Needs-manager with proposed key + text from the board; do not write a literal. No bracket text ([A-Z…]) ever rendered.
- Minimal on-screen text (owner rule): labels, titles, at most one short line. Drama pop look via tokens.css variables only (no new hex values in CSS).
- No innerHTML, no style= attributes (CSP style-src 'self'); el.style.x is fine.
- AI chip on every poster-led surface. 44 px targets. Reduce Motion: no auto-advance/slide, cross-fade only (matchMedia('(prefers-reduced-motion: reduce)')). Focus visible. No money or account UI (free mode).
- Tests with dom-stub in your test file; assert roles, accessible names, states and that rendered text comes from copy.

VERIFY: `cd app && node --test tests/<your tests>` then `cd app && node --test tests/*.mjs`. Other agents are editing other ui/ files at the same time; a failure outside your files is probably theirs mid-edit: note it, don't fix it. Do NOT run the native suite.
If any constraint is impossible, STOP and say so. If something here is false in the code, trust the code and tell me.

REPORT (concise): pass/fail per check with counts; what the screen does; diff stat; then one line each: Skipped or could not run / Deviated from the brief / Needs-manager (copy keys with proposed text, other files) / Risks.
