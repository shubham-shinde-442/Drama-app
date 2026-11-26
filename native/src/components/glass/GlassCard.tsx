import React from "react";
import { Pressable, type StyleProp, type ViewStyle } from "react-native";
import { radius as R, space } from "../../theme/glass";
import { GlassSurface, LIQUID, type GlassSurfaceProps } from "./GlassSurface";
import { haptic } from "./haptics";

export type GlassCardProps = GlassSurfaceProps & {
  onPress?: () => void;
  /** Must start with the card's visible title if it has one (label in name). */
  accessibilityLabel?: string;
  padding?: number;
  outerStyle?: StyleProp<ViewStyle>;
};
export function GlassCard({ onPress, accessibilityLabel, padding = space[4], radius = R.lg, outerStyle, contentStyle, children, blur = !LIQUID, ...surface }: GlassCardProps) {
  const body = (
    <GlassSurface radius={radius} blur={blur} contentStyle={[{ padding }, contentStyle]} {...surface}>{children}</GlassSurface>
  );
  if (!onPress) return <>{body}</>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => { haptic("light"); onPress(); }}
      style={({ pressed }) => [{ borderRadius: radius, opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] }, outerStyle]}
    >
      {body}
    </Pressable>
  );
}
