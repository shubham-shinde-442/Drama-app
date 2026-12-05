// Device state v2 `r12:v2` (ADR-010 decision 1): shape, sanitizer, v1 -> v2 migration, storage. Pure apart from the injected storage.
// Twin of app/core/device.js. Pinned by shared/contract/device.cases.json. The live store still uses state.ts until W1-11.
// No v0 keys on native (the native app never had them): r12:v2 -> r12:v1 -> defaults.
import type { SyncStorage } from "./types";
import { WEEK_MS } from "./entitlements";
import { sanitizeState, MAX_STATE_CHARS } from "./state";

export const DEVICE_KEY = "r12:v2";
export const STATE_KEY_V1 = "r12:v1";
/** v1 only ever existed with this one series; v1 data moves here (parity test: catalog.series[0].id on both shipped catalogs). */
export const LEGACY_SERIES_ID = "room-12";
export const MAX_SERIES = 200;
export const MAX_HISTORY = 200;
export const MAX_REMINDERS = 200;
export const MAX_RECENT = 10;
export const MAX_QUERY = 100;
export const MAX_TIPS = 20;
export const MAX_ITEMS = 1000; // likes, myList, per-series progress / finished / unlocked
export const MAX_EPISODE = 9999;
const SCAN = 5; // RT-14: entries looked at per map / list = cap * SCAN before giving up
const SERIES_RE = /^[a-z0-9][a-z0-9_-]{0,39}$/; // same as sync SERIES_RE
const TIP_RE = /^[a-z0-9-]{1,40}$/;
const LANG_RE = /^[a-z]{2,3}(-[A-Z]{2})?$/;
const N_KEY_RE = /^[1-9]\d{0,3}$/;
export type CaptionSize = "small" | "medium" | "large";
export type Speed = 0.75 | 1 | 1.25 | 1.5;
export const CAPTION_SIZES: readonly CaptionSize[] = ["small", "medium", "large"];
export const SPEEDS: readonly Speed[] = [0.75, 1, 1.25, 1.5];

export interface SeriesDevice { last: number | null; progress: Record<string, number>; finished: number[]; unlocked: number[] }
export interface LikeRef { seriesId: string; n: number }
export interface HistoryEntry { seriesId: string; n: number; at: number; position: number; duration: number | null; finished: boolean }
export interface Reminder { seriesId: string; n: number; at: number | null; createdAt: number }
export interface DeviceSettings { captions: boolean; captionSize: CaptionSize; captionLang: string; speed: Speed; autoplayNext: boolean; muted: boolean }
export interface DeviceState {
  v: 2;
  series: Record<string, SeriesDevice>;
  weeklyUntil: number;
  likes: LikeRef[];
  myList: string[];
  history: HistoryEntry[];
  reminders: Reminder[];
  recentSearches: string[];
  settings: DeviceSettings;
  firstRunDone: boolean;
  tipsDismissed: string[];
  noticeShown: { storage: boolean };
}
/** The one-series view flow/progress/episodes/nav/sync code takes (ADR-010 1.5). */
export interface SeriesView { last: number | null; progress: Record<string, number>; entitlements: { weeklyUntil: number; episodes: number[] }; likes: number[]; myList: boolean; finished: number[] }
export interface LoadResult { state: DeviceState; persistent: boolean; migrated: boolean; newer: boolean }

export const defaultSettings = (): DeviceSettings => ({ captions: true, captionSize: "medium", captionLang: "en", speed: 1, autoplayNext: true, muted: false });
export const defaultDevice = (): DeviceState => ({
  v: 2, series: {}, weeklyUntil: 0, likes: [], myList: [], history: [], reminders: [], recentSearches: [],
  settings: defaultSettings(), firstRunDone: false, tipsDismissed: [], noticeShown: { storage: false },
});
const emptySeries = (): SeriesDevice => ({ last: null, progress: {}, finished: [], unlocked: [] });

const isObj = (x: unknown): x is Record<string, any> => x !== null && typeof x === "object" && !Array.isArray(x);
const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
const bool = (v: unknown, d: boolean): boolean => (typeof v === "boolean" ? v : d);
export const isSeriesId = (x: unknown): x is string => typeof x === "string" && SERIES_RE.test(x);
export const isEpisodeN = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= MAX_EPISODE;
const isTime = (t: unknown): t is number => Number.isSafeInteger(t) && (t as number) >= 0;
const isSec = (t: unknown): t is number => typeof t === "number" && Number.isFinite(t) && t >= 0;

