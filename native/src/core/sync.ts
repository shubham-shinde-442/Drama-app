// Phase B sync core (PHASE_B_DESIGN s3-s5, s8, s9). Pure: no I/O, no network, no storage, `now` always injected (epoch ms).
// The web twin app/core/sync.js is generated from this file (TypeScript transpile, same behaviour); both run shared/contract/sync.*.json.
// Entitlements are NOT synced (owner decision). Settings are never synced.
import type { ErrKind, FieldRecord, PullResult, PushResult, Res } from "./ports";

export const WIRE_V = 1;
export const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;
export const MAX_POSITION_SEC = 86400;
export const MAX_RECORDS = 1000; // per pull/push message
export const MAX_PUSH_RECORDS = 200; // per outgoing batch (about 25 KB, well under the 64 KB server cap)
export const MAX_BATCH_BYTES = 64 * 1024;
export const MAX_CURSOR_LEN = 256;
export const BACKOFF_MS = [5000, 30000, 120000, 600000, 3600000];
/** Backoff cap (design 5.4: cap 1 h). A retryAt further than this from `now` is invalid (set under a wrong clock) and ignored (RT-05). */
export const MAX_BACKOFF_MS = 3600000;
export const MAX_RETRY_AFTER_MS = MAX_BACKOFF_MS;
/** Sanity bound for a learned clock offset; anything larger is junk. */
export const MAX_SKEW_MS = 100 * 365 * 864e5;

export type Kind = "progress" | "like" | "myList" | "last";
export interface ParsedKey { kind: Kind; series: string; n?: number }
export interface Stamp { t: number; del?: true; on?: boolean }
/** "deleting": server data is gone but the identity step is left; no sync until the delete completes or the user cancels (RT-10). */
export type Paused = "unauthorized" | "upgrade_required" | "deleting" | null;
export interface SyncMeta {
  v: 1;
  clientId: string;
  userId: string | null;
  /** Owner of the local data after sign-out/delete (RT-09): a different next user gets a reset, never a silent merge. */
  prevUserId: string | null;
  fields: Record<string, Stamp>;
  cursor: string | null;
  dirty: string[];
  migrated: boolean;
  failures: number;
  retryAt: number;
  paused: Paused;
  /** serverNow - device now, learned from server replies when it exceeds MAX_CLOCK_SKEW_MS, else 0 (RT-07). Added to every new stamp. */
  skewMs: number;
}
/** What sync reads/writes of the app state. Web state has no likes/myList yet (parity is WP-B1b): both optional. */
export interface SyncState { last: number | null; progress: Record<string, number>; likes?: number[]; myList?: boolean }

const isObj = (x: unknown): x is Record<string, unknown> => x !== null && typeof x === "object" && !Array.isArray(x);
const num = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const ms = (x: unknown): x is number => typeof x === "number" && Number.isSafeInteger(x) && x >= 0;
const posInt = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 1 && (x as number) <= 9999;
const SERIES_RE = /^[a-z0-9][a-z0-9_-]{0,39}$/;
const N_RE = /^[1-9][0-9]{0,3}$/;
const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

// ---------- keys
export const syncKey = {
  progress: (s: string, n: number) => `progress/${s}/${n}`,
  like: (s: string, n: number) => `like/${s}/${n}`,
  myList: (s: string) => `myList/${s}`,
  last: (s: string) => `last/${s}`,
};
export function parseKey(key: unknown): ParsedKey | null {
  if (typeof key !== "string" || key.length > 80) return null;
  const p = key.split("/");
  const kind = p[0];
  if ((kind === "progress" || kind === "like") && p.length === 3 && SERIES_RE.test(p[1]) && N_RE.test(p[2])) return { kind, series: p[1], n: Number(p[2]) };
  if ((kind === "myList" || kind === "last") && p.length === 2 && SERIES_RE.test(p[1])) return { kind, series: p[1] };
  return null;
}

