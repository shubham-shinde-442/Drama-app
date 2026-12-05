// Device state v2 actions (ADR-010 decision 1.4). Pure and immutable; invalid input (or a change that changes nothing) returns
// the SAME object; never throws. Every result stays a fixed point of sanitizeDevice.
// Twin: native/src/core/deviceActions.ts. Pinned by shared/contract/device.actions.cases.json.
import { WEEK_MS } from "./entitlements.js";
import { MIN_SAVE_SEC, recordProgress, clearProgress } from "./progress.js";
import {
  MAX_SERIES, MAX_HISTORY, MAX_REMINDERS, MAX_RECENT, MAX_QUERY, MAX_TIPS, MAX_ITEMS,
  defaultSettings, sanitizeDevice, isSeriesId, isEpisodeN,
} from "./device.js";

const SCAN = 5; // RT-14: same scan factor as device.js
const TIP_RE = /^[a-z0-9-]{1,40}$/; // same as device.js
const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isTime = (t) => Number.isSafeInteger(t) && t >= 0;
const isPos = (t) => typeof t === "number" && Number.isFinite(t) && t > 0;
const isState = (s) => isObj(s) && s.v === 2 && isObj(s.series) && isObj(s.settings) && isObj(s.noticeShown)
  && [s.likes, s.myList, s.history, s.reminders, s.recentSearches, s.tipsDismissed].every(Array.isArray);
const emptySeries = () => ({ last: null, progress: {}, finished: [], unlocked: [] });
const isEmptySeries = (sd) => sd.last === null && Object.keys(sd.progress).length === 0 && sd.finished.length === 0 && sd.unlocked.length === 0;
const samePair = (seriesId, n) => (x) => x.seriesId === seriesId && x.n === n;
const sortedAdd = (list, n) => (list.includes(n) ? list : [...list, n].sort((a, b) => a - b));
const insertAt = (list, index, item, cap) => [...list.slice(0, index), item, ...list.slice(index)].slice(0, cap);
const validIndex = (i) => Number.isInteger(i) && i >= 0;

/** true when one more series entry fits (RT-14: for..in with a counter, stops at MAX_SERIES). */
function seriesRoom(series) {
  let n = 0;
  for (const k in series) { if (own(series, k) && ++n >= MAX_SERIES) return false; }
  return true;
}
/** Writes one series entry; a new id beyond MAX_SERIES returns null (caller returns `s`). */
function putSeries(s, id, sd) {
  if (!own(s.series, id) && !seriesRoom(s.series)) return null;
  return { ...s.series, [id]: sd };
}
const seriesOf = (s, id) => (own(s.series, id) ? s.series[id] : emptySeries());
/** History upsert to front: one entry per (seriesId, n), newest first, max MAX_HISTORY. */
const upsertHistory = (history, entry) => [entry, ...history.filter((h) => !samePair(entry.seriesId, entry.n)(h))].slice(0, MAX_HISTORY);

/** Real watching (>= MIN_SAVE_SEC): progress + last + history entry (finished false) at the front. Under MIN_SAVE_SEC: no-op. */
export function recordPlayed(s, seriesId, n, position, duration, now) {
  if (!isState(s) || !isSeriesId(seriesId) || !isEpisodeN(n) || !isTime(now)) return s;
  if (typeof position !== "number" || !Number.isFinite(position) || position < MIN_SAVE_SEC) return s;
  const sd = seriesOf(s, seriesId);
  const progress = recordProgress(sd.progress, n, position, duration); // clamps to duration when known
  const series = putSeries(s, seriesId, { ...sd, last: n, progress });
  if (!series) return s;
  const entry = { seriesId, n, at: now, position: progress[n], duration: isPos(duration) ? duration : null, finished: false };
  return { ...s, series, history: upsertHistory(s.history, entry) };
}

/** Episode ended: progress cleared, last = n, n added to finished, history entry finished at the front. */
export function markEnded(s, seriesId, n, duration, now) {
  if (!isState(s) || !isSeriesId(seriesId) || !isEpisodeN(n) || !isTime(now)) return s;
  const sd = seriesOf(s, seriesId);
  const series = putSeries(s, seriesId, { ...sd, last: n, progress: clearProgress(sd.progress, n), finished: sortedAdd(sd.finished, n) });
  if (!series) return s;
  const prev = s.history.find(samePair(seriesId, n));
  const d = isPos(duration) ? duration : prev ? prev.duration : null;
  const entry = { seriesId, n, at: now, position: d !== null ? d : prev ? prev.position : 0, duration: d, finished: true };
  return { ...s, series, history: upsertHistory(s.history, entry) };
}

