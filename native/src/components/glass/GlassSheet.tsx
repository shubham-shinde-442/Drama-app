import React, { useEffect, useRef } from "react";
import { AccessibilityInfo, Animated, Modal, findNodeHandle, PanResponder, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ta } from "../../data/copyAuth";
import { MIN_TOUCH, motion, motionDuration, radius as R, space } from "../../theme/glass";
import { GlassSurface, LIQUID } from "./GlassSurface";
import { GlassText } from "./GlassText";
import { useGlassA11y } from "./a11y";
import { haptic } from "./haptics";
import { scheduleSheetFocus } from "./sheetFocus";

export type GlassSheetProps = {
  visible: boolean; onClose: () => void;
  /** Heading, announced as a header. Also names the sheet. */
  title?: string;
  children: React.ReactNode;
  /** Max height as a fraction of the window (default 0.85). Content scrolls, never clips (Dynamic Type). */
  maxHeightRatio?: number;
};
/** Modal bottom sheet. Close: backdrop tap, drag the handle down, handle button, or VoiceOver escape (two-finger Z). */
export function GlassSheet({ visible, onClose, title, children, maxHeightRatio = 0.85 }: GlassSheetProps) {
  const { reduceMotion } = useGlassA11y();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const y = useRef(new Animated.Value(height)).current;
  const dragged = useRef(0);
  useEffect(() => {
    Animated.timing(y, { toValue: visible ? 0 : height, duration: motionDuration(motion.base, reduceMotion), useNativeDriver: true }).start();
    if (visible) haptic("light");
  }, [visible, height, reduceMotion, y]);
  // VoiceOver lands on the title, not the Close handle (NQ-16). Without a title the sheet itself is announced by its label.
  const titleRef = useRef<any>(null);
  useEffect(() => scheduleSheetFocus(visible && !!title, () => {
    const h = titleRef.current ? findNodeHandle(titleRef.current) : null;
    if (h) AccessibilityInfo.setAccessibilityFocus(h);
  }), [visible, title]);
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 4,
    onPanResponderMove: (_, g) => { dragged.current = Math.max(0, g.dy); y.setValue(dragged.current); },
    onPanResponderRelease: (_, g) => {
      if (g.dy > 100 || g.vy > 1) onClose();
      else Animated.timing(y, { toValue: 0, duration: motionDuration(motion.fast, reduceMotion), useNativeDriver: true }).start();
    },
  })).current;
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={StyleSheet.absoluteFill}>
        {/* backdrop is not a control for assistive tech: the handle button closes */}
        <Pressable accessible={false} importantForAccessibility="no" style={[StyleSheet.absoluteFill, { backgroundColor: LIQUID ? "rgba(0,0,0,0.3)" : "rgba(0,0,0,0.5)" }]} onPress={onClose} />
        <Animated.View
          accessibilityViewIsModal
          onAccessibilityEscape={onClose}
          accessibilityLabel={title}
          style={{ position: "absolute", left: LIQUID ? space[2] : 0, right: LIQUID ? space[2] : 0, bottom: LIQUID ? Math.max(insets.bottom, space[2]) : 0, maxHeight: height * maxHeightRatio, transform: [{ translateY: y }] }}
        >
          <GlassSurface tint="dark" elevation={3} radius={R.sheet} style={LIQUID ? undefined : { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }} contentStyle={{ paddingBottom: LIQUID ? space[4] : insets.bottom + space[4] }}>
            <View {...pan.panHandlers}>
              <Pressable accessibilityRole="button" accessibilityLabel={ta("a11y_close")} onPress={onClose} style={{ minHeight: MIN_TOUCH, alignItems: "center", justifyContent: "center" }}>
                <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.7)" }} />
              </Pressable>
            </View>
            {title ? <View ref={titleRef} collapsable={false} accessible accessibilityRole="header" style={{ paddingHorizontal: space[5], paddingBottom: space[3] }}><GlassText variant="title2">{title}</GlassText></View> : null}
            <ScrollView bounces={false} contentContainerStyle={{ paddingHorizontal: space[5] }}>{children}</ScrollView>
          </GlassSurface>
        </Animated.View>
      </View>
    </Modal>
  );
}
