import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { c, r, sp } from "../theme/tokens";
import { MAX_FONT_MULTIPLIER, MIN_TOUCH, type as typeScale } from "../theme/glass";

/** Toast state (W2-06): a plain message, or a message with one action button such as "Undo". */
export interface ToastState { text: string; actionLabel?: string; onAction?: () => void }
/** Plain toasts stay 5 s (never shorter, AC-43); a toast with an action stays 8 s (spec shared rules). */
export const TOAST_MS = 5000;
export const TOAST_ACTION_MS = 8000;
/** True when the toast shows an action button (both a label and a handler). */
export const hasToastAction = (s: ToastState | null | undefined): boolean => !!s && !!s.actionLabel && typeof s.onAction === "function";
/** How long this toast stays on screen. */
export const toastMs = (s: ToastState | null | undefined): number => (hasToastAction(s) ? TOAST_ACTION_MS : TOAST_MS);

export function Toast({ toast, onDismiss }: { toast: ToastState | null; onDismiss?: () => void }) {
  // Persistent live region: always rendered, content swapped (AC-43). Only the action button takes touches.
  const action = hasToastAction(toast);
  return (
    <View pointerEvents="box-none" style={styles.toastWrap} accessibilityLiveRegion="polite">
      {toast && toast.text ? (
        <View pointerEvents={action ? "auto" : "none"} style={styles.toast}>
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={styles.toastText}>{toast.text}</Text>
          {action ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={toast.actionLabel}
              onPress={() => { toast.onAction?.(); onDismiss?.(); }}
              style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
            >
              <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={styles.actionText}>{toast.actionLabel}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Top, below the player's header chrome, so it never covers the bottom controls or the tab bar (web C-UX-5, spec toasts).
  toastWrap: { position: "absolute", left: sp[4], right: sp[4], top: 150, alignItems: "center", zIndex: 20 },
  toast: { backgroundColor: c.toastBg, paddingHorizontal: sp[4], paddingVertical: sp[2], borderRadius: r.md, flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", columnGap: sp[3] },
  toastText: { ...typeScale.text, color: c.toastText, textAlign: "center", paddingVertical: sp[1], flexShrink: 1 },
  action: { minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, paddingHorizontal: sp[2], alignItems: "center", justifyContent: "center", borderRadius: r.sm },
  actionPressed: { backgroundColor: "rgba(0,0,0,0.08)" },
  actionText: { ...typeScale.tag, fontSize: 15, lineHeight: 20, color: c.toastText, textDecorationLine: "underline" },
});