// ---------- wire records
/** Strict: unknown fields dropped, wrong types / bad key / bad value -> null. Tombstone only for progress (value null). */
export function sanitizeRecord(raw: unknown): FieldRecord | null {
  if (!isObj(raw)) return null;
  const pk = parseKey(raw.key);
  if (!pk || !ms(raw.t)) return null;
  if (has(raw, "serverT") && raw.serverT !== undefined && !ms(raw.serverT)) return null;
  if (has(raw, "deleted") && raw.deleted !== undefined && typeof raw.deleted !== "boolean") return null;
  const out: FieldRecord = { key: raw.key as string, value: null, t: raw.t };
  if (raw.deleted === true) {
    if (pk.kind !== "progress") return null;
    out.deleted = true;
  } else if (pk.kind === "progress") {
    if (!num(raw.value) || raw.value < 0 || raw.value > MAX_POSITION_SEC) return null;
    out.value = raw.value;
  } else if (pk.kind === "last") {
    if (!posInt(raw.value)) return null;
    out.value = raw.value;
  } else {
    if (typeof raw.value !== "boolean") return null;
    out.value = raw.value;
  }
  if (ms(raw.serverT)) out.serverT = raw.serverT;
  return out;
}
/** A remote t more than 5 min ahead of serverNow is clamped to serverNow (a bad device clock cannot win forever). */
export function clampRecord(r: FieldRecord, serverNow?: number): FieldRecord {
  return num(serverNow) && r.t > serverNow + MAX_CLOCK_SKEW_MS ? { ...r, t: Math.max(0, serverNow) } : r;
}
const sameRecord = (a: FieldRecord, b: FieldRecord) => a.key === b.key && a.t === b.t && !!a.deleted === !!b.deleted && a.value === b.value;
const rank = (r: FieldRecord): number => (r.deleted ? -1 : (r.value as number | boolean) === true ? 1 : typeof r.value === "number" ? r.value : 0);

/** Deterministic order: t, then serverT, then the safer value (like/myList on:true; progress tombstone then larger; last larger). >0 means a wins. */
function compareRecords(a: FieldRecord, b: FieldRecord): number {
  if (a.t !== b.t) return a.t - b.t;
  const as = a.serverT ?? -1, bs = b.serverT ?? -1;
  if (as !== bs) return as - bs;
  const kind = parseKey(a.key)?.kind;
  if (kind === "progress") {
    if (!!a.deleted !== !!b.deleted) return a.deleted ? 1 : -1;
    return (a.value as number) - (b.value as number);
  }
  if (kind === "last") return (a.value as number) - (b.value as number);
  return rank(a) - rank(b);
}

/** Commutative, idempotent. winner null only when neither side is a valid record. changedLocal: the winner differs from `local`. */
export function mergeRecord(local: unknown, remote: unknown, serverNow?: number): { winner: FieldRecord | null; changedLocal: boolean } {
  const lr = sanitizeRecord(local);
  const l = lr ? clampRecord(lr, serverNow) : null;
  const rr = sanitizeRecord(remote);
  const r = rr ? clampRecord(rr, serverNow) : null;
  if (!l && !r) return { winner: null, changedLocal: false };
  if (!r) return { winner: l, changedLocal: false };
  if (!l) return { winner: r, changedLocal: true };
  if (l.key !== r.key) return { winner: l, changedLocal: false };
  const winner = compareRecords(r, l) > 0 ? r : l;
  return { winner, changedLocal: !sameRecord(l, winner) };
}

