// Tiny observable store around device state v2 (device.ts, ADR-010 decision 1). Storage is injected; blocked/failing storage
// degrades to memory. A stored state from a newer app (v > 2) is never written over (loadDevice: persistent=false).
import { loadDevice, saveDevice, sanitizeDevice, seriesView, type DeviceState } from "./device";
import { grantWeekly, grantEpisode } from "./deviceActions";
import { isWeeklyActive } from "./entitlements";

/** createStore({ getStorage, now }) -> store. `now` is a function returning epoch ms. */
export function createStore({ getStorage, now = () => Date.now() }: { getStorage: unknown; now?: () => number }) {
  const loaded = loadDevice(getStorage, now());
  let state = loaded.state, persistent = loaded.persistent, noticePending = !persistent, noticeTaken = false;
  const subs = new Set<(s: DeviceState) => void>();

  const failWrites = () => { persistent = false; if (!noticeTaken) noticePending = true; };
  function commit(next: unknown) {
    state = sanitizeDevice(next, now());
    if (persistent && !saveDevice(getStorage, state)) failWrites();
    for (const f of [...subs]) { try { f(state); } catch { /* a bad subscriber must not break state */ } }
  }
  return {
    get: () => state,
    update(fn: (s: DeviceState) => DeviceState) { let next: DeviceState; try { next = fn(state); } catch (e) { console.error("store.update:", e); return state; } if (next === state) return state; commit(next); return state; },
    subscribe(f: (s: DeviceState) => void) { subs.add(f); return () => subs.delete(f); },
    isPersistent: () => persistent,
    /** true when the stored state came from a newer app version: kept untouched, this session runs from memory. */
    isNewer: () => loaded.newer,
    /** Called by the storage adapter when an async write was rejected: stop claiming persistence and raise the one-time notice. */
    markWriteFailed() { failWrites(); for (const f of [...subs]) { try { f(state); } catch { /* ignore */ } } },
    /** true once per session when progress cannot be saved (show the storage-blocked toast). */
    takeStorageNotice() { if (noticePending && !noticeTaken) { noticeTaken = true; noticePending = false; return true; } return false; },
    /** One series' entitlements ({weeklyUntil, episodes}) for nav/flow code. */
    entitlements: (seriesId: string) => seriesView(state, seriesId).entitlements,
    isWeeklyActive: () => isWeeklyActive({ weeklyUntil: state.weeklyUntil }, now()),
    grantWeekly() { return this.update((s) => grantWeekly(s, now())); },
    grantEpisode(seriesId: string, n: number) { return this.update((s) => grantEpisode(s, seriesId, n, now())); },
  };
}
