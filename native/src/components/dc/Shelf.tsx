import React, { useState } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { MAX_FONT_MULTIPLIER, MIN_TOUCH, type as typeScale } from "../../theme/glass";
import { c, r } from "../../theme/tokens";
import { PosterCard } from "./PosterCard";
import { CARD_GAP, PAGE_GUTTER, focusRingOverlay, posterCardWidth, shelfColumns, type CornerTag } from "./logic";
import type { ImageSourcePropType } from "react-native";

export type ShelfCard = { id: string; title: string; poster?: ImageSourcePropType | string | null; tag?: CornerTag | null; soon?: boolean };
export type ShelfProps = {
  /** Section heading (caller's copy). */
  title: string;
  cards: readonly ShelfCard[];
  onOpen: (card: ShelfCard) => void;
  /** Optional "See all" link (label from the caller, normally t("shelf_see_all")). */
  seeAll?: { label: string; onPress: () => void } | null;
  /** Override the measured width (tests, split views). */
  width?: number;
};

function SeeAll({ label, onPress }: { label: string; onPress: () => void }) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      style={{ minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, justifyContent: "center", alignItems: "flex-end" }}>
      {({ pressed }) => (
        <View>
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.text, { color: pressed ? "#ff9cc0" : c.accent, textDecorationLine: pressed || focused ? "underline" : "none" }]}>{label}</Text>
          {focused ? <View pointerEvents="none" style={focusRingOverlay(r.sm)} /> : null}
        </View>
      )}
    </Pressable>
  );
}

/** Titled horizontal row of poster cards: 3-up phone, 4-up tablet, 2-up at AX3 text. No cards -> nothing (empty shelves are absent). */
export function Shelf({ title, cards, onOpen, seeAll, width }: ShelfProps) {
  const win = useWindowDimensions();
  if (!cards.length) return null;
  const w = width ?? win.width;
  const cardW = posterCardWidth(w, shelfColumns(w, win.fontScale));
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8, paddingHorizontal: PAGE_GUTTER }}>
        <Text accessibilityRole="header" allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.section, { color: c.text, flex: 1, minWidth: "50%" }]}>{title}</Text>
        {seeAll ? <SeeAll label={seeAll.label} onPress={seeAll.onPress} /> : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: PAGE_GUTTER, gap: CARD_GAP, paddingVertical: 6 }}>
        {cards.map((card) => <PosterCard key={card.id} title={card.title} poster={card.poster} tag={card.tag} soon={card.soon} width={cardW} onPress={() => onOpen(card)} />)}
      </ScrollView>
    </View>
  );
}
