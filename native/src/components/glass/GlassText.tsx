import React from "react";
import { Text, type TextProps } from "react-native";
import { MAX_FONT_MULTIPLIER, type as typeScale, type TypeStyle } from "../../theme/glass";
import { useGlassColors } from "./a11y";

/** Text that takes its colour from the surface it sits on, scales with Dynamic Type and never has a fixed height. */
export function GlassText({ variant = "body", muted, color, style, ...rest }: TextProps & { variant?: TypeStyle; muted?: boolean; color?: string }) {
  const g = useGlassColors();
  return (
    <Text
      allowFontScaling
      maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}
      {...rest}
      style={[typeScale[variant], { color: color ?? (muted ? g.mutedTextColor : g.textColor) }, style]}
    />
  );
}
