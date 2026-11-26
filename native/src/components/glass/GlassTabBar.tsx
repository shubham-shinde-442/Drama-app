import React from "react";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { radius as R, space, type GlassIconName } from "../../theme/glass";
import { GlassIcon } from "./GlassIcon";
import { GlassSurface } from "./GlassSurface";
import { GlassText } from "./GlassText";
import { haptic } from "./haptics";

export type GlassTabItem<K extends string = string> = { key: K; label: string; icon: GlassIconName };
/** Floating tab bar. Place it as a child of a relatively positioned screen; it pins itself above the home indicator. */
export function GlassTabBar<K extends string>({ items, selected, onSelect, style }: {
  items: readonly GlassTabItem<K>[]; selected: K; onSelect: (k: K) => void; style?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[{ position: "absolute", left: space[4], right: space[4], bottom: Math.max(insets.bottom, space[2]) + space[2] }, style]}>
      <GlassSurface tint="dark" elevation={2} radius={R.pill} accessibilityRole="tablist" contentStyle={{ flexDirection: "row", padding: space[1] }}>
        {items.map((it) => {
          const on = it.key === selected;
          return (
            <Pressable
              key={it.key}
              accessibilityRole="tab"
              accessibilityLabel={it.label}
              accessibilityState={{ selected: on }}
              onPress={() => { if (!on) { haptic("selection"); onSelect(it.key); } }}
              style={{ flex: 1 }}
            >
              {/* selected = filled pill + heavier icon stroke + bold label (not colour only) */}
              <View style={{ minHeight: 56, borderRadius: R.pill, paddingVertical: space[2], paddingHorizontal: space[1], alignItems: "center", justifyContent: "center", gap: 2, backgroundColor: on ? "rgba(255,255,255,0.24)" : "transparent" }}>
                <GlassIcon name={it.icon} size={24} color="#ffffff" strokeWidth={on ? 2.5 : 1.7} />
                <GlassText variant="caption" maxFontSizeMultiplier={1.5} numberOfLines={2} style={{ fontWeight: on ? "700" : "500", textAlign: "center" }}>{it.label}</GlassText>
              </View>
            </Pressable>
          );
        })}
      </GlassSurface>
    </View>
  );
}
