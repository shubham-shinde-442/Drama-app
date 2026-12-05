// Ported from docs/app/design/tokens.css (dark only). Contrast pairs are documented in docs/app/design/VISUAL.md section 2.
export const c = {
  bg: "#0d0b12", surface: "#18151f", surface2: "#221e2b", black: "#000000",
  text: "#f7f5fa", textMuted: "#ada6ba", onPrimary: "#16000a", toastText: "#111111", toastBg: "#f7f5fa",
  primary: "#ff3d81", primaryPressed: "#e0306f", accent: "#ff6fa3",
  free: "#79d68f", locked: "#ffb5b8", soon: "#8ef0d0", unlocked: "#8fd0ff",
  demo: "#ffc94d", demoText: "#1a1300", border: "#716a80", divider: "#241f2d",
  scrimChip: "rgba(0,0,0,0.72)", scrimTop: "rgba(0,0,0,0.55)", scrimBottom: "rgba(0,0,0,0.65)",
  onVideo: "#ffffff", onVideoRing: "rgba(255,255,255,0.7)", progressTrack: "#8a8a8a", progressFill: "#ffffff",
  overlay: "rgba(0,0,0,0.66)", heroShade: "rgba(13,11,18,0.62)",
  // Drama pop additions (H-components board): focus ring, disabled state, brand mark colours.
  focus: "#8fd0ff", disabledBg: "#2d2838", disabledText: "#ada6ba", gold: "#ffc94d",
} as const;

/** Corner tags (H-components "Tags": 12 pt bold, radius 6, one per card). VIP is money-on only. */
export const tagColors = {
  hot: { bg: "#ff3d81", text: "#16000a" },
  new: { bg: "#8ef0d0", text: "#1a1300" },
  ai: { bg: "rgba(0,0,0,0.72)", text: "#ffffff", border: "rgba(255,255,255,0.7)" },
  vip: { bg: "#ffc94d", text: "#1a1300" },
} as const;
/** Focus ring (spec section 2 shared rules): 3 px, 2 px offset. */
export const focusRing = { color: c.focus, width: 3, offset: 2 } as const;

/**
 * Bundled font families (native/assets/fonts, OFL). Each weight is its own family name because Android does not
 * synthesize weights for custom fonts (ADR-010 decision 5). Loaded at startup by src/app/_layout.tsx with useFonts.
 * Outfit = headings and logo, DM Sans = body. Until loaded (or if loading fails) the system font shows.
 */
export const font = {
  display: "Outfit-ExtraBold", displayBold: "Outfit-Bold", displaySemi: "Outfit-SemiBold",
  body: "DMSans-Regular", bodyMedium: "DMSans-Medium", bodySemi: "DMSans-SemiBold", bodyBold: "DMSans-Bold",
} as const;
export type FontFamily = (typeof font)[keyof typeof font];
export const FONT_FAMILIES: readonly FontFamily[] = Object.values(font);
/** The splash waits for fonts at most this long, then the app starts with system fonts (never block on fonts). */
export const FONT_TIMEOUT_MS = 3000;
/** True once the splash may hide: fonts loaded, failed, or the timeout passed. */
export function fontsSettled(loaded: boolean, error: unknown, timedOut: boolean): boolean {
  return loaded || !!error || timedOut;
}
export const fs = { xs: 13, sm: 14, md: 16, lg: 17, xl: 24, hero: 40 } as const;
export const sp = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40 } as const;
export const r = { sm: 6, md: 10, lg: 14, xl: 20, pill: 999 } as const;
export const hit = { min: 44, row: 56, btnLg: 52, bar: 44 } as const;
export const cc = { fontSize: 18, lineHeight: 24, maxWidth: "86%" } as const;
export const appMaxWidth = 480;
