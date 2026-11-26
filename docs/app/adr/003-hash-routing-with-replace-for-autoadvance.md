# ADR-003: Hash routes; push when entering from home, replace for episode-to-episode
Status: Proposed (2026-11-14)
## Context
v0 pushes a history entry for every episode (`app/app.js:64`) and only handles `popstate` by closing the player (`:108`), producing dead Back presses and no deep links. Static hosts cannot rewrite paths, so path routing needs host config.
## Decision
Routes: `#/` home, `#/watch/N` player, `#/unlock/N` paywall for requested episode N. One `router` module owns `location.hash`; screens render from the route. Home -> player and player -> paywall push; Next/auto-advance use `location.replace`; closing a screen uses `history.back()` only if the app pushed it, else `replace` to `#/`.
## Consequences
+ Back, reload and deep link work; no server config; testable route parser (pure).
- Hash URLs are less pretty; shared links to locked episodes show home plus paywall.
- Router must track "did we push" state to avoid leaving the app on Esc (see AC-36..40).