// ---------- meta
export function newSyncMeta(clientId: string): SyncMeta {
  return { v: 1, clientId, userId: null, prevUserId: null, fields: {}, cursor: null, dirty: [], migrated: false, failures: 0, retryAt: 0, paused: null, skewMs: 0 };
}
function sanitizeStamp(key: string, raw: unknown): Stamp | null {
  const pk = parseKey(key);
  if (!pk || !isObj(raw) || !ms(raw.t)) return null;
  if (pk.kind === "progress") return raw.del === true ? { t: raw.t, del: true } : { t: raw.t };
  if (pk.kind === "like" || pk.kind === "myList") return typeof raw.on === "boolean" ? { t: raw.t, on: raw.on } : null;
  return { t: raw.t };
}
/** For r12:sync:v1 read from storage. Anything wrong -> safe defaults, never throws. */
export function sanitizeMeta(raw: unknown, fallbackClientId: string): SyncMeta {
  const d = newSyncMeta(fallbackClientId);
  if (!isObj(raw) || raw.v !== 1) return d;
  const fields: Record<string, Stamp> = {};
  if (isObj(raw.fields)) for (const k of Object.keys(raw.fields).slice(0, 5000)) { const s = sanitizeStamp(k, raw.fields[k]); if (s) fields[k] = s; }
  const uid = (x: unknown) => (typeof x === "string" && x.length > 0 && x.length <= 128 ? x : null);
  const dirty = Array.isArray(raw.dirty) ? [...new Set(raw.dirty.filter((k): k is string => !!parseKey(k)))].sort().slice(0, 5000) : [];
  return {
    v: 1,
    clientId: typeof raw.clientId === "string" && raw.clientId.length >= 8 && raw.clientId.length <= 64 ? raw.clientId : fallbackClientId,
    userId: uid(raw.userId),
    prevUserId: uid(raw.prevUserId),
    fields,
    cursor: typeof raw.cursor === "string" && raw.cursor.length <= MAX_CURSOR_LEN ? raw.cursor : null,
    dirty,
    migrated: raw.migrated === true,
    failures: Number.isInteger(raw.failures) && (raw.failures as number) >= 0 && (raw.failures as number) < 1000 ? (raw.failures as number) : 0,
    retryAt: ms(raw.retryAt) ? raw.retryAt : 0,
    paused: raw.paused === "unauthorized" || raw.paused === "upgrade_required" || raw.paused === "deleting" ? raw.paused : null,
    skewMs: validSkew(raw.skewMs) ? raw.skewMs : 0,
  };
}

// ---------- state <-> records (one series)
const likesOf = (s: SyncState): number[] => (Array.isArray(s.likes) ? s.likes.filter(posInt) : []);
const progressKeys = (s: SyncState): number[] => (isObj(s.progress) ? Object.keys(s.progress).filter((k) => N_RE.test(k) && num(s.progress[k]) && s.progress[k] >= 0).map(Number) : []);

/** Local view as records. Unstamped (legacy) values get t=0: "server wins any real conflict". */
function recordsFromState(state: SyncState, meta: SyncMeta, series: string): Map<string, FieldRecord> {
  const out = new Map<string, FieldRecord>();
  const put = (r: FieldRecord) => out.set(r.key, r);
  const t = (key: string) => meta.fields[key]?.t ?? 0;
  for (const n of progressKeys(state)) { const key = syncKey.progress(series, n); put({ key, value: Math.min(state.progress[n], MAX_POSITION_SEC), t: t(key) }); }
  const liked = new Set(likesOf(state));
  for (const n of liked) { const key = syncKey.like(series, n); put({ key, value: true, t: t(key) }); }
  for (const key of Object.keys(meta.fields)) {
    const pk = parseKey(key);
    if (!pk || pk.series !== series) continue;
    const st = meta.fields[key];
    if (pk.kind === "progress" && st.del && !out.has(key)) put({ key, value: null, deleted: true, t: st.t });
    if (pk.kind === "like" && !liked.has(pk.n as number)) put({ key, value: false, t: st.t });
  }
  const ml = syncKey.myList(series);
  if (state.myList === true || meta.fields[ml]) put({ key: ml, value: state.myList === true, t: t(ml) });
  if (posInt(state.last)) put({ key: syncKey.last(series), value: state.last, t: t(syncKey.last(series)) });
  return out;
}
const byKey = (a: FieldRecord, b: FieldRecord) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
const stampOf = (r: FieldRecord): Stamp => (r.deleted ? { t: r.t, del: true } : typeof r.value === "boolean" ? { t: r.t, on: r.value } : { t: r.t });
const uniqSorted = (a: string[]) => [...new Set(a)].sort();

/** Full snapshot of one series as records (sorted by key). */
export function snapshotToRecords(state: SyncState, meta: SyncMeta, seriesId: string): FieldRecord[] {
  return [...recordsFromState(state, meta, seriesId).values()].sort(byKey);
}
/** Records for the dirty keys only (what to push). */
export function dirtyRecords(state: SyncState, meta: SyncMeta, seriesId: string): FieldRecord[] {
  const all = recordsFromState(state, meta, seriesId);
  return meta.dirty.map((k) => all.get(k)).filter((r): r is FieldRecord => !!r).sort(byKey);
}

/** Diff prev -> next: stamps changed fields with `now + skewMs` and marks them dirty. A re-stamped key is always strictly newer than its previous
 *  stamp (prev t + 1 at least), so an edit made while a push is in flight is never confused with what was sent (RT-04).
 *  No-op diffs change nothing (recordPlayed < 3 s). Non-finite or negative now: meta unchanged (RT-06). */
