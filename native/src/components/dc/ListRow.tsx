import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { GlassIcon } from "../glass/GlassIcon";
import { MAX_FONT_MULTIPLIER, type as typeScale, type GlassIconName } from "../../theme/glass";
import { c, hit, r } from "../../theme/tokens";
import { focusRingOverlay } from "./logic";

export type ListRowProps = {
  label: string;
  /** Secondary line (muted). Spoken after the label. */
  meta?: string;
  onPress: () => void;
  icon?: GlassIconName;
  /** Chevron for navigation rows (default: on for links). */
  chevron?: boolean;
  /** "link" opens another screen or page; "button" acts in place (default "link"). */
  role?: "link" | "button";
  disabled?: boolean;
  testID?: string;
};
/** Settings/menu row, 56 pt min height; rows grow with text size (no fixed heights). */
export function ListRow({ label, meta, onPress, icon, chevron, role = "link", disabled, testID }: ListRowProps) {
  const [focused, setFocused] = useState(false);
  const showChevron = chevron ?? role === "link";
  const fg = disabled ? c.disabledText : c.text;
  return (
    <Pressable
      testID={testID}
      accessibilityRole={role}
      accessibilityLabel={meta ? `${label}, ${meta}` : label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      {({ pressed }) => (
        <View style={{ minHeight: hit.row, paddingHorizontal: 16, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 12, borderRadius: r.md, backgroundColor: disabled ? c.disabledBg : pressed ? c.surface2 : "transparent" }}>
          {icon ? <GlassIcon name={icon} size={22} color={fg} /> : null}
          <View style={{ flex: 1, gap: 2 }}>
            <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.textLg, { color: fg }]}>{label}</Text>
            {meta ? <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.meta, { color: c.textMuted }]}>{meta}</Text> : null}
          </View>
          {showChevron ? <GlassIcon name="chevronRight" size={18} color={c.textMuted} /> : null}
          {focused ? <View pointerEvents="none" style={focusRingOverlay(r.md)} /> : null}
        </View>
      )}
    </Pressable>
  );
}
