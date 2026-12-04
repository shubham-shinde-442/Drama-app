# Concept 3 — Name-led monogram: "C-play"

**Concept.** A heavy geometric C (the initial of *Cliffy*) whose mouth opens to the right, holding a gold play triangle whose tip pushes out through the gap.

**Rationale.** The C reads as a ring that has been cut open, a cliff edge you can't stay on. The play arrow breaking out of it says "next episode, keep going", which is the binge loop the product sells. It uses two flat shapes, two colours and no gradient, so it holds up at 16–32 px and works in one colour.

## Palette
| Role | Hex |
|---|---|
| Background (icon) | #0d0b12 plum-black |
| C (primary) | #ff3d81 hot pink |
| Play triangle (accent) | #ffc94d gold |
| Wordmark text | #f7f5fa off-white |

## Name candidates (all UNVERIFIED: no trademark, app-store or domain search done)
1. **Cliffy**: short for cliffhanger; friendly, two syllables. Used for this mark.
2. **Hooklet**: the hook at the end of each episode, plus "-let" for short.
3. **Twistly**: plot twists; easy to say.

## Files
- `mark.svg`: 512x512, transparent, two outlined paths (ring arc and triangle).
- `mark-mono.svg`: the same paths with `fill="currentColor"`.
- `icon.svg`: 1024x1024 square on #0d0b12, mark scaled 1.6x (about 58% of the width, visually centred).
- `lockup.svg`: 1200x400, mark plus "Cliffy" in Outfit 800 (live `<text>`).
- `icon-1024.png`, `icon-32.png`: Quick Look renders made for the self-check.

## What to check
- Trademark, app-store and domain searches for all three names before you commit to one. A "C + play button" is a common media motif, so check for look-alike marks too.
- The lockup uses live text. Outfit must be installed or loaded, or it falls back to a system sans. Convert the text to outlines before final use.
- The gold triangle has low contrast on white. On light backgrounds use `mark-mono.svg` (pink or plum-black).
- On iOS and Android, the platform's corner mask clips the icon. The mark sits well inside the safe zone, but preview it on a real device.

## Decision (2026-12-05)
Owner picked this mark (L3) with the name **DramaClips** (not one of the names suggested above). Not yet checked: trademark, app stores, domain.
App icons in `app/icons/` and `native/assets/images/` are rendered from this geometry by `render_icons.py` (Pillow, run with `.venv/bin/python docs/app/brand/render_icons.py .` from the repo root).
