import AsyncStorage from "@react-native-async-storage/async-storage";
import type { SyncStorage } from "../core/types";
import { DEVICE_KEY, STATE_KEY_V1 } from "../core/device";

/** Preloaded keys: device state v2, v1 (read once for migration, then removed) and the old pre-v1 keys. */
const KEYS = [DEVICE_KEY, STATE_KEY_V1, "r12_unlocked", "r12_progress", "r12_last"];

/**
 * The core is synchronous (it was written for localStorage). AsyncStorage is async, so we read the known keys once at
 * start-up into memory and hand the core a sync adapter that writes through. A rejected write is reported through
 * `onWriteError` (the store then flips to non-persistent and raises the save-failed notice, AC-56); the app keeps working from memory.
 */
export async function openStorage(onWriteError?: (e: unknown) => void): Promise<SyncStorage> {
  const cache = new Map<string, string>();
  let readOk = true;
  try {
    const pairs = await AsyncStorage.multiGet(KEYS);
    for (const [k, v] of pairs) if (v !== null) cache.set(k, v);
  } catch {
    readOk = false;
  }
  return {
    getItem(k) {
      if (!readOk) throw new Error("storage unavailable");
      return cache.has(k) ? (cache.get(k) as string) : null;
    },
    setItem(k, v) {
      cache.set(k, v);
      AsyncStorage.setItem(k, v).catch((e) => { try { onWriteError?.(e); } catch { /* ignore */ } });
    },
    removeItem(k) {
      cache.delete(k);
      AsyncStorage.removeItem(k).catch((e) => { try { onWriteError?.(e); } catch { /* ignore */ } });
    },
  };
}
