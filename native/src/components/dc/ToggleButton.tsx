import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { GlassIcon } from "../glass/GlassIcon";
import { useGlassA11y } from "../glass/a11y";
import { MAX_FONT_MULTIPLIER, MIN_TOUCH, type as typeScale, type GlassIconName } from "../../theme/glass";
import { c, r } from "../../theme/tokens";
import { focusRingOverlay, pressScale } from "./logic";

export type ToggleButtonProps = {
  /** Visible text (from the caller's copy). Omit for an icon-only toggle, then accessibilityLabel is required. */
  label?: string;
  /** Spoken name when the visible text alone is not the name (must contain the visible text, WCAG 2.5.3). */
  accessibilityLabel?: string;
  pressed: boolean;
  onToggle: (next: boolean) => void;
  icon?: GlassIconName;
  disabled?: boolean;
  testID?: string;
};
/** On/off button (My List, Like, filter chip). On = filled light + filled icon or check, never colour alone. 44 pt min. */
export function ToggleButton({ label, accessibilityLabel, pressed: on, onToggle, icon, disabled, testID }: ToggleButtonProps) {
  const { reduceMotion } = useGlassA11y();
  const [focused, setFocused] = useState(false);
  const fg = disabled ? c.disabledText : on ? c.bg : c.text;
  const shownIcon: GlassIconName | undefined = icon ?? (on ? "check" : undefined);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="togglebutton"
      accessibilityLabel={accessibilityLabel ?? label ?? ""}
      accessibilityState={{ checked: on, disabled: !!disabled }}
      disabled={disabled}
      onPress={() => onToggle(!on)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={{ alignSelf: "flex-start" }}
    >
      {({ pressed }) => (
        <View style={{ transform: [{ scale: pressScale(pressed, reduceMotion) }] }}>
          <View style={{
            minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, paddingHorizontal: label ? 16 : 0, borderRadius: r.pill,
            flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, flexWrap: "wrap",
            backgroundColor: disabled ? c.disabledBg : on ? (pressed ? "#e4dfeb" : c.text) : pressed ? c.surface2 : c.surface,
            borderWidth: 1, borderColor: disabled ? c.disabledBg : on ? c.text : c.border,
          }}>
            {shownIcon ? <GlassIcon name={shownIcon} size={18} color={fg} filled={on} /> : null}
            {label ? <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.text, { color: fg }]}>{label}</Text> : null}
          </View>
          {focused ? <View pointerEvents="none" style={focusRingOverlay(r.pill)} /> : null}
        </View>
      )}
    </Pressable>
  );
}
