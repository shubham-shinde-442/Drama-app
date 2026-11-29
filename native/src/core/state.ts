// Versioned app state `r12:v1` and validation. Pure apart from the injected storage.
// No v0 (localStorage key) migration: the native app never had v0 keys.
import type { AppState, SyncStorage } from "./types";
import { defaultEntitlements, WEEK_MS } from "./entitlements";

export const STATE_KEY = "r12:v1";

export const defaultState = (): AppState => ({
  v: 1, last: null, progress: {}, entitlements: defaultEntitlements(),
  settings: { muted: false, captions: true }, noticeShown: { storage: false },
  likes: [], myList: false,
});

const MAX_ITEMS = 1000;
const MAX_SCAN = MAX_ITEMS * 5; // RT-14: keys looked at per map before giving up (valid integer keys enumerate first)
/** RT-14: a stored value longer than this is junk (a full legit state is ~40k chars) and is not parsed. */
export const MAX_STATE_CHARS = 256 * 1024;
const isObj = (x: unknown): x is Record<string, any> => x !== null && typeof x === "object" && !Array.isArray(x);
const posInt = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1;
const bool = (v: unknown, d: boolean): boolean => (typeof v === "boolean" ? v : d);

export function sanitizeProgress(p: unknown): Record<string, number> {
  const out: Record<string, number> = {};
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

export function sanitizeLikes(v: unknown): number[] {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.slice(0, MAX_ITEMS * 4).filter(posInt))].sort((a, b) => a - b).slice(0, MAX_ITEMS);
}

/** Any value -> a valid v1 state. Never throws. Unknown/missing version -> defaults. */
export function sanitizeState(raw: unknown, now: number): AppState {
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

function resolveStorage(getStorage: unknown): SyncStorage | null {
  try {
    const s = (typeof getStorage === "function" ? getStorage() : getStorage) as SyncStorage | null | undefined;
    return s && typeof s.getItem === "function" ? s : null;
  } catch { return null; }
}
const read = (s: SyncStorage, k: string): string | null | undefined => { try { return s.getItem(k); } catch { return undefined; } }; // undefined = storage failed
const parse = (txt: string | null): unknown => { try { return JSON.parse(txt as string); } catch { return undefined; } };

/**
 * -> { state, persistent }. getStorage may be a Storage or a function returning one (it may throw).
 * persistent=false when storage is missing/blocked (state then lives in memory only).
 */
export function loadState(getStorage: unknown, now: number): { state: AppState; persistent: boolean } {
  const s = resolveStorage(getStorage);
  if (!s) return { state: defaultState(), persistent: false };
  const txt = read(s, STATE_KEY);
  if (txt === undefined) return { state: defaultState(), persistent: false };
  if (txt !== null) {
    const parsed = typeof txt === "string" && txt.length <= MAX_STATE_CHARS ? parse(txt) : undefined; // RT-14: oversized -> defaults
    return { state: sanitizeState(parsed, now), persistent: true };
  }
  return { state: defaultState(), persistent: true };
}

/** true if written. Never throws. */
export function saveState(getStorage: unknown, state: AppState): boolean {
  const s = resolveStorage(getStorage);
  if (!s || typeof s.setItem !== "function") return false;
  try { s.setItem(STATE_KEY, JSON.stringify(state)); return true; } catch { return false; }
}

/**
 * AC-34: clear pass, coin unlocks, progress and last. Settings are kept.
 * DECISION: likes and myList are kept too. They are the viewer's preferences, not demo data (no money involved).
 */
export function resetDemo(state: AppState): AppState {
  const d = defaultState();
  return { ...state, last: null, progress: d.progress, entitlements: d.entitlements };
}
export function setSetting(state: AppState, key: string, value: unknown): AppState {
  if (!(key in state.settings) || typeof value !== "boolean") return state;
  return { ...state, settings: { ...state.settings, [key]: value as boolean } };
}
export const markNoticeShown = (state: AppState, key: string): AppState => ({ ...state, noticeShown: { ...state.noticeShown, [key]: true } });
export function setLike(state: AppState, n: unknown, on: unknown): AppState {
  if (!posInt(n) || typeof on !== "boolean") return state;
  const has = state.likes.includes(n);
  if (on === has) return state;
  return { ...state, likes: sanitizeLikes(on ? [...state.likes, n] : state.likes.filter((x) => x !== n)) };
}
export const toggleMyList = (state: AppState): AppState => ({ ...state, myList: !state.myList });
/** RT-11: the explicit "also clear my likes and My List" option of Reset. Progress, settings and unlocks are untouched. */
export const clearLikesAndList = (state: AppState): AppState => ({ ...state, likes: [], myList: false });
/**
 * The Reset confirm, as one transition (one commit). money on: resetDemo. Off: progress and last only (same as homeView.resetProgressOnly,
 * unlocks kept). Likes and My List are cleared only when the viewer ticked the box (RT-11, unchecked by default).
 */
export function applyReset(state: AppState, opts: { money: boolean; clearLikes: boolean }): AppState {
  const base = opts.money ? resetDemo(state) : { ...state, last: null, progress: {} };
  return opts.clearLikes === true ? clearLikesAndList(base) : base;
}
