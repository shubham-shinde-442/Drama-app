// Tiny observable store around device state v2 (device.js, key r12:v2). Storage is injected; blocked/failing storage degrades to memory.
// Methods delegate to the pure deviceActions; screens read one series through seriesView(store.get(), seriesId).
import { loadDevice, saveDevice, sanitizeDevice } from "./device.js";
import * as A from "./deviceActions.js";
import { isWeeklyActive } from "./entitlements.js";

/** createStore({ getStorage, now }) -> store. `now` is a function returning epoch ms. */
export function createStore({ getStorage, now = () => Date.now() }) {
  // A newer app's state (stored v > 2) loads as defaults with persistent=false: nothing is written and the storage notice shows.
  const loaded = loadDevice(getStorage, now());
  let state = loaded.state, persistent = loaded.persistent, noticePending = !persistent, noticeTaken = false;
  const subs = new Set();

  const failWrites = () => { persistent = false; if (!noticeTaken) noticePending = true; };
  function commit(next) {
    state = sanitizeDevice(next, now());
    if (persistent && !saveDevice(getStorage, state)) failWrites();
    for (const f of [...subs]) { try { f(state); } catch { /* a bad subscriber must not break state */ } }
  }
  const act = (fn) => store.update(fn);
  const store = {
    get: () => state,
    update(fn) { let next; try { next = fn(state); } catch { return state; } commit(next); return state; },
    subscribe(f) { subs.add(f); return () => subs.delete(f); },
    isPersistent: () => persistent,
    /** true once per session when progress cannot be saved (show "Progress can't be saved in this browser."). */
    takeStorageNotice() { if (noticePending && !noticeTaken) { noticeTaken = true; noticePending = false; return true; } return false; },
    isWeeklyActive: () => isWeeklyActive({ weeklyUntil: state.weeklyUntil }, now()),
    recordPlayed: (seriesId, n, position, duration) => act((s) => A.recordPlayed(s, seriesId, n, position, duration, now())),
    markEnded: (seriesId, n, duration) => act((s) => A.markEnded(s, seriesId, n, duration, now())),
    toggleLike: (seriesId, n) => act((s) => A.toggleLike(s, seriesId, n, now())),
    toggleMyList: (seriesId) => act((s) => A.toggleMyList(s, seriesId)),
    setSetting: (key, value) => act((s) => A.setSetting(s, key, value)),
    grantWeekly: () => act((s) => A.grantWeekly(s, now())),
    grantEpisode: (seriesId, n) => act((s) => A.grantEpisode(s, seriesId, n, now())),
    /** D-reset (free mode): progress, history, reminders, settings...; entitlements kept (ADR-008). */
    resetDevice: (opts) => act((s) => A.resetDevice(s, opts)),
    /** RT-11: the explicit "also clear my likes and My List" option of Reset. Nothing else changes. */
    clearLikesAndList: () => act((s) => (s.likes.length || s.myList.length ? { ...s, likes: [], myList: [] } : s)),
    /** AC-34, money on only: resetDevice plus the demo pass and coin unlocks (resetDevice keeps entitlements). */
    resetDemo: () => act((s) => ({ ...A.resetDevice(s), weeklyUntil: 0, series: {} })),
    migrated: loaded.migrated,
  };
  return store;
}
