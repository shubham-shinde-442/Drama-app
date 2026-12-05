import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { MAX_FONT_MULTIPLIER, MIN_TOUCH, type as typeScale } from "../../theme/glass";
import { c, r } from "../../theme/tokens";
import { focusRingOverlay, selectedIndex } from "./logic";

export type TabItem = { id: string; label: string };
export type SubTabsProps = {
  items: readonly TabItem[];
  current: string;
  onSelect: (id: string) => void;
  /** Name of the tab list (caller's copy, e.g. the Home sections label). */
  accessibilityLabel: string;
};

function SubTab({ item, selected, onPress }: { item: TabItem; selected: boolean; onPress: () => void }) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={item.label}
      accessibilityState={{ selected }}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      {({ pressed }) => (
        <View style={{ minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, justifyContent: "center", alignItems: "center", paddingHorizontal: 4 }}>
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[selected ? typeScale.tabActive : typeScale.tab, { color: selected ? c.text : pressed ? c.text : c.textMuted }]}>{item.label}</Text>
          {/* Selected = bold text + underline bar, not colour alone. */}
          <View style={{ alignSelf: "stretch", marginTop: 4, borderBottomWidth: 3, borderRadius: 2, borderBottomColor: selected ? c.primary : "transparent" }} />
          {focused ? <View pointerEvents="none" style={focusRingOverlay(r.sm)} /> : null}
        </View>
      )}
    </Pressable>
  );
}

/** Home sub-tabs (Popular, New, Ranking, Categories): text tabs under the header. Tabs wrap at large text sizes. */
export function SubTabs({ items, current, onSelect, accessibilityLabel }: SubTabsProps) {
  const sel = selectedIndex(items, current);
  return (
    <View accessibilityRole="tablist" accessibilityLabel={accessibilityLabel} style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 16, paddingHorizontal: 16 }}>
      {items.map((it, i) => <SubTab key={it.id} item={it} selected={i === sel} onPress={() => onSelect(it.id)} />)}
    </View>
  );
}
