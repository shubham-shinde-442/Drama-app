import React from "react";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { MIN_TOUCH, radius as R, space, tagSpec, type GlassIconName, type TagKind } from "../../theme/glass";
import { GlassIcon } from "./GlassIcon";
import { GlassSurface } from "./GlassSurface";
import { GlassText } from "./GlassText";
import { haptic } from "./haptics";

export type GlassChipProps = {
  label: string; icon?: GlassIconName;
  /** Text/icon colour; must pass 4.5:1 on dark glass (tag colours do). Default white. */
  color?: string;
  onPress?: () => void; selected?: boolean; style?: StyleProp<ViewStyle>;
};
/** Pill with text (+ optional icon). Pressable chips grow to a 44 pt target; static ones are sized by content. */
export function GlassChip({ label, icon, color = "#ffffff", onPress, selected, style }: GlassChipProps) {
  const body = (
    <GlassSurface tint="dark" radius={R.pill} elevation={0} blur={false} contentStyle={{ flexDirection: "row", alignItems: "center", gap: space[1], paddingHorizontal: space[3], paddingVertical: space[1] + 2, minHeight: onPress ? MIN_TOUCH : 28 }}>
      {icon ? <GlassIcon name={icon} size={14} color={color} strokeWidth={2.2} /> : null}
      <GlassText variant="caption" color={color} style={{ fontWeight: "700", flexShrink: 1 }}>{label}</GlassText>
    </GlassSurface>
  );
  if (!onPress) return <View style={[{ alignSelf: "flex-start" }, style]} accessible accessibilityLabel={label}>{body}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: !!selected }} onPress={() => { haptic("selection"); onPress(); }} style={[{ alignSelf: "flex-start" }, style]}>
      {body}
    </Pressable>
  );
}
/** Status tag: always word + icon + colour. */
export function GlassTag({ kind, style }: { kind: TagKind; style?: StyleProp<ViewStyle> }) {
  const s = tagSpec(kind);
  return <GlassChip label={s.label} icon={s.icon} color={s.color} style={style} />;
}
