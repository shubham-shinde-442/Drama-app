jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(() => Promise.resolve()), selectionAsync: jest.fn(() => Promise.resolve()), notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: "l", Medium: "m" }, NotificationFeedbackType: { Success: "s", Warning: "w", Error: "e" },
}));
import * as Haptics from "expo-haptics";
import { haptic, setHapticsEnabled, getHapticsEnabled } from "../components/glass/haptics";

beforeEach(() => { jest.clearAllMocks(); setHapticsEnabled(true); });
test("one global switch: off silences every kind, even when a caller says enabled", () => {
  setHapticsEnabled(false);
  (["light", "medium", "selection", "success", "warning", "error"] as const).forEach((k) => haptic(k, true));
  expect(Haptics.impactAsync).not.toHaveBeenCalled(); expect(Haptics.selectionAsync).not.toHaveBeenCalled(); expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  expect(getHapticsEnabled()).toBe(false);
});
test("on: fires; a caller can still opt out", () => {
  haptic("selection"); expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  haptic("selection", false); expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
});
