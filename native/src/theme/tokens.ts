// Ported from docs/app/design/tokens.css (dark only). Contrast pairs are documented in docs/app/design/VISUAL.md section 2.
export const c = {
  bg: "#0b0b0e", surface: "#15151b", surface2: "#1e1e26", black: "#000000",
  text: "#f3f0ee", textMuted: "#b4b1bb", onPrimary: "#ffffff", toastText: "#111111", toastBg: "#f3f0ee",
  primary: "#d6282f", primaryPressed: "#a8141b", accent: "#ff6a70",
  free: "#79d68f", locked: "#ffb5b8", soon: "#e8d28a", unlocked: "#8fd0ff",
  demo: "#ffd479", demoText: "#1a1300", border: "#6b6a76", divider: "#26262f",
  scrimChip: "rgba(0,0,0,0.72)", scrimTop: "rgba(0,0,0,0.55)", scrimBottom: "rgba(0,0,0,0.65)",
  onVideo: "#ffffff", onVideoRing: "rgba(255,255,255,0.7)", progressTrack: "#8a8a8a", progressFill: "#ffffff",
  overlay: "rgba(0,0,0,0.66)", heroShade: "rgba(11,11,14,0.62)",
} as const;
export const fs = { xs: 13, sm: 14, md: 16, lg: 17, xl: 24, hero: 40 } as const;
export const sp = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40 } as const;
export const r = { sm: 6, md: 10, lg: 14, xl: 20, pill: 999 } as const;
export const hit = { min: 44, row: 56, btnLg: 52, bar: 44 } as const;
export const cc = { fontSize: 18, lineHeight: 24, maxWidth: "86%" } as const;
export const appMaxWidth = 480;
