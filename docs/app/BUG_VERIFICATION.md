# v0 bug verification (lead, 2026-11-14)
Method: built-in browser, 375x812 emulation, `app` server on :8080, scripted via the page console against unmodified v0 code. No console errors seen.

| Bug | Result |
|---|---|
| B-1 history grows per episode | CONFIRMED: opening ep1 added 1 entry, Next to ep2 added another (2 total). |
| B-3 Back does not close paywall | CONFIRMED: at the paywall (reached via Next after ep2), history.back() closed the player but left the paywall open over the home screen. |
| B-7 unlock from home does not open requested episode | CONFIRMED: after unlock the player stayed hidden. |
| B-8 coins unlock everything | CONFIRMED: choosing Coins set the permanent flag; ep3 became "Unlocked". |
| Paywall focus on open | Focus moved to the first plan button (works); trap/return not tested yet. |
| Remaining B-ids | NOT yet run: left for the functional QA agent and the fix phase. |
