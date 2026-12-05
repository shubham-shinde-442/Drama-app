import React from "react";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { type as typeScale, type GlassIconName } from "../../theme/glass";
import { c } from "../../theme/tokens";
import { t } from "../../data/copy";
import { TABS, type Tab } from "../../core/navStack";
import { GlassIcon } from "./GlassIcon";
import { GlassText } from "./GlassText";
import { haptic } from "./haptics";

export type GlassTabItem<K extends string = string> = { key: K; label: string; icon: GlassIconName };

/** The app's 4 tabs (spec 1.1), in order, labels from copy. Pure. */
const TAB_ICONS: Record<Tab, GlassIconName> = { home: "home", foryou: "play", mylist: "bookmark", me: "profile" };
export const TAB_LABEL_KEYS: Record<Tab, string> = { home: "nav_home", foryou: "nav_foryou", mylist: "nav_mylist", me: "nav_me" };
export const shellTabItems = (): GlassTabItem<Tab>[] => TABS.map((k) => ({ key: k, label: t(TAB_LABEL_KEYS[k]), icon: TAB_ICONS[k] }));

/**
 * Bottom tab bar (TabBar board): flat plum bar above the home indicator. Active tab = pink FILLED icon + bold label +
 * accessibilityState.selected (shape and weight, not colour only). Every press calls onSelect, so re-tapping the active
 * tab reaches the caller (spec 1.1: pop to root, scroll to top); the haptic only fires on a change.
 */
export function GlassTabBar<K extends string>({ items, selected, onSelect, style, accessibilityLabel }: {
  items: readonly GlassTabItem<K>[]; selected: K; onSelect: (k: K) => void; style?: StyleProp<ViewStyle>; accessibilityLabel?: string;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={[{ position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", paddingBottom: insets.bottom, backgroundColor: "rgba(13,11,18,0.96)", borderTopWidth: 1, borderTopColor: c.divider }, style]}
    >
      {items.map((it) => {
        const on = it.key === selected;
        const color = on ? c.primary : c.textMuted;
        return (
          <Pressable
            key={it.key}
            accessibilityRole="tab"
            accessibilityLabel={it.label}
            accessibilityState={{ selected: on }}
            onPress={() => { if (!on) haptic("selection"); onSelect(it.key); }}
            style={{ flex: 1 }}
          >
            <View style={{ minHeight: 49, minWidth: 44, paddingVertical: 4, paddingHorizontal: 2, alignItems: "center", justifyContent: "center", gap: 2 }}>
              <GlassIcon name={it.icon} size={24} color={color} strokeWidth={2} filled={on} />
              <GlassText maxFontSizeMultiplier={1.5} numberOfLines={2} color={color} style={[on ? typeScale.tag : { ...typeScale.meta, fontSize: 12, lineHeight: 16 }, { textAlign: "center" }]}>{it.label}</GlassText>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