export function noteLocalChange(prev: SyncState, next: SyncState, meta: SyncMeta, seriesId: string, now: number): SyncMeta {
  if (!num(now) || now < 0) return meta;
  const base = Math.max(0, Math.floor(now) + skewOf(meta));
  const fields = { ...meta.fields };
  const dirty = new Set(meta.dirty);
  const stamp = (key: string, extra: Partial<Stamp>) => {
    const p = meta.fields[key];
    fields[key] = { t: p ? Math.max(base, Math.min(p.t + 1, Number.MAX_SAFE_INTEGER)) : base, ...extra };
    dirty.add(key);
  };
  const pp = new Set(progressKeys(prev)), np = new Set(progressKeys(next));
  for (const n of new Set([...pp, ...np])) {
    const key = syncKey.progress(seriesId, n);
    if (np.has(n)) { if (!pp.has(n) || prev.progress[n] !== next.progress[n]) stamp(key, {}); }
    else stamp(key, { del: true });
  }
  const pl = new Set(likesOf(prev)), nl = new Set(likesOf(next));
  for (const n of new Set([...pl, ...nl])) if (pl.has(n) !== nl.has(n)) stamp(syncKey.like(seriesId, n), { on: nl.has(n) });
  if ((prev.myList === true) !== (next.myList === true)) stamp(syncKey.myList(seriesId), { on: next.myList === true });
  if (posInt(next.last) && next.last !== prev.last) stamp(syncKey.last(seriesId), {});
  return { ...meta, fields, dirty: uniqSorted([...dirty]) };
}

function writeRecord(state: SyncState, r: FieldRecord, pk: ParsedKey): SyncState {
  if (pk.kind === "progress") {
    const progress = { ...state.progress };
    if (r.deleted) delete progress[pk.n as number]; else progress[pk.n as number] = r.value as number;
    return { ...state, progress };
  }
  if (pk.kind === "like") {
    const set = new Set(likesOf(state));
    if (r.value === true) set.add(pk.n as number); else set.delete(pk.n as number);
    return { ...state, likes: [...set].sort((a, b) => a - b) };
  }
  if (pk.kind === "myList") return { ...state, myList: r.value === true };
  return { ...state, last: r.value as number };
}
function cleanRemote(remote: unknown, seriesId: string, now?: number): Map<string, FieldRecord> {
  const out = new Map<string, FieldRecord>();
  if (!Array.isArray(remote)) return out;
  for (const raw of remote.slice(0, MAX_RECORDS)) {
    const r = sanitizeRecord(raw);
    const pk = r && parseKey(r.key);
    if (!r || !pk || pk.series !== seriesId) continue; // other series / unknown grammar: skipped here (a server keeps them)
    const c = clampRecord(r, now);
    const prev = out.get(c.key);
    out.set(c.key, prev ? (mergeRecord(prev, c, now).winner as FieldRecord) : c);
  }
  return out;
}

/** Merge pulled records into local state. `now` = PullResult.serverNow (used for the clamp). Remote wins -> state + stamp updated and the key leaves `dirty`. */
export function applyRecords<S extends SyncState>(state: S, meta: SyncMeta, remote: unknown, seriesId: string, now?: number): { state: S; meta: SyncMeta } {
  const local = recordsFromState(state, meta, seriesId);
  const fields = { ...meta.fields };
  let dirty = new Set(meta.dirty);
  let s: SyncState = state;
  for (const [key, r] of cleanRemote(remote, seriesId, now)) {
    const m = mergeRecord(local.get(key), r, now);
    if (!m.changedLocal || !m.winner) continue;
    s = writeRecord(s, m.winner, parseKey(key) as ParsedKey);
    fields[key] = stampOf(m.winner);
    dirty.delete(key);
  }
  return { state: s as S, meta: { ...meta, fields, dirty: uniqSorted([...dirty]) } };
}
/** applyRecords for a whole PullResult; also stores the cursor. Pass the device `localNow` taken when the reply arrived: the clock skew is
 *  learned (and slow-clock dirty stamps corrected) BEFORE the merge, so a slow device's own changes are not overwritten (RT-07). */
