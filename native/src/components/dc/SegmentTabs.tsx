import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { MAX_FONT_MULTIPLIER, MIN_TOUCH, type as typeScale } from "../../theme/glass";
import { c, r } from "../../theme/tokens";
import { focusRingOverlay, selectedIndex } from "./logic";
import type { TabItem } from "./SubTabs";

export type SegmentTabsProps = {
  items: readonly TabItem[];
  current: string;
  onSelect: (id: string) => void;
  /** Name of the tab list (caller's copy). */
  accessibilityLabel: string;
};

function Segment({ item, selected, onPress }: { item: TabItem; selected: boolean; onPress: () => void }) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={item.label}
      accessibilityState={{ selected }}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={{ flexGrow: 1, flexBasis: 0, minWidth: MIN_TOUCH }}
    >
      {({ pressed }) => (
        <View style={{ minHeight: MIN_TOUCH, paddingHorizontal: 12, paddingVertical: 6, borderRadius: r.pill, alignItems: "center", justifyContent: "center", backgroundColor: selected ? c.text : pressed ? c.surface2 : "transparent" }}>
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[selected ? typeScale.tabActive : typeScale.tab, { color: selected ? c.bg : c.text, textAlign: "center" }]}>{item.label}</Text>
          {focused ? <View pointerEvents="none" style={focusRingOverlay(r.pill)} /> : null}
        </View>
      )}
    </Pressable>
  );
}

/** In-page segment tabs (My List: Saved, Liked, History). Selected = filled pill + bold text. Segments wrap at large text. */
export function SegmentTabs({ items, current, onSelect, accessibilityLabel }: SegmentTabsProps) {
  const sel = selectedIndex(items, current);
  return (
    <View accessibilityRole="tablist" accessibilityLabel={accessibilityLabel} style={{ flexDirection: "row", flexWrap: "wrap", padding: 4, gap: 4, borderRadius: r.lg, backgroundColor: c.surface, borderWidth: 1, borderColor: c.divider }}>
      {items.map((it, i) => <Segment key={it.id} item={it} selected={i === sel} onPress={() => onSelect(it.id)} />)}
    </View>
  );
}
