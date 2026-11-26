// Tiny observable store around state.js. Storage is injected; blocked/failing storage degrades to memory.
import type { AppState } from "./types";
import { loadState, saveState, sanitizeState, resetDemo as resetState } from "./state";
import { grantWeekly, grantEpisode, isWeeklyActive } from "./entitlements";

/** createStore({ getStorage, now }) -> store. `now` is a function returning epoch ms. */
export function createStore({ getStorage, now = () => Date.now() }: { getStorage: unknown; now?: () => number }) {
  const loaded = loadState(getStorage, now());
  let state = loaded.state, persistent = loaded.persistent, noticePending = !persistent, noticeTaken = false;
  const subs = new Set<(s: AppState) => void>();

  const failWrites = () => { persistent = false; if (!noticeTaken) noticePending = true; };
  function commit(next: unknown) {
    state = sanitizeState(next, now());
    if (persistent && !saveState(getStorage, state)) failWrites();
    for (const f of [...subs]) { try { f(state); } catch { /* a bad subscriber must not break state */ } }
  }
  return {
    get: () => state,
    update(fn: (s: AppState) => AppState) { let next: AppState; try { next = fn(state); } catch (e) { console.error("store.update:", e); return state; } if (next === state) return state; commit(next); return state; },
    subscribe(f: (s: AppState) => void) { subs.add(f); return () => subs.delete(f); },
    isPersistent: () => persistent,
    /** Called by the storage adapter when an async write was rejected: stop claiming persistence and raise the one-time notice. */
    markWriteFailed() { failWrites(); for (const f of [...subs]) { try { f(state); } catch { /* ignore */ } } },
    /** true once per session when progress cannot be saved (show "Progress can't be saved in this browser."). */
    takeStorageNotice() { if (noticePending && !noticeTaken) { noticeTaken = true; noticePending = false; return true; } return false; },
    entitlements: () => state.entitlements,
    isWeeklyActive: () => isWeeklyActive(state.entitlements, now()),
    grantWeekly() { return this.update((s) => ({ ...s, entitlements: grantWeekly(s.entitlements, now()) })); },
    grantEpisode(n: number) { return this.update((s) => ({ ...s, entitlements: grantEpisode(s.entitlements, n) })); },
    resetDemo() { return this.update(resetState); },
  };
}
