import { createContext, useContext, useSyncExternalStore } from "react";
import { AccessibilityInfo, Platform } from "react-native";
import type { GlassTint } from "../../theme/glass";

export type GlassA11y = { reduceTransparency: boolean; reduceMotion: boolean; increaseContrast: boolean };
const off: GlassA11y = { reduceTransparency: false, reduceMotion: false, increaseContrast: false };

// One shared subscription for the whole app (not one listener per surface).
let current: GlassA11y = off;
const listeners = new Set<() => void>();
let started = false;
function set(patch: Partial<GlassA11y>) {
  const next = { ...current, ...patch };
  if (next.reduceTransparency === current.reduceTransparency && next.reduceMotion === current.reduceMotion && next.increaseContrast === current.increaseContrast) return;
  current = next; listeners.forEach((l) => l());
}
function start() {
  if (started) return; started = true;
  const safe = (p: Promise<boolean> | undefined, f: (v: boolean) => void) => { try { p?.then(f).catch(() => {}); } catch { /* not available */ } };
  safe(AccessibilityInfo.isReduceMotionEnabled?.(), (v) => set({ reduceMotion: v }));
  AccessibilityInfo.addEventListener?.("reduceMotionChanged", (v) => set({ reduceMotion: v }));
  if (Platform.OS === "ios") {
    safe(AccessibilityInfo.isReduceTransparencyEnabled?.(), (v) => set({ reduceTransparency: v }));
    AccessibilityInfo.addEventListener?.("reduceTransparencyChanged", (v) => set({ reduceTransparency: v }));
    // iOS "Increase Contrast" = darker system colors.
    safe(AccessibilityInfo.isDarkerSystemColorsEnabled?.(), (v) => set({ increaseContrast: v }));
    AccessibilityInfo.addEventListener?.("darkerSystemColorsChanged", (v) => set({ increaseContrast: v }));
  } else {
    safe(AccessibilityInfo.isHighTextContrastEnabled?.(), (v) => set({ increaseContrast: v }));
  }
}
const subscribe = (l: () => void) => { start(); listeners.add(l); return () => { listeners.delete(l); }; };
const snapshot = () => current;

/** Override (gallery, tests, a future in-app setting). Any field left undefined follows the system. */
export const GlassA11yOverride = createContext<Partial<GlassA11y>>({});

export function useGlassA11y(): GlassA11y {
  const sys = useSyncExternalStore(subscribe, snapshot, () => off);
  const o = useContext(GlassA11yOverride);
  return { ...sys, ...o } as GlassA11y;
}

/** Text colours for whatever surface the children sit on. Default = the app's dark background. */
export type GlassCtx = { textColor: string; mutedTextColor: string; tint: GlassTint | null; /** inside a native Liquid Glass surface: nested surfaces must stay flat (no glass on glass) */ liquid?: boolean };
export const GlassContext = createContext<GlassCtx>({ textColor: "#f3f0ee", mutedTextColor: "#b4b1bb", tint: null });
export const useGlassColors = () => useContext(GlassContext);
