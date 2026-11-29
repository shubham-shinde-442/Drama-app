// GENERATED from native/src/core/sync.ts (TypeScript transpile, no hand edits): same behaviour in web and native, pinned by shared/contract/sync.*.json.
export const WIRE_V = 1;
export const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;
export const MAX_POSITION_SEC = 86400;
export const MAX_RECORDS = 1000; // per pull/push message
export const MAX_PUSH_RECORDS = 200; // per outgoing batch (about 25 KB, well under the 64 KB server cap)
export const MAX_BATCH_BYTES = 64 * 1024;
export const MAX_CURSOR_LEN = 256;
export const BACKOFF_MS = [5000, 30000, 120000, 600000, 3600000];
export const MAX_RETRY_AFTER_MS = 24 * 3600 * 1000;
const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const num = (x) => typeof x === "number" && Number.isFinite(x);
const ms = (x) => typeof x === "number" && Number.isSafeInteger(x) && x >= 0;
const posInt = (x) => Number.isInteger(x) && x >= 1 && x <= 9999;
const SERIES_RE = /^[a-z0-9][a-z0-9_-]{0,39}$/;
const N_RE = /^[1-9][0-9]{0,3}$/;
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
// ---------- keys
export const syncKey = {
    progress: (s, n) => `progress/${s}/${n}`,
    like: (s, n) => `like/${s}/${n}`,
    myList: (s) => `myList/${s}`,
    last: (s) => `last/${s}`,
};
export function parseKey(key) {
    if (typeof key !== "string" || key.length > 80)
        return null;
    const p = key.split("/");
    const kind = p[0];
    if ((kind === "progress" || kind === "like") && p.length === 3 && SERIES_RE.test(p[1]) && N_RE.test(p[2]))
        return { kind, series: p[1], n: Number(p[2]) };
    if ((kind === "myList" || kind === "last") && p.length === 2 && SERIES_RE.test(p[1]))
        return { kind, series: p[1] };
    return null;
}
// ---------- wire records
/** Strict: unknown fields dropped, wrong types / bad key / bad value -> null. Tombstone only for progress (value null). */
export function sanitizeRecord(raw) {
    if (!isObj(raw))
        return null;
    const pk = parseKey(raw.key);
    if (!pk || !ms(raw.t))
        return null;
    if (has(raw, "serverT") && raw.serverT !== undefined && !ms(raw.serverT))
        return null;
    if (has(raw, "deleted") && raw.deleted !== undefined && typeof raw.deleted !== "boolean")
        return null;
    const out = { key: raw.key, value: null, t: raw.t };
    if (raw.deleted === true) {
        if (pk.kind !== "progress")
            return null;
        out.deleted = true;
    }
    else if (pk.kind === "progress") {
        if (!num(raw.value) || raw.value < 0 || raw.value > MAX_POSITION_SEC)
            return null;
        out.value = raw.value;
    }
    else if (pk.kind === "last") {
        if (!posInt(raw.value))
            return null;
        out.value = raw.value;
    }
    else {
        if (typeof raw.value !== "boolean")
            return null;
        out.value = raw.value;
    }
    if (ms(raw.serverT))
        out.serverT = raw.serverT;
    return out;
}
/** A remote t more than 5 min ahead of serverNow is clamped to serverNow (a bad device clock cannot win forever). */
export function clampRecord(r, serverNow) {
    return num(serverNow) && r.t > serverNow + MAX_CLOCK_SKEW_MS ? { ...r, t: Math.max(0, serverNow) } : r;
}
const sameRecord = (a, b) => a.key === b.key && a.t === b.t && !!a.deleted === !!b.deleted && a.value === b.value;
const rank = (r) => (r.deleted ? -1 : r.value === true ? 1 : typeof r.value === "number" ? r.value : 0);
/** Deterministic order: t, then serverT, then the safer value (like/myList on:true; progress tombstone then larger; last larger). >0 means a wins. */
function compareRecords(a, b) {
    if (a.t !== b.t)
        return a.t - b.t;
    const as = a.serverT ?? -1, bs = b.serverT ?? -1;
    if (as !== bs)
        return as - bs;
    const kind = parseKey(a.key)?.kind;
    if (kind === "progress") {
        if (!!a.deleted !== !!b.deleted)
            return a.deleted ? 1 : -1;
        return a.value - b.value;
    }
    if (kind === "last")
        return a.value - b.value;
    return rank(a) - rank(b);
}
/** Commutative, idempotent. winner null only when neither side is a valid record. changedLocal: the winner differs from `local`. */
export function mergeRecord(local, remote, serverNow) {
    const lr = sanitizeRecord(local);
    const l = lr ? clampRecord(lr, serverNow) : null;
    const rr = sanitizeRecord(remote);
    const r = rr ? clampRecord(rr, serverNow) : null;
    if (!l && !r)
        return { winner: null, changedLocal: false };
    if (!r)
        return { winner: l, changedLocal: false };
    if (!l)
        return { winner: r, changedLocal: true };
    if (l.key !== r.key)
        return { winner: l, changedLocal: false };
    const winner = compareRecords(r, l) > 0 ? r : l;
    return { winner, changedLocal: !sameRecord(l, winner) };
}
// ---------- meta
export function newSyncMeta(clientId) {
    return { v: 1, clientId, userId: null, fields: {}, cursor: null, dirty: [], migrated: false, failures: 0, retryAt: 0, paused: null };
}
function sanitizeStamp(key, raw) {
    const pk = parseKey(key);
    if (!pk || !isObj(raw) || !ms(raw.t))
        return null;
    if (pk.kind === "progress")
        return raw.del === true ? { t: raw.t, del: true } : { t: raw.t };
    if (pk.kind === "like" || pk.kind === "myList")
        return typeof raw.on === "boolean" ? { t: raw.t, on: raw.on } : null;
    return { t: raw.t };
}
/** For r12:sync:v1 read from storage. Anything wrong -> safe defaults, never throws. */
export function sanitizeMeta(raw, fallbackClientId) {
    const d = newSyncMeta(fallbackClientId);
    if (!isObj(raw) || raw.v !== 1)
        return d;
    const fields = {};
    if (isObj(raw.fields))
        for (const k of Object.keys(raw.fields).slice(0, 5000)) {
            const s = sanitizeStamp(k, raw.fields[k]);
            if (s)
                fields[k] = s;
        }
    const dirty = Array.isArray(raw.dirty) ? [...new Set(raw.dirty.filter((k) => !!parseKey(k)))].sort().slice(0, 5000) : [];
    return {
        v: 1,
        clientId: typeof raw.clientId === "string" && raw.clientId.length >= 8 && raw.clientId.length <= 64 ? raw.clientId : fallbackClientId,
        userId: typeof raw.userId === "string" && raw.userId.length > 0 && raw.userId.length <= 128 ? raw.userId : null,
        fields,
        cursor: typeof raw.cursor === "string" && raw.cursor.length <= MAX_CURSOR_LEN ? raw.cursor : null,
        dirty,
        migrated: raw.migrated === true,
        failures: Number.isInteger(raw.failures) && raw.failures >= 0 && raw.failures < 1000 ? raw.failures : 0,
        retryAt: ms(raw.retryAt) ? raw.retryAt : 0,
        paused: raw.paused === "unauthorized" || raw.paused === "upgrade_required" ? raw.paused : null,
    };
}
// ---------- state <-> records (one series)
const likesOf = (s) => (Array.isArray(s.likes) ? s.likes.filter(posInt) : []);
const progressKeys = (s) => (isObj(s.progress) ? Object.keys(s.progress).filter((k) => N_RE.test(k) && num(s.progress[k]) && s.progress[k] >= 0).map(Number) : []);
/** Local view as records. Unstamped (legacy) values get t=0: "server wins any real conflict". */
function recordsFromState(state, meta, series) {
    const out = new Map();
    const put = (r) => out.set(r.key, r);
    const t = (key) => meta.fields[key]?.t ?? 0;
    for (const n of progressKeys(state)) {
        const key = syncKey.progress(series, n);
        put({ key, value: Math.min(state.progress[n], MAX_POSITION_SEC), t: t(key) });
    }
    const liked = new Set(likesOf(state));
    for (const n of liked) {
        const key = syncKey.like(series, n);
        put({ key, value: true, t: t(key) });
    }
    for (const key of Object.keys(meta.fields)) {
        const pk = parseKey(key);
        if (!pk || pk.series !== series)
            continue;
        const st = meta.fields[key];
        if (pk.kind === "progress" && st.del && !out.has(key))
            put({ key, value: null, deleted: true, t: st.t });
        if (pk.kind === "like" && !liked.has(pk.n))
            put({ key, value: false, t: st.t });
    }
    const ml = syncKey.myList(series);
    if (state.myList === true || meta.fields[ml])
        put({ key: ml, value: state.myList === true, t: t(ml) });
    if (posInt(state.last))
        put({ key: syncKey.last(series), value: state.last, t: t(syncKey.last(series)) });
    return out;
}
const byKey = (a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
const stampOf = (r) => (r.deleted ? { t: r.t, del: true } : typeof r.value === "boolean" ? { t: r.t, on: r.value } : { t: r.t });
const uniqSorted = (a) => [...new Set(a)].sort();
/** Full snapshot of one series as records (sorted by key). */
export function snapshotToRecords(state, meta, seriesId) {
    return [...recordsFromState(state, meta, seriesId).values()].sort(byKey);
}
/** Records for the dirty keys only (what to push). */
export function dirtyRecords(state, meta, seriesId) {
    const all = recordsFromState(state, meta, seriesId);
    return meta.dirty.map((k) => all.get(k)).filter((r) => !!r).sort(byKey);
}
/** Diff prev -> next: stamps changed fields with `now` (never going backwards) and marks them dirty. No-op diffs change nothing (recordPlayed < 3 s). */
export function noteLocalChange(prev, next, meta, seriesId, now) {
    if (!num(now) || now < 0)
        return meta;
    const fields = { ...meta.fields };
    const dirty = new Set(meta.dirty);
    const stamp = (key, extra) => { fields[key] = { t: Math.max(Math.floor(now), meta.fields[key]?.t ?? 0), ...extra }; dirty.add(key); };
    const pp = new Set(progressKeys(prev)), np = new Set(progressKeys(next));
    for (const n of new Set([...pp, ...np])) {
        const key = syncKey.progress(seriesId, n);
        if (np.has(n)) {
            if (!pp.has(n) || prev.progress[n] !== next.progress[n])
                stamp(key, {});
        }
        else
            stamp(key, { del: true });
    }
    const pl = new Set(likesOf(prev)), nl = new Set(likesOf(next));
    for (const n of new Set([...pl, ...nl]))
        if (pl.has(n) !== nl.has(n))
            stamp(syncKey.like(seriesId, n), { on: nl.has(n) });
    if ((prev.myList === true) !== (next.myList === true))
        stamp(syncKey.myList(seriesId), { on: next.myList === true });
    if (posInt(next.last) && next.last !== prev.last)
        stamp(syncKey.last(seriesId), {});
    return { ...meta, fields, dirty: uniqSorted([...dirty]) };
}
function writeRecord(state, r, pk) {
    if (pk.kind === "progress") {
        const progress = { ...state.progress };
        if (r.deleted)
            delete progress[pk.n];
        else
            progress[pk.n] = r.value;
        return { ...state, progress };
    }
    if (pk.kind === "like") {
        const set = new Set(likesOf(state));
        if (r.value === true)
            set.add(pk.n);
        else
            set.delete(pk.n);
        return { ...state, likes: [...set].sort((a, b) => a - b) };
    }
    if (pk.kind === "myList")
        return { ...state, myList: r.value === true };
    return { ...state, last: r.value };
}
function cleanRemote(remote, seriesId, now) {
    const out = new Map();
    if (!Array.isArray(remote))
        return out;
    for (const raw of remote.slice(0, MAX_RECORDS)) {
        const r = sanitizeRecord(raw);
        const pk = r && parseKey(r.key);
        if (!r || !pk || pk.series !== seriesId)
            continue; // other series / unknown grammar: skipped here (a server keeps them)
        const c = clampRecord(r, now);
        const prev = out.get(c.key);
        out.set(c.key, prev ? mergeRecord(prev, c, now).winner : c);
    }
    return out;
}
/** Merge pulled records into local state. `now` = PullResult.serverNow (used for the clamp). Remote wins -> state + stamp updated and the key leaves `dirty`. */
export function applyRecords(state, meta, remote, seriesId, now) {
    const local = recordsFromState(state, meta, seriesId);
    const fields = { ...meta.fields };
    let dirty = new Set(meta.dirty);
    let s = state;
    for (const [key, r] of cleanRemote(remote, seriesId, now)) {
        const m = mergeRecord(local.get(key), r, now);
        if (!m.changedLocal || !m.winner)
            continue;
        s = writeRecord(s, m.winner, parseKey(key));
        fields[key] = stampOf(m.winner);
        dirty.delete(key);
    }
    return { state: s, meta: { ...meta, fields, dirty: uniqSorted([...dirty]) } };
}
/** applyRecords for a whole PullResult; also stores the cursor. */
export function applyPull(state, meta, pull, seriesId) {
    const r = applyRecords(state, meta, pull.records, seriesId, pull.serverNow);
    return { state: r.state, meta: { ...r.meta, cursor: pull.cursor } };
}
/** s8: union by key, conflicts by the normal rule, unstamped local data has t=0 (server wins real conflicts, local-only keys are kept and pushed).
 *  Different user than meta.userId: local progress/likes/list/last are reset first unless keepLocalForNewUser (settings and entitlements untouched). */
export function firstSignInMerge(local, remote, meta, seriesId, now, opts = {}) {
    const userId = opts.userId ?? meta.userId;
    const different = !!meta.userId && !!opts.userId && meta.userId !== opts.userId;
    const reset = different && !opts.keepLocalForNewUser;
    let state = local;
    let m = meta;
    if (reset) {
        state = { ...local, last: null, progress: {}, ...(has(local, "likes") ? { likes: [] } : {}), ...(has(local, "myList") ? { myList: false } : {}) };
        m = { ...meta, fields: {}, dirty: [], cursor: null, migrated: false };
    }
    else if (different) {
        m = { ...meta, cursor: null, migrated: false };
    }
    const already = m.migrated && !different;
    const localRecs = recordsFromState(state, m, seriesId);
    const remoteRecs = cleanRemote(remote, seriesId, now);
    const applied = applyRecords(state, m, [...remoteRecs.values()], seriesId, now);
    const push = new Map();
    if (already) {
        for (const r of dirtyRecords(applied.state, applied.meta, seriesId))
            push.set(r.key, r);
    }
    else {
        for (const [key, l] of localRecs) {
            const r = remoteRecs.get(key);
            const mm = r ? mergeRecord(l, r, now) : null;
            if (!r || (mm && !mm.changedLocal && !sameRecord(l, clampRecord(r, now))))
                push.set(key, clampRecord(l, now));
        }
    }
    const fields = { ...applied.meta.fields };
    for (const [key, r] of push)
        fields[key] = stampOf(r);
    const dirty = uniqSorted([...(already ? applied.meta.dirty : []), ...push.keys()]);
    const meta2 = { ...applied.meta, fields, dirty, userId: userId ?? null, migrated: true };
    return { state: applied.state, meta: meta2, toPush: [...push.values()].sort(byKey), backup: !already, reset };
}
// ---------- push bookkeeping
/** Accepted keys leave dirty. stale: server holds a newer value, the key leaves dirty and must be pulled (pull wins). invalid: dropped, never retried. */
export function applyPushResult(meta, res) {
    const done = new Set(res.accepted);
    const stale = [], invalid = [];
    for (const r of res.rejected) {
        done.add(r.key);
        (r.kind === "stale" ? stale : invalid).push(r.key);
    }
    return { meta: { ...meta, dirty: meta.dirty.filter((k) => !done.has(k)) }, stale: uniqSorted(stale), invalid: uniqSorted(invalid) };
}
/** Split outgoing records into batches (<= MAX_PUSH_RECORDS and <= MAX_BATCH_BYTES). Invalid records are dropped and listed. */
export function prepareBatches(records) {
    const batches = [];
    const dropped = [];
    let cur = [], bytes = 0;
    for (const raw of Array.isArray(records) ? records : []) {
        const r = sanitizeRecord(raw);
        if (!r) {
            dropped.push(isObj(raw) && typeof raw.key === "string" ? raw.key.slice(0, 80) : "?");
            continue;
        }
        const size = JSON.stringify(r).length + 1;
        if (cur.length >= MAX_PUSH_RECORDS || bytes + size > MAX_BATCH_BYTES) {
            batches.push(cur);
            cur = [];
            bytes = 0;
        }
        cur.push(r);
        bytes += size;
    }
    if (cur.length)
        batches.push(cur);
    return { batches, dropped };
}
// ---------- wire (what a port adapter returns)
function envelope(raw) {
    if (!isObj(raw) || !Number.isInteger(raw.v) || raw.v < 1)
        return { ok: false, kind: "upgrade_required" }; // unknown shape = pause, never throw
    if (raw.v > WIRE_V)
        return { ok: false, kind: "upgrade_required" };
    return { ok: true, value: raw };
}
export function sanitizePullResult(raw) {
    const e = envelope(raw);
    if (!e.ok)
        return e;
    const o = e.value;
    if (!Array.isArray(o.records) || o.records.length > MAX_RECORDS)
        return { ok: false, kind: "server" };
    if (typeof o.cursor !== "string" || o.cursor.length > MAX_CURSOR_LEN || !ms(o.serverNow))
        return { ok: false, kind: "server" };
    const records = o.records.map(sanitizeRecord).filter((r) => !!r);
    return { ok: true, value: { records, cursor: o.cursor, serverNow: o.serverNow } };
}
export function sanitizePushResult(raw) {
    const e = envelope(raw);
    if (!e.ok)
        return e;
    const o = e.value;
    if (!Array.isArray(o.accepted) || !Array.isArray(o.rejected) || o.accepted.length > MAX_RECORDS || o.rejected.length > MAX_RECORDS)
        return { ok: false, kind: "server" };
    if (typeof o.cursor !== "string" || o.cursor.length > MAX_CURSOR_LEN || !ms(o.serverNow))
        return { ok: false, kind: "server" };
    const accepted = o.accepted.filter((k) => !!parseKey(k));
    const rejected = [];
    for (const r of o.rejected)
        if (isObj(r) && parseKey(r.key))
            rejected.push({ key: r.key, kind: r.kind === "stale" ? "stale" : "invalid" });
    return { ok: true, value: { accepted, rejected, cursor: o.cursor, serverNow: o.serverNow } };
}
const ERR_KINDS = ["offline", "unauthorized", "rate_limited", "upgrade_required", "conflict", "server", "unknown"];
/** Normalise any adapter error value into a Res failure (unknown kinds -> "unknown", retryAfterMs bounded). */
export function sanitizeError(raw) {
    const kind = isObj(raw) && ERR_KINDS.includes(raw.kind) ? raw.kind : "unknown";
    const ra = isObj(raw) && num(raw.retryAfterMs) && raw.retryAfterMs >= 0 ? Math.min(raw.retryAfterMs, MAX_RETRY_AFTER_MS) : undefined;
    return ra === undefined ? { ok: false, kind } : { ok: false, kind, retryAfterMs: ra };
}
/** Runner helper: an adapter that throws becomes {ok:false, kind:"unknown"}. */
export async function safeCall(fn) {
    try {
        return await fn();
    }
    catch {
        return { ok: false, kind: "unknown" };
    }
}
// ---------- scheduling
export function nextBackoffMs(attempt) {
    const a = Number.isInteger(attempt) && attempt >= 1 ? attempt : 1;
    return BACKOFF_MS[Math.min(a, BACKOFF_MS.length) - 1];
}
export function planSync(meta, online, now) {
    if (!meta.userId || meta.paused || !online)
        return "idle";
    return num(now) && meta.retryAt > now ? "backoff" : "pull_then_push";
}
export function noteSyncSuccess(meta) { return { ...meta, failures: 0, retryAt: 0, paused: null }; }
/** unauthorized / upgrade_required pause sync (local data untouched); others back off (server retryAfterMs overrides the schedule). */
export function noteSyncFailure(meta, err, now) {
    if (err.kind === "unauthorized" || err.kind === "upgrade_required")
        return { ...meta, paused: err.kind };
    const failures = meta.failures + 1;
    const wait = num(err.retryAfterMs) && err.retryAfterMs >= 0 ? Math.min(err.retryAfterMs, MAX_RETRY_AFTER_MS) : nextBackoffMs(failures);
    return { ...meta, failures, retryAt: Math.floor(now) + wait };
}
const NO_EFFECTS = { signOut: false, dropSyncMeta: false, removeBackup: false, clearLocalProgress: false };
export function evaluateDelete(i) {
    const fail = (ui, calls, resume = null) => ({ ui, calls, resume, claimDeleted: false, effects: NO_EFFECTS });
    if (!i.online)
        return fail("needs_connection", [], i.resume === "identity" ? "identity" : null); // never queued silently
    const calls = [];
    if (i.resume !== "identity") {
        calls.push("reauthenticate");
        if (i.reauth === "cancelled")
            return fail("reauth_cancelled", calls);
        if (i.reauth !== "ok")
            return fail(i.reauth === "unauthorized" ? "signed_out" : "reauth_failed", calls);
        calls.push("deleteAllData");
        if (i.deleteData === "unauthorized")
            return fail("signed_out", calls);
        if (i.deleteData !== "ok")
            return fail("retry", calls);
    }
    calls.push("deleteIdentity");
    if (i.deleteIdentity !== "ok")
        return fail("almost_done", calls, "identity");
    return { ui: "deleted", calls, resume: null, claimDeleted: true, effects: { signOut: true, dropSyncMeta: true, removeBackup: true, clearLocalProgress: i.clearLocal } };
}
