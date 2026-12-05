// ROOM 12 glass design system: tokens + PURE helpers (no React, no native imports) so they are unit-testable.
// Rules and rationale: docs/app/native/design/GLASS.md. Tests: src/__tests__/glass.test.ts.
// Accessibility contract: every glass surface that carries text stacks [scrim, tint] above the blur. Contrast is
// computed with the blur counted as ZERO help over the worst-case backgrounds (pure white and pure black frames).
import { font } from "./tokens";

// ---------- colour maths ----------
export type RGBA = { r: number; g: number; b: number; a: number };

export function parseColor(input: string): RGBA {
  const s = input.trim().toLowerCase();
  let m = /^#([0-9a-f]{3})$/.exec(s);
  if (m) { const h = m[1]; return { r: parseInt(h[0] + h[0], 16), g: parseInt(h[1] + h[1], 16), b: parseInt(h[2] + h[2], 16), a: 1 }; }
  m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/.exec(s);
  if (m) {
    const h = m[1];
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: m[2] ? parseInt(m[2], 16) / 255 : 1 };
  }
  m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(s);
  if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
  throw new Error(`glass: cannot parse colour "${input}"`);
}

const h2 = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
export function toHex(c: RGBA): string { return `#${h2(c.r)}${h2(c.g)}${h2(c.b)}`; }

