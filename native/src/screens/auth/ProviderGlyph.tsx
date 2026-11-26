import React from "react";
import { View } from "react-native";
import { GlassText } from "../../components/glass";

/**
 * PLACEHOLDER glyph: a circle with a letter. It is NOT the Apple or Google logo and must not be mistaken for one.
 * At integration it is replaced by the official assets / SDK buttons (Apple: Sign in with Apple button; Google: the
 * multi-colour "G" per Google's branding guidelines, never monochrome). Do not hand-draw trademark logos here.
 */
export function ProviderGlyph({ letter, color = "#000000" }: { letter: string; color?: string }) {
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden
      style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: color, borderStyle: "dashed", alignItems: "center", justifyContent: "center" }}>
      <GlassText variant="caption" color={color} style={{ fontWeight: "700", lineHeight: 16 }} maxFontSizeMultiplier={1.2}>{letter}</GlassText>
    </View>
  );
}
