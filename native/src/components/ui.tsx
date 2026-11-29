import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { c, fs, r, sp } from "../theme/tokens";
import { MAX_FONT_MULTIPLIER } from "../theme/glass";

export function Toast({ text }: { text: string }) {
  // Persistent live region: always rendered, text swapped (AC-43).
  return (
    <View pointerEvents="none" style={styles.toastWrap} accessibilityLiveRegion="polite">
      {text ? <View style={styles.toast}><Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={styles.toastText}>{text}</Text></View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Top, below the player's header chrome, so it never covers the bottom controls (web C-UX-5).
  toastWrap: { position: "absolute", left: sp[4], right: sp[4], top: 150, alignItems: "center", zIndex: 20 },
  toast: { backgroundColor: c.toastBg, paddingHorizontal: sp[4], paddingVertical: sp[3], borderRadius: r.md },
  toastText: { color: c.toastText, fontSize: fs.sm, fontWeight: "600", textAlign: "center" },
});
