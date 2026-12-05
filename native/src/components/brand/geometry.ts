// DramaClips L3 mark ("C-play"): a pink ring cut open on the right, holding a gold play triangle.
// Source: docs/app/brand/ (BRIEF.md, mark.svg) and the icon renderer docs/app/brand/render_icons.py, viewBox 512.
// Hand-maintained PURE module (no React, no native imports) so it is unit-testable (src/__tests__/fonts.test.ts).
// It replaces the ROOM 12 geometry that native/assets/brand/build_icons.py used to generate; do not re-run that script.

export const MARK_VIEWBOX = [512, 512] as const;
/** Ring circles as drawn by docs/app/brand/mark.svg (the vector source): outer r210 and inner r130, both around (281,256). */
export const RING = { outer: { cx: 281, cy: 256, r: 210 }, inner: { cx: 281, cy: 256, r: 130 } } as const;
/** Direction points of the ring's cut (top, bottom), from mark.svg: the outer arc aims at these, the inner arc passes through them. */
const OUTER_CUT = [[441.87, 121.01], [441.87, 390.99]] as const;
const INNER_CUT = [[380.59, 339.56], [380.59, 172.44]] as const;
export const PLAY = [[231, 172], [417, 256], [231, 340]] as const;

const n2 = (v: number) => +v.toFixed(2);
/** Point on circle (cx,cy,r) in the direction of (x,y). */
function onCircle(c: { cx: number; cy: number; r: number }, x: number, y: number): [number, number] {
  const a = Math.atan2(y - c.cy, x - c.cx);
  return [n2(c.cx + c.r * Math.cos(a)), n2(c.cy + c.r * Math.sin(a))];
}

/** Ring outline: outer arc the long way round the left (counter-clockwise), across the cut, inner arc back (clockwise). */
export function ringPath(ring: typeof RING = RING): string {
  const { outer: o, inner: i } = ring;
  const [p0, p1] = OUTER_CUT.map(([x, y]) => onCircle(o, x, y));
  const [q0, q1] = INNER_CUT.map(([x, y]) => onCircle(i, x, y));
  return `M ${p0[0]} ${p0[1]} A ${o.r} ${o.r} 0 1 0 ${p1[0]} ${p1[1]} L ${q0[0]} ${q0[1]} A ${i.r} ${i.r} 0 1 1 ${q1[0]} ${q1[1]} Z`;
}
export const RING_PATH = ringPath();
export const PLAY_PATH = `M ${PLAY.map(([x, y]) => `${x} ${y}`).join(" L ")} Z`;

/** App brand name from the catalog (`app.name`); the accessible name of every logo. Falls back to the locked name. */
export const BRAND_FALLBACK = "DramaClips";
export function brandName(catalog: unknown): string {
  const app = catalog && typeof catalog === "object" ? (catalog as { app?: unknown }).app : undefined;
  const name = app && typeof app === "object" ? (app as { name?: unknown }).name : undefined;
  return typeof name === "string" && name.trim() ? name.trim() : BRAND_FALLBACK;
}

/** Splits a camel-case brand at its last inner capital: "DramaClips" -> ["Drama", "Clips"]. No split -> [name, ""]. */
export function splitWordmark(name: string): [string, string] {
  for (let k = name.length - 1; k > 0; k--) {
    const ch = name[k];
    if (ch >= "A" && ch <= "Z" && name[k - 1] !== " ") return [name.slice(0, k), name.slice(k)];
  }
  return [name, ""];
}