/** Like on -> front of likes (oldest dropped beyond MAX_ITEMS); like off -> removed. `now` is accepted for parity; likes carry no time. */
export function toggleLike(s, seriesId, n, now) {
  if (!isState(s) || !isSeriesId(seriesId) || !isEpisodeN(n)) return s;
  const has = s.likes.some(samePair(seriesId, n));
  return { ...s, likes: has ? s.likes.filter((l) => !samePair(seriesId, n)(l)) : [{ seriesId, n }, ...s.likes].slice(0, MAX_ITEMS) };
}
export function removeLike(s, seriesId, n) {
  if (!isState(s) || !s.likes.some(samePair(seriesId, n))) return s;
  return { ...s, likes: s.likes.filter((l) => !samePair(seriesId, n)(l)) };
}
/** Undo of removeLike: back at `index` (the place it had; past the end = last). Already liked -> same state. */
export function restoreLike(s, seriesId, n, index) {
  if (!isState(s) || !isSeriesId(seriesId) || !isEpisodeN(n) || !validIndex(index) || s.likes.some(samePair(seriesId, n))) return s;
  return { ...s, likes: insertAt(s.likes, index, { seriesId, n }, MAX_ITEMS) };
}

/** My List on -> front (oldest dropped beyond MAX_ITEMS); off -> removed. */
export function toggleMyList(s, seriesId) {
  if (!isState(s) || !isSeriesId(seriesId)) return s;
  const has = s.myList.includes(seriesId);
  return { ...s, myList: has ? s.myList.filter((x) => x !== seriesId) : [seriesId, ...s.myList].slice(0, MAX_ITEMS) };
}
export function removeFromMyList(s, seriesId) {
  if (!isState(s) || !s.myList.includes(seriesId)) return s;
  return { ...s, myList: s.myList.filter((x) => x !== seriesId) };
}
/** Undo of removeFromMyList: back at `index` (past the end = last). Already in the list -> same state. */
export function restoreMyList(s, seriesId, index) {
  if (!isState(s) || !isSeriesId(seriesId) || !validIndex(index) || s.myList.includes(seriesId)) return s;
  return { ...s, myList: insertAt(s.myList, index, seriesId, MAX_ITEMS) };
}

export const clearHistory = (s) => (!isState(s) || s.history.length === 0 ? s : { ...s, history: [] });
/** Undo of clearHistory: entries recorded since the clear stay in front; old entries for the same episode are dropped. */
export function restoreHistory(s, prevHistory) {
  if (!isState(s) || !Array.isArray(prevHistory)) return s;
  const prev = sanitizeDevice({ v: 2, history: prevHistory }).history; // untrusted: same item rules and scan cap as load
  if (prev.length === 0) return s;
  const keep = prev.filter((p) => !s.history.some(samePair(p.seriesId, p.n)));
  return { ...s, history: [...s.history, ...keep].slice(0, MAX_HISTORY) };
}

/**
 * Remind me: unique per (seriesId, n); `at` = release epoch ms or null (no date). An existing reminder keeps its place and
 * createdAt and only takes the new `at`. A new one goes to the front; when MAX_REMINDERS are set, it is refused (same state).
 */
export function setReminder(s, seriesId, n, at, now) {
  if (!isState(s) || !isSeriesId(seriesId) || !isEpisodeN(n) || !(at === null || isTime(at)) || !isTime(now)) return s;
  const i = s.reminders.findIndex(samePair(seriesId, n));
  if (i >= 0) {
    if (s.reminders[i].at === at) return s;
    return { ...s, reminders: s.reminders.map((r, j) => (j === i ? { ...r, at } : r)) };
  }
  if (s.reminders.length >= MAX_REMINDERS) return s;
  return { ...s, reminders: [{ seriesId, n, at, createdAt: now }, ...s.reminders] };
}
export function removeReminder(s, seriesId, n) {
  if (!isState(s) || !s.reminders.some(samePair(seriesId, n))) return s;
  return { ...s, reminders: s.reminders.filter((r) => !samePair(seriesId, n)(r)) };
}
/** After the "Episode {n} is out" toast: removes the given reminders. `refs` = [{seriesId, n}] (e.g. the dueReminders rows). */
export function takeDueReminders(s, refs) {
  if (!isState(s) || !Array.isArray(refs)) return s;
  const drop = new Set();
  const m = Math.min(refs.length, MAX_REMINDERS * SCAN);
  for (let i = 0; i < m; i++) { const r = refs[i]; if (isObj(r) && isSeriesId(r.seriesId) && isEpisodeN(r.n)) drop.add(`${r.seriesId}/${r.n}`); }
  const reminders = s.reminders.filter((r) => !drop.has(`${r.seriesId}/${r.n}`));
  return reminders.length === s.reminders.length ? s : { ...s, reminders };
}

