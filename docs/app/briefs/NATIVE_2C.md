# Common brief for Wave 2c NATIVE screen WPs (manager, 2026-12-05). Verified against HEAD 5794782.
Repo /Users/newtonuser/testapp, branch free-launch-mode, Expo SDK 58 RN TypeScript in native/. Do NOT commit or push; the manager does.

READ FIRST
- docs/app/FREE_MODE_WORK_PACKAGES.md: "How to read and run" (lines 6-14), the "Wave 2c" intro paragraph, and YOUR row in the native table (and the matching web row it says "as W2-xx" for). That is your spec.
- docs/app/design/FREE_MODE_SPEC.md: cited sections + section 2 shared rules. Boards in docs/app/design/canvas/*.dc.html (G-tab*.dc.html are the native phone frames).
- docs/app/adr/010-free-mode-ui.md decisions 2 and 3.2.

PLATFORM FACTS (verified by the manager in HEAD)
- Shell (W2-06): native/src/screens/Root.tsx (read-only for you) registers screens/sheets. Stub screens get props `{params, dispatch, nav, scrollTop}` (ScreenProps/SheetProps exported from Root). Old screens (SeriesDetail, Player, EpisodesSheet, ReportSheet, Simple, tabs/Settings) are mounted through thin adapters in Root: keep the props those adapters pass working; if you need different props, STOP that part and report Needs-manager with the exact adapter change.
- useApp() (state/AppContext.tsx, read-only): state (DeviceState v2), store, fullCatalog (full v3 catalog — use this), catalog (one-series view for old screens), sid, view, seriesCatalogOf(id), SeriesScope, announce(msg, {actionLabel, onAction}?), layout ("phone"|"tablet"), now.
- Kit (W2-05, read-only): native/src/components/dc (PosterCard, AiChip, Tag, ToggleButton, SubTabs, SegmentTabs, TileGrid, Shelf, ListRow, SwitchRow, RadioGroup, DcSheet, Skeleton, logic.ts). Theme: theme/tokens.ts, theme/glass.ts `type.*` styles (never fontWeight with a custom family). Reminders: state/useReminder.ts useReminderToggle(seriesId, n). Selectors: core/{home,library,search,detail,device,deviceActions}.ts. Copy: data/copy.ts t/tm/copyKey; screens/tabs/logic.ts tn() prefers `_native` keys.
- a11yAudit.test.ts scans every component: every Text needs maxFontSizeMultiplier; no Animated.timing without Reduce Motion; no allowFontScaling={false}; scale transforms only with reduceMotion; Pressables need accessibilityLabel/role.

RULES (decided, do not revisit)
- Only YOUR row's files (you may create those listed). Anything else -> STOP that part, report Needs-manager.
- Strings via copy keys only; missing key -> Needs-manager with proposed key + text from the board; no literals, no bracket text.
- Minimal on-screen text (owner rule). Drama pop tokens only. AI chip on every poster. 44 pt targets. Reduce Motion + screen reader rules from spec section 2. No money or account UI.
- Put decisions in pure helpers in your own files and test them without a renderer.

VERIFY: `cd native && npx tsc --noEmit && npx jest --maxWorkers=2` (the machine has 8 GB and other agents run tests too). Other agents edit other native files concurrently; a failure outside your files is probably theirs mid-edit: note, don't fix. Do NOT run the web suite. You cannot run Expo Go; say so.
If any constraint is impossible, STOP and say so. If something here is false in the code, trust the code and tell me.

REPORT (concise): pass/fail per check with counts; what the screen does; diff stat; then one line each: Skipped or could not run / Deviated / Needs-manager (copy keys with proposed text, adapter changes) / Risks.
