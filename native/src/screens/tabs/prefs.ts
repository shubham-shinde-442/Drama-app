import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { setHapticsEnabled } from "../../components/glass/haptics";
import { useApp } from "../../state/AppContext";
import { defaultUiPrefs, parseUiPrefs, serializeUiPrefs, UI_PREFS_KEY, type UiPrefs } from "./logic";

// Tiny shared store for UI-only prefs (haptics, auto-hide player controls). Persisted under r12:ui; failures fall back to memory.
// The haptics flag is mirrored into the glass haptic() helper so it is ONE global switch.
// W2-41: both prefs stay at their defaults with no Settings row (hidden). "Play next automatically" is no longer a UI pref:
// it is the device setting `settings.autoplayNext` (spec 2.19). `prefs.autoAdvance` is kept only as a read-only mirror of it
// for the old Player until W2-36 reads settings.autoplayNext directly.

/** The prefs that are still stored here. */
export type StoredPref = Exclude<keyof UiPrefs, "autoAdvance">;
export const STORED_PREFS: readonly StoredPref[] = ["haptics", "autoHideControls"];
export const isStoredPref = (k: unknown): k is StoredPref => (STORED_PREFS as readonly unknown[]).includes(k);
/** The prefs a screen sees: stored ones + autoAdvance mirrored from settings.autoplayNext. Pure. */
export const withAutoplay = (stored: UiPrefs, autoplayNext: boolean): UiPrefs => ({ ...stored, autoAdvance: autoplayNext });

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

export function useUiPrefs(): { prefs: UiPrefs; setPref: (key: StoredPref, on: boolean) => void; setHaptics: (on: boolean) => void } {
  useEffect(load, []);
  const stored = useSyncExternalStore(subscribe, snapshot, snapshot);
  const autoplayNext = useApp().state.settings.autoplayNext;
  const prefs = useMemo(() => withAutoplay(stored, autoplayNext), [stored, autoplayNext]);
  const setPref = useCallback((key: StoredPref, on: boolean) => {
    if (!isStoredPref(key)) return;
    current = { ...current, [key]: on };
    emit();
    AsyncStorage.setItem(UI_PREFS_KEY, serializeUiPrefs(current)).catch(() => {});
  }, []);
  const setHaptics = useCallback((on: boolean) => setPref("haptics", on), [setPref]);
  return { prefs, setPref, setHaptics };
}
