import React from "react";
import { ActivityIndicator, Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { MIN_TOUCH, a11yLabel, radius as R, space, type GlassIconName, type GlassTint } from "../../theme/glass";
import { GlassIcon } from "./GlassIcon";
import { GlassSurface } from "./GlassSurface";
import { GlassText } from "./GlassText";
import { useGlassA11y, useGlassColors } from "./a11y";
import { haptic } from "./haptics";

export type GlassButtonVariant = "primary" | "secondary" | "destructive" | "ghost";
export type GlassButtonProps = {
  label: string;
  onPress: () => void;
  variant?: GlassButtonVariant;
  icon?: GlassIconName;
  disabled?: boolean;
  loading?: boolean;
  /** Extra spoken context, appended AFTER the visible label ("Sign in, to continue"). */
  accessibilityHint?: string;
  accessibilityLabelSuffix?: string;
  haptics?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};
const TINT: Record<Exclude<GlassButtonVariant, "ghost">, GlassTint> = { primary: "brand", secondary: "dark", destructive: "dark" };
const DESTRUCTIVE_TEXT = "#ffb5b8"; // "Locked" token, >= 4.5:1 on dark glass over a white frame (checked in glass.test.ts)

export function GlassButton({ label, onPress, variant = "primary", icon, disabled, loading, accessibilityHint, accessibilityLabelSuffix, haptics = true, style, testID }: GlassButtonProps) {
  const { reduceMotion } = useGlassA11y();
  const inert = !!disabled || !!loading;
  const handle = () => { if (inert) return; haptic(variant === "destructive" ? "warning" : variant === "primary" ? "medium" : "light", haptics); onPress(); };
  const parent = useGlassColors();
  const shownIcon = variant === "destructive" && !icon ? "alert" : icon;
  const content = (color: string) => (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space[2], flexWrap: "wrap" }}>
      {loading ? <ActivityIndicator color={color} /> : shownIcon ? <GlassIcon name={shownIcon} size={20} color={color} /> : null}
      <GlassText variant="headline" color={color} style={{ textAlign: "center", flexShrink: 1 }}>{label}</GlassText>
    </View>
  );
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel(label, accessibilityLabelSuffix)}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inert, busy: !!loading }}
      onPress={handle}
      style={({ pressed }) => [
        { borderRadius: R.lg, opacity: disabled ? 0.5 : 1 },
        pressed && !reduceMotion ? { transform: [{ scale: 0.97 }] } : null,
        style,
      ]}
    >
      {({ pressed }) => variant === "ghost" ? (
        <View style={{ minHeight: MIN_TOUCH, paddingHorizontal: space[4], paddingVertical: space[2], justifyContent: "center", borderRadius: R.lg, backgroundColor: pressed ? "rgba(255,255,255,0.14)" : "transparent" }}>
          {content(parent.textColor)}
        </View>
      ) : (
        <GlassSurface
          tint={TINT[variant]} radius={R.lg} elevation={pressed ? 0 : 1}
          contentStyle={{ minHeight: 52, paddingHorizontal: space[5], paddingVertical: space[3], justifyContent: "center", backgroundColor: pressed ? "rgba(0,0,0,0.28)" : "transparent" }}
        >
          {content(variant === "destructive" ? DESTRUCTIVE_TEXT : variant === "primary" ? "#ffffff" : "#ffffff")}
        </GlassSurface>
      )}
    </Pressable>
  );
}
