import React from "react";
import { Text, View } from "react-native";
import { MAX_FONT_MULTIPLIER, type as typeScale } from "../../theme/glass";
import { r, tagColors } from "../../theme/tokens";
import { aiChipText } from "./logic";

export type AiChipProps = {
  /** "sm" = "AI" (poster cards, bottom-left), "lg" = "AI-generated" (hero, player, detail). */
  size?: "sm" | "lg";
};
/** AI disclosure chip on a scrim (spec 2 shared rules). Always visible; there is no prop to hide or dismiss it. */
export function AiChip({ size = "sm" }: AiChipProps) {
  const ai = tagColors.ai;
  return (
    <View style={{ alignSelf: "flex-start", backgroundColor: ai.bg, borderColor: ai.border, borderWidth: 1, borderRadius: r.sm, paddingHorizontal: size === "lg" ? 8 : 6, paddingVertical: 2 }}>
      <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.tag, { color: ai.text }]}>{aiChipText(size)}</Text>
    </View>
  );
}