function sanitizeProgressV2(p: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isObj(p)) return out;
  let kept = 0, seen = 0;
  for (const k in p) { // RT-14 scan cap: counters, not Object.keys
    if (kept >= MAX_ITEMS || ++seen > MAX_ITEMS * SCAN) break;
    if (!own(p, k)) continue;
    if (N_KEY_RE.test(k) && isSec(p[k])) { out[k] = p[k]; kept++; }
  }
  return out;
}
/** unique valid episode numbers, ascending. */
function sanitizeEpisodeList(v: unknown): number[] {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.slice(0, MAX_ITEMS * SCAN).filter(isEpisodeN))].sort((a, b) => a - b).slice(0, MAX_ITEMS);
}
function sanitizeSeriesDevice(x: unknown): SeriesDevice | null {
  if (!isObj(x)) return null;
  return { last: isEpisodeN(x.last) ? x.last : null, progress: sanitizeProgressV2(x.progress), finished: sanitizeEpisodeList(x.finished), unlocked: sanitizeEpisodeList(x.unlocked) };
}
function sanitizeSeriesMap(m: unknown): Record<string, SeriesDevice> {
  const out: Record<string, SeriesDevice> = {};
  if (!isObj(m)) return out;
  let kept = 0, seen = 0;
  for (const k in m) { // RT-14 scan cap
    if (kept >= MAX_SERIES || ++seen > MAX_SERIES * SCAN) break;
    if (!own(m, k) || !isSeriesId(k)) continue;
    const sd = sanitizeSeriesDevice(m[k]);
    if (sd) { out[k] = sd; kept++; }
  }
  return out;
}
/** Generic list: scan at most cap*SCAN items, map each through `item` (null = drop), dedupe by `key` (first wins = newest), cap. */
function sanitizeList<T>(v: unknown, cap: number, item: (x: unknown) => T | null, key: (x: T) => string): T[] {
  if (!Array.isArray(v)) return [];
  const out: T[] = [], seen = new Set<string>();
  const n = Math.min(v.length, cap * SCAN);
  for (let i = 0; i < n && out.length < cap; i++) {
    const x = item(v[i]);
    if (x === null) continue;
    const id = key(x);
    if (seen.has(id)) continue;
    seen.add(id); out.push(x);
  }
  return out;
}
const pairKey = (x: { seriesId: string; n: number }) => `${x.seriesId}/${x.n}`;
const likeItem = (x: unknown): LikeRef | null => (isObj(x) && isSeriesId(x.seriesId) && isEpisodeN(x.n) ? { seriesId: x.seriesId, n: x.n } : null);
const listItem = (x: unknown): string | null => (isSeriesId(x) ? x : null);
const historyItem = (x: unknown): HistoryEntry | null => {
  if (!isObj(x) || !isSeriesId(x.seriesId) || !isEpisodeN(x.n) || !isTime(x.at) || !isSec(x.position)) return null;
  return { seriesId: x.seriesId, n: x.n, at: x.at, position: x.position, duration: isSec(x.duration) ? x.duration : null, finished: x.finished === true };
};
const reminderItem = (x: unknown): Reminder | null => {
  if (!isObj(x) || !isSeriesId(x.seriesId) || !isEpisodeN(x.n) || !(x.at === null || isTime(x.at)) || !isTime(x.createdAt)) return null;
  return { seriesId: x.seriesId, n: x.n, at: x.at, createdAt: x.createdAt };
};
const searchItem = (x: unknown): string | null => {
  if (typeof x !== "string" || x.length > MAX_QUERY * 4) return null;
  const q = x.trim();
  return q.length >= 1 && q.length <= MAX_QUERY ? q : null;
};
const tipItem = (x: unknown): string | null => (typeof x === "string" && TIP_RE.test(x) ? x : null);