export function applyPull<S extends SyncState>(state: S, meta: SyncMeta, pull: PullResult, seriesId: string, localNow?: number): { state: S; meta: SyncMeta } {
  const m = localNow === undefined ? meta : noteServerClock(meta, pull.serverNow, localNow);
  const r = applyRecords(state, m, pull.records, seriesId, pull.serverNow);
  return { state: r.state, meta: { ...r.meta, cursor: pull.cursor } };
}

export interface FirstSignInOpts { userId?: string | null; keepLocalForNewUser?: boolean }
export interface FirstSignInResult<S> { state: S; meta: SyncMeta; toPush: FieldRecord[]; backup: boolean; reset: boolean }
/** s8: union by key, conflicts by the normal rule, unstamped local data has t=0 (server wins real conflicts, local-only keys are kept and pushed).
 *  Different user than meta.userId: local progress/likes/list/last are reset first unless keepLocalForNewUser (settings and entitlements untouched). */
export function firstSignInMerge<S extends SyncState>(local: S, remote: unknown, meta: SyncMeta, seriesId: string, now?: number, opts: FirstSignInOpts = {}): FirstSignInResult<S> {
  const userId = opts.userId ?? meta.userId;
  const owner = meta.userId ?? meta.prevUserId ?? null; // after sign-out/delete the old owner is still known (RT-09)
  const different = !!owner && !!opts.userId && owner !== opts.userId;
  const reset = different && !opts.keepLocalForNewUser;
  let state: S = local;
  let m: SyncMeta = meta;
  if (reset) {
    state = { ...local, last: null, progress: {}, ...(has(local, "likes") ? { likes: [] } : {}), ...(has(local, "myList") ? { myList: false } : {}) };
    m = { ...meta, fields: {}, dirty: [], cursor: null, migrated: false };
  } else if (different) {
    m = { ...meta, cursor: null, migrated: false };
  }
  const already = m.migrated && !different;
  const localRecs = recordsFromState(state, m, seriesId);
  const remoteRecs = cleanRemote(remote, seriesId, now);
  const applied = applyRecords(state, m, [...remoteRecs.values()], seriesId, now);
  const push = new Map<string, FieldRecord>();
  if (already) {
    for (const r of dirtyRecords(applied.state, applied.meta, seriesId)) push.set(r.key, r);
  } else {
    for (const [key, l] of localRecs) {
      const r = remoteRecs.get(key);
      const mm = r ? mergeRecord(l, r, now) : null;
      if (!r || (mm && !mm.changedLocal && !sameRecord(l, clampRecord(r, now)))) push.set(key, clampRecord(l, now));
    }
  }
  const fields = { ...applied.meta.fields };
  for (const [key, r] of push) fields[key] = stampOf(r);
  const dirty = uniqSorted([...(already ? applied.meta.dirty : []), ...push.keys()]);
  const meta2: SyncMeta = { ...applied.meta, fields, dirty, userId: userId ?? null, prevUserId: userId ? null : applied.meta.prevUserId ?? null, migrated: true };
  return { state: applied.state, meta: meta2, toPush: [...push.values()].sort(byKey), backup: !already, reset };
}

// ---------- push bookkeeping
/** `sent` = the records of this push. A key leaves dirty only if it was sent AND its current stamp is still the one sent: an edit made
 *  while the push was in flight stays dirty and is pushed next (RT-04). accepted: done. stale: server holds a newer value (pull wins).
 *  invalid: dropped, never retried. A key the server lists but that was never sent stays dirty. */
