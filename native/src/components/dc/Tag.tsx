import React from "react";
import { Text, View } from "react-native";
import { MAX_FONT_MULTIPLIER, type as typeScale } from "../../theme/glass";
import { c, r, tagColors } from "../../theme/tokens";
import { tagText, type CornerTag } from "./logic";

const COLORS: Record<CornerTag, { bg: string; text: string; border?: string }> = {
  hot: tagColors.hot,
  new: tagColors.new,
  newEpisode: tagColors.new,
  soon: { bg: c.surface, text: c.soon, border: c.border },
};
export type TagProps = { kind: CornerTag };
/** Corner tag (12 pt bold, radius 6, one per card). Text from copy (tag_hot, tag_new, ...). Unknown kind renders nothing. */
export function Tag({ kind }: TagProps) {
  const label = tagText(kind);
  if (!label) return null;
  const col = COLORS[kind];
  return (
    <View style={{ alignSelf: "flex-start", backgroundColor: col.bg, borderRadius: r.sm, paddingHorizontal: 8, paddingVertical: 2, borderWidth: col.border ? 1 : 0, borderColor: col.border }}>
      <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.tag, { color: col.text }]}>{label}</Text>
    </View>
  );
}
