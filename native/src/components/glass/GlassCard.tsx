import React from "react";
import { Pressable, type StyleProp, type ViewStyle } from "react-native";
import { radius as R, space } from "../../theme/glass";
import { GlassSurface, LIQUID, type GlassSurfaceProps } from "./GlassSurface";
import { useGlassA11y } from "./a11y";
import { haptic } from "./haptics";

type CardBase = GlassSurfaceProps & { padding?: number; outerStyle?: StyleProp<ViewStyle> };
/** A pressable card MUST have a label (compile-time), and it must start with the card's visible title (label in name). */
export type GlassCardProps = CardBase & ({ onPress?: undefined; accessibilityLabel?: string } | { onPress: () => void; accessibilityLabel: string });
export function GlassCard({ onPress, accessibilityLabel, padding = space[4], radius = R.lg, outerStyle, contentStyle, children, blur = !LIQUID, ...surface }: GlassCardProps) {
  const { reduceMotion } = useGlassA11y();
  const body = (
    <GlassSurface radius={radius} blur={blur} contentStyle={[{ padding }, contentStyle]} {...surface}>{children}</GlassSurface>
  );
  if (!onPress) return <>{body}</>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => { haptic("light"); onPress(); }}
      style={({ pressed }) => [{ borderRadius: radius, opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed && !reduceMotion ? 0.985 : 1 }] }, outerStyle]}
    >
      {body}
    </Pressable>
  );
}