export function applyPushResult(meta: SyncMeta, res: PushResult, sent: unknown): { meta: SyncMeta; stale: string[]; invalid: string[] } {
  const sentBy = new Map<string, FieldRecord>();
  for (const raw of Array.isArray(sent) ? sent : []) { const r = sanitizeRecord(raw); if (r) sentBy.set(r.key, r); }
  const settled = (k: string) => {
    const r = sentBy.get(k);
    if (!r) return false;
    const st = meta.fields[k];
    if (!st) return r.t === 0;
    return st.t === r.t && !!st.del === !!r.deleted && (st.on === undefined || st.on === (r.value === true));
  };
  const done = new Set(res.accepted.filter(settled));
  const stale: string[] = [], invalid: string[] = [];
  for (const r of res.rejected) { if (settled(r.key)) done.add(r.key); (r.kind === "stale" ? stale : invalid).push(r.key); }
  return { meta: { ...meta, dirty: meta.dirty.filter((k) => !done.has(k)) }, stale: uniqSorted(stale), invalid: uniqSorted(invalid) };
}
/** Split outgoing records into batches (<= MAX_PUSH_RECORDS and <= MAX_BATCH_BYTES). Invalid records are dropped and listed. */
export function prepareBatches(records: unknown[]): { batches: FieldRecord[][]; dropped: string[] } {
  const batches: FieldRecord[][] = [];
  const dropped: string[] = [];
  let cur: FieldRecord[] = [], bytes = 0;
  for (const raw of Array.isArray(records) ? records : []) {
    const r = sanitizeRecord(raw);
    if (!r) { dropped.push(isObj(raw) && typeof raw.key === "string" ? raw.key.slice(0, 80) : "?"); continue; }
    const size = JSON.stringify(r).length + 1;
    if (cur.length >= MAX_PUSH_RECORDS || bytes + size > MAX_BATCH_BYTES) { batches.push(cur); cur = []; bytes = 0; }
    cur.push(r); bytes += size;
  }
  if (cur.length) batches.push(cur);
  return { batches, dropped };
}

// ---------- wire (what a port adapter returns)
function envelope(raw: unknown): Res<Record<string, unknown>> {
  if (!isObj(raw) || !Number.isInteger(raw.v) || (raw.v as number) < 1) return { ok: false, kind: "upgrade_required" }; // unknown shape = pause, never throw
  if ((raw.v as number) > WIRE_V) return { ok: false, kind: "upgrade_required" };
  return { ok: true, value: raw };
}
export function sanitizePullResult(raw: unknown): Res<PullResult> {
  const e = envelope(raw);
  if (!e.ok) return e;
  const o = e.value;
  if (!Array.isArray(o.records) || o.records.length > MAX_RECORDS) return { ok: false, kind: "server" };
  if (typeof o.cursor !== "string" || o.cursor.length > MAX_CURSOR_LEN || !ms(o.serverNow)) return { ok: false, kind: "server" };
  const records = o.records.map(sanitizeRecord).filter((r): r is FieldRecord => !!r);
  return { ok: true, value: { records, cursor: o.cursor, serverNow: o.serverNow } };
}
export function sanitizePushResult(raw: unknown): Res<PushResult> {
  const e = envelope(raw);
  if (!e.ok) return e;
  const o = e.value;
  if (!Array.isArray(o.accepted) || !Array.isArray(o.rejected) || o.accepted.length > MAX_RECORDS || o.rejected.length > MAX_RECORDS) return { ok: false, kind: "server" };
  if (typeof o.cursor !== "string" || o.cursor.length > MAX_CURSOR_LEN || !ms(o.serverNow)) return { ok: false, kind: "server" };
  const accepted = o.accepted.filter((k): k is string => !!parseKey(k));
  const rejected: PushResult["rejected"] = [];
  for (const r of o.rejected) if (isObj(r) && parseKey(r.key)) rejected.push({ key: r.key as string, kind: r.kind === "stale" ? "stale" : "invalid" });
  return { ok: true, value: { accepted, rejected, cursor: o.cursor, serverNow: o.serverNow } };
}
export const ERR_KINDS: readonly ErrKind[] = ["offline", "unauthorized", "rate_limited", "upgrade_required", "conflict", "server", "unknown"];
/** Normalise any adapter error value into a Res failure (unknown kinds -> "unknown", retryAfterMs bounded). */
export function sanitizeError(raw: unknown): { ok: false; kind: ErrKind; retryAfterMs?: number } {
  const kind = isObj(raw) && ERR_KINDS.includes(raw.kind as ErrKind) ? (raw.kind as ErrKind) : "unknown";
  const ra = isObj(raw) && num(raw.retryAfterMs) && raw.retryAfterMs >= 0 ? Math.min(raw.retryAfterMs, MAX_RETRY_AFTER_MS) : undefined;
  return ra === undefined ? { ok: false, kind } : { ok: false, kind, retryAfterMs: ra };
}
/** Runner helper: an adapter that throws becomes {ok:false, kind:"unknown"}. */
export async function safeCall<T>(fn: () => Promise<Res<T>>): Promise<Res<T>> {
  try { return await fn(); } catch { return { ok: false, kind: "unknown" }; }
}

