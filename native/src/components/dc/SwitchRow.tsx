import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { MAX_FONT_MULTIPLIER, type as typeScale } from "../../theme/glass";
import { c, hit, r } from "../../theme/tokens";
import { focusRingOverlay } from "./logic";

export type SwitchRowProps = {
  label: string;
  meta?: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  testID?: string;
};
/** Whole row is the switch (the label is the hit area, H-components). On = pink track + knob right + check mark. No animation. */
export function SwitchRow({ label, meta, value, onValueChange, disabled, testID }: SwitchRowProps) {
  const [focused, setFocused] = useState(false);
  const track = disabled ? c.disabledBg : value ? c.primary : c.surface2;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityLabel={meta ? `${label}, ${meta}` : label}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      {({ pressed }) => (
        <View style={{ minHeight: hit.row, paddingHorizontal: 16, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 12, borderRadius: r.md, backgroundColor: pressed ? c.surface2 : "transparent" }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.textLg, { color: disabled ? c.disabledText : c.text }]}>{label}</Text>
            {meta ? <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.meta, { color: c.textMuted }]}>{meta}</Text> : null}
          </View>
          {/* Track 51 x 31 with a 27 pt knob; position (not colour alone) shows the state. */}
          <View style={{ minWidth: 51, minHeight: 31, padding: 2, borderRadius: r.pill, backgroundColor: track, borderWidth: 1, borderColor: value ? track : c.border, alignItems: value ? "flex-end" : "flex-start", justifyContent: "center" }}>
            <View style={{ minWidth: 25, minHeight: 25, borderRadius: r.pill, backgroundColor: disabled ? c.disabledText : value ? c.onPrimary : c.text }} />
          </View>
          {focused ? <View pointerEvents="none" style={focusRingOverlay(r.md)} /> : null}
        </View>
      )}
    </Pressable>
  );
}
