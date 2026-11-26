import React from "react";
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import { BlurView } from "expo-blur";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { LinearGradient } from "expo-linear-gradient";
import { radius as R, resolveGlass, type Elevation, type GlassTint } from "../../theme/glass";
import { GlassContext, useGlassA11y } from "./a11y";

/** Apple's Liquid Glass (UIGlassEffect) exists on iOS 26+ only. Everything else (Android, older iOS) keeps the hand-built glass below. */
export const LIQUID = (() => { try { return isLiquidGlassAvailable(); } catch { return false; } })();

const CONTENT_FILL = "rgba(28,28,34,0.88)";

export type GlassSurfaceProps = ViewProps & {
  /** Blur strength 1..100. Default follows `elevation`. */
  intensity?: number;
  tint?: GlassTint;
  radius?: number;
  elevation?: Elevation;
  /** Force the opaque fallback. Default: follows iOS Reduce Transparency. */
  reduceTransparency?: boolean;
  /** false = tint-only (scrim + tint + border, no BlurView). Contrast is identical (the model ignores blur). Use for chips, tags, small tiles and rows so a screen stays within the ~4 BlurView budget (GLASS.md section 8). Default true. */
  blur?: boolean;
  /** Liquid Glass only: tint colour for the glass (primary actions). Leave unset for plain glass. */
  glassTint?: string;
  /** Padding etc. for the content wrapper. */
  contentStyle?: StyleProp<ViewStyle>;
};

/** iOS 26+: native Liquid Glass (GlassView) with no scrim, tint, border or shadow of ours (Apple: no custom backgrounds on controls). Otherwise BlurView + scrim + tint + specular gradient + hairline border. Always a shadow; children get surface-aware text colours. Reduce Transparency uses the opaque fallback in both cases. */
export function GlassSurface({ intensity, tint = "dark", radius = R.lg, elevation = 1, reduceTransparency, blur = true, glassTint, style, contentStyle, children, ...rest }: GlassSurfaceProps) {
  const a11y = useGlassA11y();
  const g = resolveGlass({
    tint, elevation, intensity,
    reduceTransparency: reduceTransparency ?? a11y.reduceTransparency,
    increaseContrast: a11y.increaseContrast,
  });
  // Apple: glass is the controls/navigation layer. Never glass on glass: a surface inside a Liquid Glass surface stays flat.
  const parent = React.useContext(GlassContext);
  const liquid = LIQUID && g.mode === "glass" && blur && !parent.liquid;
  // Content (cards, rows, fields, anything not on the controls layer) is a plain panel when Liquid Glass is on: no glass lookalike.
  const content = LIQUID && g.mode === "glass" && !liquid;
  const ctx = React.useMemo(() => ({ textColor: g.textColor, mutedTextColor: g.mutedTextColor, tint, liquid: parent.liquid || liquid }), [g.textColor, g.mutedTextColor, tint, parent.liquid, liquid]);
  const shadow: ViewStyle = liquid || content ? {} : { shadowColor: "#000", shadowOpacity: g.shadow.shadowOpacity, shadowRadius: g.shadow.shadowRadius, shadowOffset: { width: 0, height: g.shadow.shadowOffsetY } };
  // The inner wrapper may only fill the outer view when the caller gave it a definite size. With `flexGrow: 1` and an
  // auto-height parent (tags in a list row, chips) iOS lays it out at the maximum free space (about 13 million points),
  // which makes the gradient layer exhaust memory and crashes the app (found on the simulator, 2026-11-15).
  const flat = StyleSheet.flatten(style) as ViewStyle | undefined;
  const hasDefiniteSize = !!flat && (flat.height !== undefined || flat.flex !== undefined || flat.flexGrow !== undefined || flat.position === "absolute" || flat.alignSelf === "stretch");
  return (
    <View {...rest} style={[{ borderRadius: radius }, shadow, style]}>
      <View style={[{ borderRadius: radius, overflow: "hidden" }, hasDefiniteSize ? { flexGrow: 1 } : null]}>
        {liquid ? <GlassView glassEffectStyle="regular" colorScheme={tint === "light" ? "light" : "dark"} tintColor={glassTint ?? (tint === "brand" ? "#d6282f" : undefined)} pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius }]} /> : null}
        {g.mode === "glass" && blur && !liquid ? <BlurView intensity={g.blurIntensity} tint={g.blurTint} style={StyleSheet.absoluteFill} /> : null}
        {(liquid ? [] : content ? [CONTENT_FILL] : g.layers).map((color, i) => <View key={i} pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: color }]} />)}
        {g.mode === "glass" && !liquid && !content ? (
          <LinearGradient pointerEvents="none" colors={g.highlight} start={{ x: 0, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
        ) : null}
        {liquid || content ? null : <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: g.borderWidth, borderColor: g.borderColor }]} />}
        <GlassContext.Provider value={ctx}>
          <View style={contentStyle}>{children}</View>
        </GlassContext.Provider>
      </View>
    </View>
  );
}