function sanitizeSettings(st: unknown): DeviceSettings {
  const d = defaultSettings();
  if (!isObj(st)) return d;
  return {
    captions: bool(st.captions, d.captions),
    captionSize: CAPTION_SIZES.includes(st.captionSize) ? st.captionSize : d.captionSize,
    captionLang: typeof st.captionLang === "string" && LANG_RE.test(st.captionLang) ? st.captionLang : d.captionLang,
    speed: SPEEDS.includes(st.speed) ? st.speed : d.speed,
    autoplayNext: bool(st.autoplayNext, d.autoplayNext),
    muted: bool(st.muted, d.muted),
  };
}
function sanitizeWeekly(w: unknown, now: number): number {
  let until = typeof w === "number" && Number.isFinite(w) && w > 0 ? w : 0;
  if (Number.isFinite(now) && until > now + WEEK_MS) until = now + WEEK_MS; // same clamp as v1
  return until;
}

/** Any value -> a valid v2 state. Never throws. Each top-level key falls back on its own; unknown fields are dropped. */
export function sanitizeDevice(raw: unknown, now: number): DeviceState {
  if (!isObj(raw) || raw.v !== 2) return defaultDevice();
  const nt = isObj(raw.noticeShown) ? raw.noticeShown : {};
  return {
    v: 2,
    series: sanitizeSeriesMap(raw.series),
    weeklyUntil: sanitizeWeekly(raw.weeklyUntil, now),
    likes: sanitizeList(raw.likes, MAX_ITEMS, likeItem, pairKey),
    myList: sanitizeList(raw.myList, MAX_ITEMS, listItem, (x) => x),
    history: sanitizeList(raw.history, MAX_HISTORY, historyItem, pairKey),
    reminders: sanitizeList(raw.reminders, MAX_REMINDERS, reminderItem, pairKey),
    recentSearches: sanitizeList(raw.recentSearches, MAX_RECENT, searchItem, (q) => q.toLowerCase()),
    settings: sanitizeSettings(raw.settings),
    firstRunDone: bool(raw.firstRunDone, false),
    tipsDismissed: sanitizeList(raw.tipsDismissed, MAX_TIPS, tipItem, (x) => x),
    noticeShown: { storage: bool(nt.storage, false) },
  };
}

/** v1 (untrusted; sanitized with the v1 sanitizeState first) -> v2. All per-series data belongs to LEGACY_SERIES_ID. */
export function migrateV1(v1: unknown, now: number): DeviceState {
  const o = sanitizeState(v1, now);
  const sd: SeriesDevice = { last: o.last, progress: o.progress, finished: [], unlocked: o.entitlements.episodes };
  return sanitizeDevice({
    v: 2,
    series: isEmptySeries(sd) ? {} : { [LEGACY_SERIES_ID]: sd }, // nothing per-series stored -> no empty entry
    weeklyUntil: o.entitlements.weeklyUntil,
    likes: [...o.likes].sort((a, b) => b - a).map((n) => ({ seriesId: LEGACY_SERIES_ID, n })), // v1 has no times: descending n
    myList: o.myList ? [LEGACY_SERIES_ID] : [],
    settings: { ...defaultSettings(), muted: o.settings.muted, captions: o.settings.captions },
    firstRunDone: true, // a v1 viewer is not on first launch
    noticeShown: o.noticeShown,
  }, now);
}

function resolveStorage(getStorage: unknown): SyncStorage | null {
  try {
    const s = (typeof getStorage === "function" ? getStorage() : getStorage) as SyncStorage | null | undefined;
    return s && typeof s.getItem === "function" ? s : null;
  } catch { return null; }
}
const read = (s: SyncStorage, k: string): string | null | undefined => { try { return s.getItem(k); } catch { return undefined; } }; // undefined = storage failed
const parse = (txt: unknown): unknown => { try { return typeof txt === "string" && txt.length <= MAX_STATE_CHARS ? JSON.parse(txt) : undefined; } catch { return undefined; } };
const remove = (s: SyncStorage, k: string) => { try { s.removeItem(k); } catch { /* ignore */ } };
const result = (state: DeviceState, persistent: boolean, migrated = false, newer = false): LoadResult => ({ state, persistent, migrated, newer });

/**
 * -> { state, persistent, migrated, newer }. Order: r12:v2 -> r12:v1 (migrate, save v2, remove v1) -> defaults.
 * Stored v > 2 (a newer app wrote it): defaults in memory, persistent=false, newer=true.
 */
