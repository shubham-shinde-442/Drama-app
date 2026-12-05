import React, { useState } from "react";
import { Image, Pressable, Text, View, type ImageSourcePropType } from "react-native";
import { useGlassA11y } from "../glass/a11y";
import { MAX_FONT_MULTIPLIER, type as typeScale } from "../../theme/glass";
import { c, r } from "../../theme/tokens";
import { AiChip } from "./AiChip";
import { Tag } from "./Tag";
import { focusRingOverlay, posterName, pressScale, type CornerTag } from "./logic";

export type PosterCardProps = {
  title: string;
  /** Poster art (2:3). A string is a URI. Without art the card shows a plain surface. */
  poster?: ImageSourcePropType | string | null;
  /** One corner tag at a time (top-left). It is part of the accessible name: "Title, Hot". */
  tag?: CornerTag | null;
  onPress: () => void;
  /** Card width in pt (Shelf passes it from shelfColumns/posterCardWidth). Default 113 (393 wide, 3-up). */
  width?: number;
  /** Coming-soon look (dashed border, muted title). */
  soon?: boolean;
  accessibilityHint?: string;
  testID?: string;
};
/** Poster card: the whole card is one link; tag top-left, AI chip bottom-left (always), title under the art, 2 lines max. */
export function PosterCard({ title, poster, tag, onPress, width = 113, soon, accessibilityHint, testID }: PosterCardProps) {
  const { reduceMotion } = useGlassA11y();
  const [focused, setFocused] = useState(false);
  const source = typeof poster === "string" ? { uri: poster } : poster || null;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="link"
      accessibilityLabel={posterName(title, tag)}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={{ width }}
    >
      {({ pressed }) => (
        <View style={{ gap: 6 }}>
          <View style={{ transform: [{ scale: pressScale(pressed, reduceMotion) }] }}>
            <View style={{ width: "100%", aspectRatio: 2 / 3, borderRadius: r.md, overflow: "hidden", backgroundColor: pressed ? c.surface2 : soon ? c.surface : c.disabledBg, borderWidth: soon ? 1.5 : 0, borderStyle: soon ? "dashed" : "solid", borderColor: c.border }}>
              {source ? <Image source={source} accessible={false} resizeMode="cover" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: pressed ? 0.8 : 1 }} /> : null}
              {tag ? <View style={{ position: "absolute", top: 6, left: 6 }}><Tag kind={tag} /></View> : null}
              <View style={{ position: "absolute", left: 6, bottom: 6 }}><AiChip size="sm" /></View>
            </View>
            {focused ? <View pointerEvents="none" style={focusRingOverlay(r.md)} /> : null}
          </View>
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} numberOfLines={2} style={[typeScale.text, { color: soon ? c.textMuted : c.text }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}
