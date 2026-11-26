import { useCallback, useEffect, useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { setHapticsEnabled } from "../../components/glass/haptics";
import { defaultUiPrefs, parseUiPrefs, serializeUiPrefs, UI_PREFS_KEY, type UiPrefs } from "./logic";

// Tiny shared store for UI-only prefs (haptics, player toggles). Persisted under r12:ui; failures fall back to memory.
// The haptics flag is mirrored into the glass haptic() helper so it is ONE global switch.
let current: UiPrefs = { ...defaultUiPrefs };
let loaded = false;
const subs = new Set<() => void>();
const emit = () => { setHapticsEnabled(current.haptics); subs.forEach((f) => f()); };

function load() {
  if (loaded) return;
  loaded = true;
  AsyncStorage.getItem(UI_PREFS_KEY).then((raw) => { current = parseUiPrefs(raw); emit(); }).catch(() => {});
}
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const snapshot = () => current;

export function useUiPrefs(): { prefs: UiPrefs; setPref: (key: keyof UiPrefs, on: boolean) => void; setHaptics: (on: boolean) => void } {
  useEffect(load, []);
  const prefs = useSyncExternalStore(subscribe, snapshot, snapshot);
  const setPref = useCallback((key: keyof UiPrefs, on: boolean) => {
    current = { ...current, [key]: on };
    emit();
    AsyncStorage.setItem(UI_PREFS_KEY, serializeUiPrefs(current)).catch(() => {});
  }, []);
  const setHaptics = useCallback((on: boolean) => setPref("haptics", on), [setPref]);
  return { prefs, setPref, setHaptics };
}
