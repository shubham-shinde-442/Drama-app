import { Platform } from "react-native";
import * as Haptics from "expo-haptics";

export type HapticKind = "light" | "medium" | "selection" | "success" | "warning" | "error";
// ONE global switch (Settings > Haptic feedback). prefs.ts writes it; every caller goes through haptic(), so no screen needs to gate.
let globalEnabled = true;
export const setHapticsEnabled = (on: boolean): void => { globalEnabled = !!on; };
export const getHapticsEnabled = (): boolean => globalEnabled;

/** Fire-and-forget; never throws; iOS only. `enabled` lets a caller opt out of one call; it can never override the global switch. Rules: GLASS.md "Motion and haptics". */
export function haptic(kind: HapticKind, enabled = true): void {
  if (!globalEnabled || !enabled || Platform.OS !== "ios") return;
  try {
    let p: Promise<void>;
    switch (kind) {
      case "light": p = Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); break;
      case "medium": p = Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); break;
      case "selection": p = Haptics.selectionAsync(); break;
      case "success": p = Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); break;
      case "warning": p = Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); break;
      case "error": p = Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error); break;
    }
    p.catch(() => {});
  } catch { /* haptics unavailable */ }
}
