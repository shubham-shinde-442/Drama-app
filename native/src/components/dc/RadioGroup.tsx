import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { MAX_FONT_MULTIPLIER, type as typeScale } from "../../theme/glass";
import { c, hit, r } from "../../theme/tokens";
import { focusRingOverlay } from "./logic";

export type RadioOption = { value: string; label: string };
export type RadioGroupProps = {
  /** Group name (caller's copy, e.g. the Report reason heading). */
  accessibilityLabel: string;
  options: readonly RadioOption[];
  value: string | null;
  onChange: (value: string) => void;
};

function Radio({ option, checked, onPress }: { option: RadioOption; checked: boolean; onPress: () => void }) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={option.label}
      accessibilityState={{ checked, selected: checked }}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      {({ pressed }) => (
        <View style={{ minHeight: hit.row, paddingHorizontal: 16, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 12, borderRadius: r.md, backgroundColor: pressed ? c.surface2 : "transparent" }}>
          {/* Ring + inner dot: shape, not colour alone. */}
          <View style={{ minWidth: 24, minHeight: 24, borderRadius: r.pill, borderWidth: 2, borderColor: checked ? c.primary : c.textMuted, alignItems: "center", justifyContent: "center" }}>
            {checked ? <View style={{ minWidth: 12, minHeight: 12, borderRadius: r.pill, backgroundColor: c.primary }} /> : null}
          </View>
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.textLg, { color: c.text, flex: 1 }]}>{option.label}</Text>
          {focused ? <View pointerEvents="none" style={focusRingOverlay(r.md)} /> : null}
        </View>
      )}
    </Pressable>
  );
}

/** Single choice list; each row is a 56 pt radio with its label as the hit area. */
export function RadioGroup({ accessibilityLabel, options, value, onChange }: RadioGroupProps) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel}>
      {options.map((o) => <Radio key={o.value} option={o} checked={o.value === value} onPress={() => onChange(o.value)} />)}
    </View>
  );
}
