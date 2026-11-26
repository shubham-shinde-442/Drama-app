# DESIGN (index; owner: lead)
Design set, all in `docs/app/design/`:
- `UX.md` flows, screens, state machines, focus rules (UX designer)
- `VISUAL.md` + `tokens.css` colour/type/spacing/captions, contrast ratios computed by script (visual designer)
- `COPY.md` + `copy.json` all UI strings (UX writer)
- `A11Y_REVIEW.md` accessibility review of the above (reviewer, WCAG 2.2 AA)

Precedence when files disagree: DECISIONS.md > SPEC.md > UX.md > VISUAL.md > COPY.md.
Known conflicts resolved: video fit follows D-2 (cover when aspect <= 0.75, else contain), not VISUAL.md's 9:16-9:21 band nor UX.md's 0.50-0.60 band. Captions: app-drawn overlay from WebVTT, default ON (D-1, unconfirmed by the owner).
Unverified: SVG icon paths are sketches; nothing tested in Safari/Firefox or on real devices.
