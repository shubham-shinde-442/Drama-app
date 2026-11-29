// Versioned app state `r12:v1`, validation, migration from v0 keys. Pure apart from the injected storage.
import { defaultEntitlements, WEEK_MS } from "./entitlements.js";

export const STATE_KEY = "r12:v1";
const V0_KEYS = ["r12_unlocked", "r12_progress", "r12_last"];

export const defaultState = () => ({
  v: 1, last: null, progress: {}, entitlements: defaultEntitlements(),
  settings: { muted: false, captions: true }, noticeShown: { storage: false },
  likes: [], myList: false, // same shape as native (likes: liked episode numbers, myList: this series is saved)
});

const MAX_ITEMS = 1000;
const MAX_SCAN = MAX_ITEMS * 5; // RT-14: keys looked at per map before giving up (valid integer keys enumerate first)
/** RT-14: a stored value longer than this is junk (a full legit state is ~40k chars) and is not parsed. */
export const MAX_STATE_CHARS = 256 * 1024;
const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const posInt = (n) => Number.isInteger(n) && n >= 1;
const bool = (v, d) => (typeof v === "boolean" ? v : d);

export function sanitizeProgress(p) {
  const out = {};
  if (!isObj(p)) return out;
  let kept = 0, seen = 0;
  for (const k in p) { // counters, not Object.keys(out) per entry (RT-14: was quadratic)
    if (kept >= MAX_ITEMS || ++seen > MAX_SCAN) break;
    if (!Object.prototype.hasOwnProperty.call(p, k)) continue;
    const t = p[k];
    if (/^[1-9]\d*$/.test(k) && typeof t === "number" && Number.isFinite(t) && t >= 0) { out[k] = t; kept++; }
  }
  return out;
}

export function sanitizeLikes(v) {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.slice(0, MAX_ITEMS * 4).filter(posInt))].sort((a, b) => a - b).slice(0, MAX_ITEMS);
}

/** Any value -> a valid v1 state. Never throws. Unknown/missing version -> defaults. */
export function sanitizeState(raw, now) {
  const d = defaultState();
  if (!isObj(raw) || raw.v !== 1) return d;
  const ent = isObj(raw.entitlements) ? raw.entitlements : {};
  let until = typeof ent.weeklyUntil === "number" && Number.isFinite(ent.weeklyUntil) && ent.weeklyUntil > 0 ? ent.weeklyUntil : 0;
  if (Number.isFinite(now) && until > now + WEEK_MS) until = now + WEEK_MS; // cannot be further out than a fresh pass
  const eps = Array.isArray(ent.episodes) ? [...new Set(ent.episodes.slice(0, MAX_ITEMS * 4).filter(posInt))].sort((a, b) => a - b).slice(0, MAX_ITEMS) : [];
  const st = isObj(raw.settings) ? raw.settings : {};
  const nt = isObj(raw.noticeShown) ? raw.noticeShown : {};
  return {
    v: 1,
    last: posInt(raw.last) ? raw.last : null,
    progress: sanitizeProgress(raw.progress),
    entitlements: { weeklyUntil: until, episodes: eps },
    settings: { muted: bool(st.muted, d.settings.muted), captions: bool(st.captions, d.settings.captions) },
    noticeShown: { storage: bool(nt.storage, false) },
    // States saved before likes / myList existed have neither field: defaults apply, key stays r12:v1.
    likes: sanitizeLikes(raw.likes),
    myList: bool(raw.myList, false),
  };
}

function resolveStorage(getStorage) {
  try {
    const s = typeof getStorage === "function" ? getStorage() : getStorage;
    return s && typeof s.getItem === "function" ? s : null;
  } catch { return null; }
}
const read = (s, k) => { try { return s.getItem(k); } catch { return undefined; } }; // undefined = storage failed
const parse = (txt) => { try { return JSON.parse(txt); } catch { return undefined; } };

/** Build v1 state from the three v0 keys (all optional, all untrusted). */
function fromV0(s, now) {
  const get = (k) => { const t = read(s, k); return t === null || t === undefined ? undefined : parse(t); };
  const unlocked = get("r12_unlocked"), progress = get("r12_progress"), last = get("r12_last");
  const found = V0_KEYS.some((k) => { const t = read(s, k); return t !== null && t !== undefined; });
  if (!found) return null;
  const st = defaultState();
  if (unlocked === true) st.entitlements.weeklyUntil = now + WEEK_MS;
  st.progress = sanitizeProgress(progress);
  st.last = posInt(last) ? last : null;
  return st;
}

/**
 * -> { state, persistent, migrated }. getStorage may be a Storage or a function returning one (it may throw).
 * persistent=false when storage is missing/blocked (state then lives in memory only).
 */
export function loadState(getStorage, now) {
  const s = resolveStorage(getStorage);
  if (!s) return { state: defaultState(), persistent: false, migrated: false };
  const txt = read(s, STATE_KEY);
  if (txt === undefined) return { state: defaultState(), persistent: false, migrated: false };
  if (txt !== null) {
    const parsed = typeof txt === "string" && txt.length <= MAX_STATE_CHARS ? parse(txt) : undefined; // RT-14: oversized -> defaults
    return { state: sanitizeState(parsed, now), persistent: true, migrated: false };
  }
  const old = fromV0(s, now);
  if (!old) return { state: defaultState(), persistent: true, migrated: false };
  if (saveState(s, old)) for (const k of V0_KEYS) { try { s.removeItem(k); } catch { /* ignore */ } }
  return { state: old, persistent: true, migrated: true };
}

/** true if written. Never throws. */
export function saveState(getStorage, state) {
  const s = resolveStorage(getStorage);
  if (!s || typeof s.setItem !== "function") return false;
  try { s.setItem(STATE_KEY, JSON.stringify(state)); return true; } catch { return false; }
}

/** AC-34: clear pass, coin unlocks, progress and last. Settings are kept. */
export function resetDemo(state) {
  const d = defaultState();
  return { ...state, last: null, progress: d.progress, entitlements: d.entitlements };
}
export function setSetting(state, key, value) {
  if (!(key in state.settings) || typeof value !== "boolean") return state;
  return { ...state, settings: { ...state.settings, [key]: value } };
}
export const markNoticeShown = (state, key) => ({ ...state, noticeShown: { ...state.noticeShown, [key]: true } });
/** Likes and myList are viewer preferences, kept by resetDemo (same as native). Pure, immutable; invalid input returns the same state. */
export function setLike(state, n, on) {
  if (!posInt(n) || typeof on !== "boolean") return state;
  const has = state.likes.includes(n);
  if (on === has) return state;
  return { ...state, likes: sanitizeLikes(on ? [...state.likes, n] : state.likes.filter((x) => x !== n)) };
}
export const toggleLike = (state, n) => (posInt(n) ? setLike(state, n, !state.likes.includes(n)) : state);
export const toggleMyList = (state) => ({ ...state, myList: !state.myList });
/** RT-11: the explicit "also clear my likes and My List" option of Reset. Progress, settings and unlocks are untouched. */
export const clearLikesAndList = (state) => ({ ...state, likes: [], myList: false });