export function loadDevice(getStorage: unknown, now: number): LoadResult {
  const s = resolveStorage(getStorage);
  if (!s) return result(defaultDevice(), false);
  const txt = read(s, DEVICE_KEY);
  if (txt === undefined) return result(defaultDevice(), false);
  if (txt !== null) {
    const raw = parse(txt);
    if (isObj(raw) && Number.isInteger(raw.v) && raw.v > 2) return result(defaultDevice(), false, false, true);
    return result(sanitizeDevice(raw, now), true);
  }
  const v1txt = read(s, STATE_KEY_V1);
  if (v1txt === undefined) return result(defaultDevice(), false); // cannot tell whether v1 data exists: do not write over it
  if (v1txt === null) return result(defaultDevice(), true);
  const state = migrateV1(parse(v1txt), now);
  if (saveDevice(s, state)) remove(s, STATE_KEY_V1);
  return result(state, true, true);
}

/** true if written. Never throws. */
export function saveDevice(getStorage: unknown, state: DeviceState): boolean {
  const s = resolveStorage(getStorage);
  if (!s || typeof s.setItem !== "function") return false;
  try { s.setItem(DEVICE_KEY, JSON.stringify(state)); return true; } catch { return false; }
}

/** One-series view for flow/progress/sync code: { last, progress, entitlements:{weeklyUntil, episodes}, likes:number[], myList, finished }. */
export function seriesView(s: DeviceState, id: string): SeriesView {
  const sd = (isObj(s) && isObj(s.series) && isSeriesId(id) && own(s.series, id) && s.series[id]) || emptySeries();
  const likes = Array.isArray(s?.likes) ? s.likes.filter((l) => l.seriesId === id).map((l) => l.n).sort((a, b) => a - b) : [];
  return {
    last: sd.last,
    progress: { ...sd.progress },
    entitlements: { weeklyUntil: isObj(s) && typeof s.weeklyUntil === "number" ? s.weeklyUntil : 0, episodes: [...sd.unlocked] },
    likes,
    myList: Array.isArray(s?.myList) && s.myList.includes(id),
    finished: [...sd.finished],
  };
}

const isEmptySeries = (sd: SeriesDevice) => sd.last === null && Object.keys(sd.progress).length === 0 && sd.finished.length === 0 && sd.unlocked.length === 0;

/**
 * Writes a one-series view back. Immutable; invalid id or view returns `s`. Likes of this series that stay keep their place,
 * new ones go to the front; an empty view does not create a series entry. A new series beyond MAX_SERIES returns `s`.
 */
export function withSeriesView(s: DeviceState, id: string, view: Partial<SeriesView> | unknown): DeviceState {
  if (!isObj(s) || !isSeriesId(id) || !isObj(view)) return s;
  const ent = isObj(view.entitlements) ? view.entitlements : {};
  const sd: SeriesDevice = { last: isEpisodeN(view.last) ? view.last : null, progress: sanitizeProgressV2(view.progress), finished: sanitizeEpisodeList(view.finished), unlocked: sanitizeEpisodeList(ent.episodes) };
  const had = own(s.series, id);
  if (!had && Object.keys(s.series).length >= MAX_SERIES && !isEmptySeries(sd)) return s;
  const series = { ...s.series };
  if (had || !isEmptySeries(sd)) series[id] = sd;
  const want = new Set(sanitizeEpisodeList(view.likes));
  const kept = s.likes.filter((l) => l.seriesId !== id || want.has(l.n));
  const present = new Set(kept.filter((l) => l.seriesId === id).map((l) => l.n));
  const added = [...want].filter((n) => !present.has(n)).sort((a, b) => b - a).map((n) => ({ seriesId: id, n }));
  const likes = [...added, ...kept].slice(0, MAX_ITEMS);
  const inList = s.myList.includes(id);
  const myList = view.myList === true ? (inList ? s.myList : [id, ...s.myList].slice(0, MAX_ITEMS)) : view.myList === false ? s.myList.filter((x) => x !== id) : s.myList;
  const weeklyUntil = isSec(ent.weeklyUntil) ? ent.weeklyUntil : s.weeklyUntil;
  return { ...s, series, weeklyUntil, likes, myList };
}
