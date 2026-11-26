// Auth backdrop colours (NQ-11, NQ-12). Pure so the numbers are unit-tested: src/__tests__/authContrast.test.ts.
// The auth screens sit on the blurred ep1 poster. Worst case = a pure WHITE poster pixel (blur counted as zero help).
export const AUTH_SCRIM = "rgba(11,11,14,0.76)"; // was 0.58
export const AUTH_TEXT = "#ffffff";
export const AUTH_MUTED = "#e6e3ec"; // was #b4b1bb (3.46:1 on the brightest blurred pixel)
export const AUTH_ERROR = "#ffb5b8";
export const AUTH_BORDER = "#c4c1cd"; // solid 1.5 pt input border (was rgba(255,255,255,.28) = 2.12:1)
export const AUTH_BORDER_WIDTH = 1.5;
/** Dark glass layers [scrim, tint] as in theme/glass.ts, used for fields, the demo banner and the error summary. */
export const AUTH_FIELD_LAYERS = ["rgba(0,0,0,0.62)", "rgba(24,24,32,0.30)"] as const;
