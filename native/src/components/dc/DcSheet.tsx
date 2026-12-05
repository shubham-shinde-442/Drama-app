import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Pressable, Text, View, findNodeHandle } from "react-native";
import { t } from "../../data/copy";
import { GlassIcon } from "../glass/GlassIcon";
import { GlassSheet } from "../glass/GlassSheet";
import { scheduleSheetFocus } from "../glass/sheetFocus";
import { MAX_FONT_MULTIPLIER, MIN_TOUCH, type as typeScale } from "../../theme/glass";
import { c, r } from "../../theme/tokens";
import { focusRingOverlay } from "./logic";

export type DcSheetProps = {
  visible: boolean;
  onClose: () => void;
  /** Sheet title (caller's copy). Focus moves here on open. */
  title: string;
  children: React.ReactNode;
  /** The control that opened the sheet; focus returns to it on close. */
  returnFocusRef?: React.RefObject<any>;
  maxHeightRatio?: number;
};
const focusNode = (node: any) => {
  const h = node ? findNodeHandle(node) : null;
  if (h) AccessibilityInfo.setAccessibilityFocus(h);
};
/**
 * Drama-pop bottom sheet on GlassSheet (modal, drag handle, swipe down / backdrop / VoiceOver escape close):
 * adds a title row with a 44 pt Close button, moves focus to the title on open and back to the opener on close.
 */
export function DcSheet({ visible, onClose, title, children, returnFocusRef, maxHeightRatio }: DcSheetProps) {
  const titleRef = useRef<any>(null);
  const [focused, setFocused] = useState(false);
  const wasVisible = useRef(visible);
  useEffect(() => scheduleSheetFocus(visible, () => focusNode(titleRef.current)), [visible]);
  useEffect(() => {
    const closed = wasVisible.current && !visible;
    wasVisible.current = visible;
    return scheduleSheetFocus(closed && !!returnFocusRef, () => focusNode(returnFocusRef?.current));
  }, [visible, returnFocusRef]);
  const closeLabel = t("close");
  return (
    <GlassSheet visible={visible} onClose={onClose} maxHeightRatio={maxHeightRatio}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingBottom: 12 }}>
        <View ref={titleRef} collapsable={false} accessible accessibilityRole="header" accessibilityLabel={title} style={{ flex: 1 }}>
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.section, { color: c.text }]}>{title}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          onPress={onClose}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        >
          {({ pressed }) => (
            <View style={{ minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, borderRadius: r.pill, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? c.disabledBg : c.surface2 }}>
              <GlassIcon name="close" size={18} color={c.text} />
              {focused ? <View pointerEvents="none" style={focusRingOverlay(r.pill)} /> : null}
            </View>
          )}
        </Pressable>
      </View>
      {children}
    </GlassSheet>
  );
}