/** Composite fg over an OPAQUE bg; returns opaque hex. */
export function compositeOver(fg: string, bg: string): string {
  const f = parseColor(fg), b = parseColor(bg);
  return toHex({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
}
/** Composite layers bottom -> top over an opaque base. */
export function compositeStack(layers: readonly string[], base: string): string {
  return layers.reduce((acc, l) => compositeOver(l, acc), toHex(parseColor(base)));
}

export function relativeLuminance(color: string): number {
  const { r, g, b } = parseColor(color);
  const lin = (v: number) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a), lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export const MIN_TEXT_CONTRAST = 4.5;
export const MIN_UI_CONTRAST = 3;
/** Worst-case video frames: a white frame hurts light text, a black frame hurts dark text. */
export const WORST_BACKGROUNDS = ["#ffffff", "#000000"] as const;

// ---------- tokens ----------
export const blur = { thin: 24, regular: 50, thick: 75, ultra: 95 } as const;
export function clampBlur(v: number): number {
  if (!Number.isFinite(v)) return blur.regular;
  return Math.max(1, Math.min(100, Math.round(v)));
}

export const radius = { sm: 10, md: 16, lg: 22, xl: 28, sheet: 32, pill: 999 } as const;
export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40 } as const;
export const MIN_TOUCH = 44;
export function ensureMinTouch(n: number): number { return Number.isFinite(n) ? Math.max(MIN_TOUCH, n) : MIN_TOUCH; }

/**
 * Type scale on the bundled fonts (theme/tokens.ts `font`): Outfit for headings, DM Sans for body. Each weight is a
 * family name, never a fontWeight (Android does not synthesize weights for custom families, ADR-010 decision 5).
 * Sizes are base sizes; Dynamic Type / font scale still scales them (allowFontScaling stays on).
 * iOS-style keys keep existing screens working; the Drama pop keys (display..tag) are spec 2.24.
 */
export const type = {
  caption: { fontSize: 13, lineHeight: 18, fontFamily: font.body },
  footnote: { fontSize: 14, lineHeight: 19, fontFamily: font.body },
  subhead: { fontSize: 15, lineHeight: 20, fontFamily: font.body },
  body: { fontSize: 17, lineHeight: 23, fontFamily: font.body },
  headline: { fontSize: 17, lineHeight: 23, fontFamily: font.bodySemi },
  title3: { fontSize: 20, lineHeight: 26, fontFamily: font.displaySemi },
  title2: { fontSize: 22, lineHeight: 28, fontFamily: font.displayBold },
  title1: { fontSize: 28, lineHeight: 34, fontFamily: font.display },
  largeTitle: { fontSize: 34, lineHeight: 41, fontFamily: font.display },
  // spec 2.24: Display 34/36 800, Title 28 800, Section 19 800, Tab 16 600/800, Body 15-16 500, Meta 13 400, Tag 12 700
  display: { fontSize: 34, lineHeight: 36, fontFamily: font.display },
  title: { fontSize: 28, lineHeight: 34, fontFamily: font.display },
  section: { fontSize: 19, lineHeight: 24, fontFamily: font.display },
  tab: { fontSize: 16, lineHeight: 20, fontFamily: font.displaySemi },
  tabActive: { fontSize: 16, lineHeight: 20, fontFamily: font.display },
  text: { fontSize: 15, lineHeight: 21, fontFamily: font.bodyMedium },
  textLg: { fontSize: 16, lineHeight: 22, fontFamily: font.bodyMedium },
  meta: { fontSize: 13, lineHeight: 18, fontFamily: font.body },
  tag: { fontSize: 12, lineHeight: 16, fontFamily: font.bodyBold },
} as const;
export type TypeStyle = keyof typeof type;
/** Cap for Dynamic Type growth (layouts must wrap, never clip). */
export const MAX_FONT_MULTIPLIER = 2;

export type Elevation = 0 | 1 | 2 | 3;
export const elevation = {
  0: { shadowOpacity: 0, shadowRadius: 0, shadowOffsetY: 0, blur: blur.thin },
  1: { shadowOpacity: 0.18, shadowRadius: 8, shadowOffsetY: 2, blur: blur.regular },
  2: { shadowOpacity: 0.28, shadowRadius: 18, shadowOffsetY: 8, blur: blur.thick },
  3: { shadowOpacity: 0.4, shadowRadius: 32, shadowOffsetY: 16, blur: blur.ultra },
} as const;

export const motion = { fast: 120, base: 220, slow: 360, spring: { damping: 18, stiffness: 220, mass: 1 } } as const;
export function motionDuration(ms: number, reduceMotion: boolean): number { return reduceMotion ? 0 : ms; }

// ---------- tints ----------
export type GlassTint = "dark" | "light" | "brand";
type TintSpec = {
  /** Opaque-ish layer directly above the blur: guarantees contrast over a white (or black) frame. */
  scrim: string; tint: string;
  text: string; mutedText: string;
  blurTint: "dark" | "light" | "systemThinMaterialDark" | "systemThinMaterialLight";
  fallback: string; fallbackBorder: string; border: string;
};
export const glassTints: Record<GlassTint, TintSpec> = {
  dark: {
    scrim: "rgba(0,0,0,0.62)", tint: "rgba(24,24,32,0.30)", text: "#ffffff", mutedText: "#dcd9e2",
    blurTint: "systemThinMaterialDark", fallback: "#221e2b", fallbackBorder: "#716a80", border: "rgba(255,255,255,0.28)",
  },
  light: {
    scrim: "rgba(255,255,255,0.60)", tint: "rgba(255,255,255,0.35)", text: "#0d0b12", mutedText: "#2d2838",
    blurTint: "systemThinMaterialLight", fallback: "#f7f5fa", fallbackBorder: "#716a80", border: "rgba(255,255,255,0.70)",
  },
  brand: {
    scrim: "rgba(255,255,255,0.30)", tint: "rgba(255,61,129,0.88)", text: "#16000a", mutedText: "#16000a",
    blurTint: "dark", fallback: "#ff3d81", fallbackBorder: "#16000a", border: "rgba(255,255,255,0.45)",
  },
};
/** Plain panel used for CONTENT (cards, rows, fields) when native Liquid Glass owns the controls layer. Tested for 4.5:1 text over white and black frames. */
export const CONTENT_FILL = "rgba(28,28,34,0.88)";
export function fallbackColor(t: GlassTint): string { return glassTints[t].fallback; }

export type GlassOptions = {
  tint: GlassTint; elevation?: Elevation; intensity?: number;
  reduceTransparency?: boolean; increaseContrast?: boolean;
};
export type ResolvedGlass = {
  mode: "glass" | "solid";
  blurIntensity: number; blurTint: TintSpec["blurTint"];
  /** Layers above the blur, bottom -> top; in solid mode just the opaque fallback. */
  layers: string[]; fallbackBg: string;
  highlight: [string, string]; borderColor: string; borderWidth: number;
  textColor: string; mutedTextColor: string;
  shadow: { shadowOpacity: number; shadowRadius: number; shadowOffsetY: number };
};

function withAlpha(color: string, a: number): string {
  const c = parseColor(color); return `rgba(${c.r},${c.g},${c.b},${+Math.min(1, a).toFixed(3)})`;
}

export function resolveGlass(o: GlassOptions): ResolvedGlass {
  const spec = glassTints[o.tint];
  const el = elevation[o.elevation ?? 1];
  const shadow = { shadowOpacity: el.shadowOpacity, shadowRadius: el.shadowRadius, shadowOffsetY: el.shadowOffsetY };
  if (o.reduceTransparency) {
    return {
      mode: "solid", blurIntensity: 0, blurTint: spec.blurTint, layers: [spec.fallback], fallbackBg: spec.fallback,
      highlight: ["rgba(255,255,255,0)", "rgba(255,255,255,0)"], borderColor: spec.fallbackBorder, borderWidth: o.increaseContrast ? 2 : 1,
      textColor: spec.text, mutedTextColor: spec.mutedText, shadow,
    };
  }
  const ic = !!o.increaseContrast;
  const scrim = parseColor(spec.scrim);
  return {
    mode: "glass",
    blurIntensity: clampBlur(o.intensity ?? el.blur), blurTint: spec.blurTint,
    layers: ic ? [withAlpha(spec.scrim, scrim.a + 0.2), spec.tint] : [spec.scrim, spec.tint],
    fallbackBg: spec.fallback,
    highlight: ["rgba(255,255,255,0.30)", "rgba(255,255,255,0.02)"],
    borderColor: ic ? "rgba(255,255,255,0.95)" : spec.border, borderWidth: ic ? 1.5 : 1,
    textColor: spec.text, mutedTextColor: spec.mutedText, shadow,
  };
}

export type ContrastRow = { tint: GlassTint; mode: "glass" | "increase-contrast" | "solid"; role: "text" | "muted"; background: string; surface: string; ratio: number };
/** Every tint x mode x text role x worst-case background, with the composite surface colour. Printed by the test run. */
export function contrastTable(): ContrastRow[] {
  const rows: ContrastRow[] = [];
  for (const tint of Object.keys(glassTints) as GlassTint[]) {
    const variants: [ContrastRow["mode"], ResolvedGlass][] = [
      ["glass", resolveGlass({ tint })],
      ["increase-contrast", resolveGlass({ tint, increaseContrast: true })],
      ["solid", resolveGlass({ tint, reduceTransparency: true })],
    ];
    for (const [mode, g] of variants) for (const background of WORST_BACKGROUNDS) {
      const surface = compositeStack(g.layers, background);
      rows.push({ tint, mode, role: "text", background, surface, ratio: contrastRatio(g.textColor, surface) });
      rows.push({ tint, mode, role: "muted", background, surface, ratio: contrastRatio(g.mutedTextColor, surface) });
    }
  }
  return rows;
}

// ---------- labels ----------
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
/** WCAG 2.5.3: the accessible name must contain the visible text. */
export function labelContainsVisible(label: string, visible: string): boolean {
  const v = norm(visible); return v === "" || norm(label).includes(v);
}
/** Visible text first, extra context after a comma: a11yLabel("CC","captions") -> "CC, captions". */
export function a11yLabel(visible: string, extra?: string): string { return extra ? `${visible}, ${extra}` : visible; }

// ---------- tags ----------
export const tagKinds = ["free", "locked", "unlocked", "soon", "demo"] as const;
export type TagKind = (typeof tagKinds)[number];
export type GlassIconName =
  | "home" | "search" | "library" | "profile" | "lock" | "unlock" | "check" | "play" | "pause" | "close" | "eye" | "eyeOff" | "mail" | "key" | "clock" | "flask" | "chevronRight" | "chevronLeft" | "settings" | "heart" | "bookmark" | "share" | "list" | "info" | "alert";
/** Status colours are the verified tokens from VISUAL.md section 2; they also pass 4.5:1 on dark glass over a white frame. */
export function tagSpec(kind: TagKind): { label: string; icon: GlassIconName; color: string } {
  switch (kind) {
    case "free": return { label: "Free", icon: "play", color: "#79d68f" };
    case "locked": return { label: "Locked", icon: "lock", color: "#ffb5b8" };
    case "unlocked": return { label: "Unlocked", icon: "unlock", color: "#8fd0ff" };
    case "soon": return { label: "Soon", icon: "clock", color: "#8ef0d0" };
    case "demo": return { label: "Demo", icon: "flask", color: "#ffc94d" };
  }
}
