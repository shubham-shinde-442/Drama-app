import React from "react";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { MIN_TOUCH, radius as R, space, type GlassIconName } from "../../theme/glass";
import { GlassIcon } from "./GlassIcon";
import { GlassSurface } from "./GlassSurface";
import { GlassText } from "./GlassText";
import { haptic } from "./haptics";

export type GlassSegment<T extends string> = { value: T; label: string; icon?: GlassIconName };
export function GlassSegmented<T extends string>({ options, value, onChange, accessibilityLabel, style }: {
  options: readonly GlassSegment<T>[]; value: T; onChange: (v: T) => void; accessibilityLabel?: string; style?: StyleProp<ViewStyle>;
}) {
  return (
    <GlassSurface tint="dark" radius={R.pill} elevation={1} style={style} contentStyle={{ flexDirection: "row", padding: 4 }} accessibilityRole="tablist" accessibilityLabel={accessibilityLabel}>
      {options.map((o) => {
        const selected = o.value === value;
        const color = selected ? "#0d0b12" : "#ffffff";
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityLabel={o.label}
            accessibilityState={{ selected }}
            onPress={() => { if (!selected) { haptic("selection"); onChange(o.value); } }}
            style={{ flex: 1 }}
          >
            {/* selected = solid light pill + bold + check-less icon weight: not colour only */}
            <View style={{ minHeight: MIN_TOUCH, borderRadius: R.pill, paddingHorizontal: space[3], paddingVertical: space[2], flexDirection: "row", gap: space[1], alignItems: "center", justifyContent: "center", backgroundColor: selected ? "#f7f5fa" : "transparent" }}>
              {o.icon ? <GlassIcon name={o.icon} size={18} color={color} strokeWidth={selected ? 2.4 : 1.8} /> : null}
              <GlassText variant="subhead" color={color} style={{ fontWeight: selected ? "700" : "500", textAlign: "center", flexShrink: 1 }}>{o.label}</GlassText>
            </View>
          </Pressable>
        );
      })}
    </GlassSurface>
  );
}