// ---------- scheduling
export function nextBackoffMs(attempt: number): number {
  const a = Number.isInteger(attempt) && attempt >= 1 ? attempt : 1;
  return BACKOFF_MS[Math.min(a, BACKOFF_MS.length) - 1];
}
/** Non-finite now: "backoff" (no network attempt; the runner waits nextBackoffMs and asks again), never a hot loop (RT-06).
 *  A retryAt more than MAX_BACKOFF_MS after now was set under a wrong clock: ignored (RT-05). */
export function planSync(meta: SyncMeta, online: boolean, now: number): "idle" | "pull_then_push" | "backoff" {
  if (!meta.userId || meta.paused || !online) return "idle";
  if (!num(now)) return "backoff";
  if (!num(meta.retryAt) || meta.retryAt <= now || meta.retryAt - now > MAX_BACKOFF_MS) return "pull_then_push";
  return "backoff";
}
const keepDeleting = (meta: SyncMeta, p: Paused): Paused => (meta.paused === "deleting" ? "deleting" : p);
export function noteSyncSuccess(meta: SyncMeta): SyncMeta { return { ...meta, failures: 0, retryAt: 0, paused: keepDeleting(meta, null) }; }
/** unauthorized / upgrade_required pause sync (local data untouched); others back off (server retryAfterMs overrides the schedule, both capped
 *  at MAX_BACKOFF_MS from now). Non-finite now: the failure is counted, retryAt is left as is (planSync backs off while the clock is bad). */
export function noteSyncFailure(meta: SyncMeta, err: { kind: ErrKind; retryAfterMs?: number }, now: number): SyncMeta {
  if (err.kind === "unauthorized" || err.kind === "upgrade_required") return { ...meta, paused: keepDeleting(meta, err.kind) };
  const failures = Math.min((Number.isInteger(meta.failures) ? meta.failures : 0) + 1, 999);
  if (!num(now) || now < 0) return { ...meta, failures };
  const wait = num(err.retryAfterMs) && err.retryAfterMs >= 0 ? Math.min(err.retryAfterMs, MAX_BACKOFF_MS) : nextBackoffMs(failures);
  return { ...meta, failures, retryAt: Math.floor(now) + wait };
}

// ---------- clock skew (RT-07)
const validSkew = (x: unknown): x is number => Number.isSafeInteger(x) && Math.abs(x as number) <= MAX_SKEW_MS;
const skewOf = (meta: SyncMeta): number => (validSkew(meta.skewMs) ? meta.skewMs : 0);
/** Call with every server reply (serverNow) and the device clock at that moment. An offset over MAX_CLOCK_SKEW_MS means the device clock is
 *  wrong: it is stored as skewMs and added to new stamps. When the clock is found SLOW, the stamps of dirty keys (made by this device with
 *  the same wrong clock) are moved forward by the change, so its unsynced actions are not rejected as stale and lost. Stamps are never moved
 *  back (a fast clock is handled by the server clamp). Changes within MAX_CLOCK_SKEW_MS of the stored skew are ignored (no churn). */
export function noteServerClock(meta: SyncMeta, serverNow: unknown, localNow: unknown): SyncMeta {
  if (!ms(serverNow) || !num(localNow) || localNow < 0) return meta;
  const off = serverNow - Math.floor(localNow);
  const skew = Math.abs(off) > MAX_CLOCK_SKEW_MS && validSkew(off) ? off : 0;
  const cur = skewOf(meta);
  if (Math.abs(skew - cur) <= MAX_CLOCK_SKEW_MS) return meta;
  const delta = skew - cur;
  const fields = { ...meta.fields };
  if (delta > 0) for (const k of meta.dirty) { const st = fields[k]; if (st && st.t > 0) fields[k] = { ...st, t: Math.min(st.t + delta, Number.MAX_SAFE_INTEGER) }; }
  return { ...meta, fields, skewMs: skew };
}
/** For a "device clock is wrong" notice. */
export function clockIsWrong(meta: SyncMeta): boolean { return skewOf(meta) !== 0; }

// ---------- sign-out / user switch (RT-09)
/** Sign-out: the session ends, local data stays. The queue (fields, dirty) is quarantined under prevUserId: only the same user resumes it;
 *  a different next user gets the reset prompt in firstSignInMerge. */
