// Tiny observable store around state.js. Storage is injected; blocked/failing storage degrades to memory.
import { loadState, saveState, sanitizeState, resetDemo as resetState, toggleLike, toggleMyList, clearLikesAndList } from "./state.js";
import { grantWeekly, grantEpisode, isWeeklyActive } from "./entitlements.js";

/** createStore({ getStorage, now }) -> store. `now` is a function returning epoch ms. */
export function createStore({ getStorage, now = () => Date.now() }) {
  const loaded = loadState(getStorage, now());
  let state = loaded.state, persistent = loaded.persistent, noticePending = !persistent, noticeTaken = false;
  const subs = new Set();

  const failWrites = () => { persistent = false; if (!noticeTaken) noticePending = true; };
  function commit(next) {
    state = sanitizeState(next, now());
    if (persistent && !saveState(getStorage, state)) failWrites();
    for (const f of [...subs]) { try { f(state); } catch { /* a bad subscriber must not break state */ } }
  }
  return {
    get: () => state,
    update(fn) { let next; try { next = fn(state); } catch { return state; } commit(next); return state; },
    subscribe(f) { subs.add(f); return () => subs.delete(f); },
    isPersistent: () => persistent,
    /** true once per session when progress cannot be saved (show "Progress can't be saved in this browser."). */
    takeStorageNotice() { if (noticePending && !noticeTaken) { noticeTaken = true; noticePending = false; return true; } return false; },
    entitlements: () => state.entitlements,
    isWeeklyActive: () => isWeeklyActive(state.entitlements, now()),
    grantWeekly() { return this.update((s) => ({ ...s, entitlements: grantWeekly(s.entitlements, now()) })); },
    grantEpisode(n) { return this.update((s) => ({ ...s, entitlements: grantEpisode(s.entitlements, n) })); },
    toggleLike(n) { return this.update((s) => toggleLike(s, n)); },
    toggleMyList() { return this.update(toggleMyList); },
    clearLikesAndList() { return this.update(clearLikesAndList); },
    resetDemo() { return this.update(resetState); },
    migrated: loaded.migrated,
  };
}
