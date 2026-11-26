import React from "react";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { radius as R, space, type GlassIconName, type TagKind } from "../../theme/glass";
import { GlassIcon } from "./GlassIcon";
import { GlassTag } from "./GlassChip";
import { GlassText } from "./GlassText";
import { useGlassColors } from "./a11y";
import { haptic } from "./haptics";

export type GlassListRowProps = {
  title: string; subtitle?: string; icon?: GlassIconName; tag?: TagKind;
  /** Custom trailing node; default is a chevron when pressable. */
  trailing?: React.ReactNode; onPress?: () => void; disabled?: boolean; style?: StyleProp<ViewStyle>;
};
/** Row for use INSIDE a GlassSurface/GlassCard (colours come from the surface). minHeight 56, wraps with Dynamic Type. */
export function GlassListRow({ title, subtitle, icon, tag, trailing, onPress, disabled, style }: GlassListRowProps) {
  const g = useGlassColors();
  // Name = title first (label in name), then subtitle, then the tag word, so the visible text is always contained.
  const label = [title, subtitle, tag ? tag[0].toUpperCase() + tag.slice(1) : undefined].filter(Boolean).join(", ");
  const row = (pressed: boolean) => (
    <View style={[{ minHeight: 56, flexDirection: "row", alignItems: "center", gap: space[3], paddingVertical: space[3], paddingHorizontal: space[4], borderRadius: R.md, backgroundColor: pressed ? "rgba(255,255,255,0.14)" : "transparent" }, style]}>
      {icon ? <GlassIcon name={icon} size={24} color={g.textColor} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <GlassText variant="headline">{title}</GlassText>
        {subtitle ? <GlassText variant="footnote" muted>{subtitle}</GlassText> : null}
        {tag ? <GlassTag kind={tag} style={{ marginTop: space[1] }} /> : null}
      </View>
      {trailing ?? (onPress ? <GlassIcon name="chevronRight" size={20} color={g.mutedTextColor} /> : null)}
    </View>
  );
  if (!onPress) return <View accessible accessibilityLabel={label}>{row(false)}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} onPress={disabled ? undefined : () => { haptic("selection"); onPress(); }}>
      {({ pressed }) => row(pressed)}
    </Pressable>
  );
}