export function signOutMeta(meta: SyncMeta): SyncMeta {
  return { ...newSyncMeta(meta.clientId), prevUserId: meta.userId ?? meta.prevUserId ?? null, fields: meta.fields, dirty: meta.dirty, skewMs: skewOf(meta) };
}
/** Run before planSync whenever the auth session is known or changes: a session that ended or belongs to another user quarantines the meta,
 *  so the old user's queue is never pushed into a new account. */
export function metaForSession(meta: SyncMeta, sessionUserId: unknown): SyncMeta {
  const s = typeof sessionUserId === "string" && sessionUserId.length > 0 ? sessionUserId : null;
  if (!meta.userId || s === meta.userId) return meta;
  return signOutMeta(meta);
}

// ---------- account deletion (s9.4), decision only: the runner performs the calls
export type DeleteOutcome = "ok" | "cancelled" | ErrKind;
export interface DeleteInput {
  online: boolean;
  /** "identity" = server data already deleted earlier, only the identity step is left. */
  resume?: "identity";
  clearLocal: boolean;
  /** outcome per step; a step after a failed one is never looked at. */
  reauth?: DeleteOutcome; deleteData?: DeleteOutcome; deleteIdentity?: DeleteOutcome;
}
export type DeleteUi = "needs_connection" | "reauth_cancelled" | "reauth_failed" | "retry" | "signed_out" | "almost_done" | "deleted";
export interface DeleteResult {
  ui: DeleteUi;
  /** port calls the runner must have made, in order */
  calls: string[];
  /** next resume point if the user retries */
  resume: "identity" | null;
  /** may the UI say the account is deleted */
  claimDeleted: boolean;
  /** server data is gone, identity step left: keep sync paused ("deleting") until done or cancelled (RT-10) */
  pauseSync: boolean;
  /** local effects, only on full success */
  effects: { signOut: boolean; dropSyncMeta: boolean; removeBackup: boolean; clearLocalProgress: boolean };
}
const NO_EFFECTS = { signOut: false, dropSyncMeta: false, removeBackup: false, clearLocalProgress: false };
export function evaluateDelete(i: DeleteInput): DeleteResult {
  const fail = (ui: DeleteUi, calls: string[], resume: "identity" | null = null): DeleteResult => ({ ui, calls, resume, claimDeleted: false, pauseSync: resume === "identity", effects: NO_EFFECTS });
  if (!i.online) return fail("needs_connection", [], i.resume === "identity" ? "identity" : null); // never queued silently
  const calls: string[] = [];
  if (i.resume !== "identity") {
    calls.push("reauthenticate");
    if (i.reauth === "cancelled") return fail("reauth_cancelled", calls);
    if (i.reauth !== "ok") return fail(i.reauth === "unauthorized" ? "signed_out" : "reauth_failed", calls);
    calls.push("deleteAllData");
    if (i.deleteData === "unauthorized") return fail("signed_out", calls);
    if (i.deleteData !== "ok") return fail("retry", calls);
  }
  calls.push("deleteIdentity");
  if (i.deleteIdentity !== "ok") return fail("almost_done", calls, "identity");
  return { ui: "deleted", calls, resume: null, claimDeleted: true, pauseSync: false, effects: { signOut: true, dropSyncMeta: true, removeBackup: true, clearLocalProgress: i.clearLocal } };
}
/** Sync meta after a delete attempt. dropSyncMeta: fresh meta (queue and stamps gone) that still remembers the deleted user as prevUserId, so a
 *  next account never silently merges this device's data (RT-09). pauseSync: paused "deleting" (RT-10). Otherwise unchanged. */
export function metaAfterDelete(meta: SyncMeta, res: DeleteResult): SyncMeta {
  if (res.effects.dropSyncMeta) return { ...newSyncMeta(meta.clientId), prevUserId: meta.userId ?? meta.prevUserId ?? null, skewMs: skewOf(meta) };
  if (res.pauseSync) return { ...meta, paused: "deleting" };
  return meta;
}
/** The user gave up on an unfinished delete: sync may run again. */
export function cancelDelete(meta: SyncMeta): SyncMeta { return meta.paused === "deleting" ? { ...meta, paused: null } : meta; }
