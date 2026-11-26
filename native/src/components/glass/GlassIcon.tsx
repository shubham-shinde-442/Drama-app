import React from "react";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import type { GlassIconName } from "../../theme/glass";

type Def = { d?: string[]; circles?: [number, number, number][]; rects?: [number, number, number, number, number][] };
const eye = "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z";
const padlock: Def["rects"] = [[5, 11, 14, 9.5, 2.5]];
export const iconDefs: Record<GlassIconName, Def> = {
  home: { d: ["M3 11.5 12 4l9 7.5", "M5.5 10v9.5h13V10"] },
  search: { circles: [[11, 11, 6.5]], d: ["M16 16l4.5 4.5"] },
  library: { d: ["M4 4h4v16H4z", "M10 4h4v16h-4z", "M15.2 5.8l3.6-.9 3.2 13.6-3.6.9z"] },
  profile: { circles: [[12, 8, 4]], d: ["M4.5 20c.8-4 4-6 7.5-6s6.7 2 7.5 6"] },
  lock: { rects: padlock, d: ["M8 11V8a4 4 0 0 1 8 0v3"] },
  unlock: { rects: padlock, d: ["M8 11V8a4 4 0 0 1 7.6-1.7"] },
  check: { d: ["M5 12.5l4.5 4.5L19 7.5"] },
  play: { d: ["M8 5.5v13l11-6.5z"] },
  pause: { d: ["M8 5v14", "M16 5v14"] },
  close: { d: ["M6 6l12 12", "M18 6L6 18"] },
  eye: { d: [eye], circles: [[12, 12, 3]] },
  eyeOff: { d: [eye, "M4 4l16 16"], circles: [[12, 12, 3]] },
  mail: { rects: [[3, 5.5, 18, 13, 2.5]], d: ["M4 7.5l8 6 8-6"] },
  key: { circles: [[8, 15, 4.5]], d: ["M11.2 11.8L20 3", "M16 7l3 3"] },
  clock: { circles: [[12, 12, 8.5]], d: ["M12 7.5V12l3 2"] },
  flask: { d: ["M9.5 3.5h5", "M10.5 3.5v6L5 19a1.5 1.5 0 0 0 1.3 2.2h11.4A1.5 1.5 0 0 0 19 19l-5.5-9.5v-6"] },
  chevronRight: { d: ["M9.5 5.5l6.5 6.5-6.5 6.5"] },
  settings: { d: ["M4 7h8", "M18 7h2", "M4 17h2", "M12 17h8"], circles: [[15, 7, 2.5], [9, 17, 2.5]] },
  chevronLeft: { d: ["M14.5 5.5L8 12l6.5 6.5"] },
  heart: { d: ["M12 20.5S3.5 15 3.5 8.9A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 8.5 1.9C20.5 15 12 20.5 12 20.5z"] },
  bookmark: { d: ["M6.5 3.5h11v17L12 16.5l-5.5 4z"] },
  share: { d: ["M12 15V3.5", "M7.5 8L12 3.5 16.5 8", "M5 12v7.5h14V12"] },
  list: { d: ["M8.5 6h11", "M8.5 12h11", "M8.5 18h11", "M4.5 6v.1", "M4.5 12v.1", "M4.5 18v.1"] },
  info: { circles: [[12, 12, 8.5]], d: ["M12 11v5.5", "M12 7.6v.1"] },
  alert: { d: ["M12 4l9 16H3z", "M12 10v4.5", "M12 17.4v.1"] },
};

/** Decorative stroke icon (hidden from assistive tech). Put the meaning in the parent's label/text, never in the icon alone. */
export function GlassIcon({ name, size = 24, color = "#ffffff", strokeWidth = 1.8, filled }: { name: GlassIconName; size?: number; color?: string; strokeWidth?: number; /** Solid fill (selected state: shape change, not colour only). */ filled?: boolean }) {
  const def = iconDefs[name];
  const p = { stroke: color, strokeWidth, fill: filled ? color : "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {def.rects?.map((r, i) => <Rect key={`r${i}`} x={r[0]} y={r[1]} width={r[2]} height={r[3]} rx={r[4]} {...p} />)}
      {def.circles?.map((c, i) => <Circle key={`c${i}`} cx={c[0]} cy={c[1]} r={c[2]} {...p} />)}
      {def.d?.map((d, i) => <Path key={`p${i}`} d={d} {...p} />)}
    </Svg>
  );
}