const normQ = (q) => (typeof q === "string" && q.length <= MAX_QUERY * 4 ? q.trim() : "");
/** Trimmed query to the front; case-insensitive unique (the new spelling wins); max MAX_RECENT. */
export function addRecentSearch(s, q) {
  const t = normQ(q);
  if (!isState(s) || t.length < 1 || t.length > MAX_QUERY) return s;
  if (s.recentSearches[0] === t) return s;
  const low = t.toLowerCase();
  return { ...s, recentSearches: [t, ...s.recentSearches.filter((x) => x.toLowerCase() !== low)].slice(0, MAX_RECENT) };
}
/** Case-insensitive on the trimmed query. */
export function removeRecentSearch(s, q) {
  const low = normQ(q).toLowerCase();
  if (!isState(s) || low === "" || !s.recentSearches.some((x) => x.toLowerCase() === low)) return s;
  return { ...s, recentSearches: s.recentSearches.filter((x) => x.toLowerCase() !== low) };
}
export const clearRecentSearches = (s) => (!isState(s) || s.recentSearches.length === 0 ? s : { ...s, recentSearches: [] });

/** One known settings key; the value must be one the sanitizer keeps unchanged (captionSize, speed, captionLang rules; booleans). */
const validSetting = (key, value) => typeof key === "string" && own(defaultSettings(), key) && sanitizeDevice({ v: 2, settings: { [key]: value } }).settings[key] === value;
export function setSetting(s, key, value) {
  if (!isState(s) || !validSetting(key, value) || s.settings[key] === value) return s;
  return { ...s, settings: { ...s.settings, [key]: value } };
}

/** Start watching passes {captions, captionLang}; Skip passes nothing. Any invalid option -> same state. */
export function completeFirstRun(s, opts) {
  if (!isState(s) || (opts !== undefined && !isObj(opts))) return s;
  const o = opts || {};
  const settings = { ...s.settings };
  for (const key of ["captions", "captionLang"]) {
    if (o[key] === undefined) continue;
    if (!validSetting(key, o[key])) return s;
    settings[key] = o[key];
  }
  if (s.firstRunDone && settings.captions === s.settings.captions && settings.captionLang === s.settings.captionLang) return s;
  return { ...s, firstRunDone: true, settings };
}

/** A dismissed tip never returns. Newest first, max MAX_TIPS (oldest dropped). */
export function dismissTip(s, id) {
  if (!isState(s) || typeof id !== "string" || !TIP_RE.test(id) || s.tipsDismissed.includes(id)) return s;
  return { ...s, tipsDismissed: [id, ...s.tipsDismissed].slice(0, MAX_TIPS) };
}

/** Money-on only (the caller checks moneyOn): weekly pass ends exactly 7 days after `now` (re-buying restarts from now). */
export const grantWeekly = (s, now) => (!isState(s) || !isTime(now) ? s : { ...s, weeklyUntil: now + WEEK_MS });
/** Money-on only: unlocks episode n of one series (idempotent, ascending). `now` is accepted for parity. */
export function grantEpisode(s, seriesId, n, now) {
  if (!isState(s) || !isSeriesId(seriesId) || !isEpisodeN(n)) return s;
  const sd = seriesOf(s, seriesId);
  if (sd.unlocked.includes(n)) return s;
  const series = putSeries(s, seriesId, { ...sd, unlocked: sortedAdd(sd.unlocked, n) });
  return series ? { ...s, series } : s;
}

/**
 * D-reset (spec 2.23): clears progress/last/finished of every series, history, reminders, settings, recent searches, tips.
 * Keeps firstRunDone, noticeShown, weeklyUntil and unlocked (ADR-008). likes and myList only with {alsoLikesAndList: true}.
 */
export function resetDevice(s, opts) {
  if (!isState(s) || (opts !== undefined && !isObj(opts))) return s;
  const also = opts ? opts.alsoLikesAndList : undefined;
  if (also !== undefined && typeof also !== "boolean") return s;
  const series = {};
  let seen = 0;
  for (const k in s.series) { // RT-14 scan cap
    if (++seen > MAX_SERIES * SCAN) break;
    if (!own(s.series, k)) continue;
    const sd = { ...emptySeries(), unlocked: [...s.series[k].unlocked] };
    if (!isEmptySeries(sd)) series[k] = sd; // nothing left -> no empty entry
  }
  return {
    ...s, series, history: [], reminders: [], settings: defaultSettings(), recentSearches: [], tipsDismissed: [],
    likes: also ? [] : s.likes, myList: also ? [] : s.myList,
  };
}
