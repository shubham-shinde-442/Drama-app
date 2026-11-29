// GENERATED from native/src/core/fakes.ts (TypeScript transpile, no hand edits). Test doubles only: never import from app code.
import { MAX_CLOCK_SKEW_MS, sanitizeRecord } from "./sync.js";
/** Shared "server" so two fake devices can talk to one backend. */
export class FakeServer {
    now;
    rows = new Map(); // userId -> key -> row
    seq = 0;
    deletedUsers = new Set();
    constructor(now = () => 0) {
        this.now = now;
    }
    userRows(u) { let m = this.rows.get(u); if (!m) {
        m = new Map();
        this.rows.set(u, m);
    } return m; }
}
export class FakeSyncPort {
    server;
    userId;
    calls = [];
    online = true;
    /** next N calls (any method) fail with this */
    queue = [];
    failing = {};
    /** push applies the first `afterRecords` records and then fails (response lost): the retry must be idempotent */
    partial = null;
    /** keys the server rejects as invalid */
    rejectInvalid = new Set();
    unauthorized = false;
    constructor(server, userId) {
        this.server = server;
        this.userId = userId;
    }
    setOffline(v) { this.online = !v; }
    failNext(kind, times = 1, retryAfterMs) { for (let i = 0; i < times; i++)
        this.queue.push({ kind, retryAfterMs }); }
    failMethod(m, f) { if (f)
        this.failing[m] = f;
    else
        delete this.failing[m]; }
    gate(method) {
        if (!this.online)
            return { ok: false, kind: "offline" };
        if (this.unauthorized || this.server.deletedUsers.has(this.userId) && method !== "deleteAllData")
            return { ok: false, kind: "unauthorized" };
        const q = this.queue.shift();
        const f = q ?? this.failing[method];
        return f ? (f.retryAfterMs === undefined ? { ok: false, kind: f.kind } : { ok: false, kind: f.kind, retryAfterMs: f.retryAfterMs }) : null;
    }
    async pull(sinceCursor) {
        this.calls.push({ method: "pull", cursor: sinceCursor });
        const g = this.gate("pull");
        if (g)
            return g;
        const since = sinceCursor === null ? 0 : Number(sinceCursor);
        const rows = [...this.server.userRows(this.userId).values()].filter((r) => r.seq > (Number.isFinite(since) ? since : 0)).sort((a, b) => a.seq - b.seq);
        return { ok: true, value: { records: rows.map((r) => ({ ...r.rec })), cursor: String(this.server.seq), serverNow: this.server.now() } };
    }
    async push(records, baseCursor) {
        this.calls.push({ method: "push", keys: records.map((r) => r.key), cursor: baseCursor });
        const g = this.gate("push");
        if (g)
            return g;
        const serverNow = this.server.now();
        const rows = this.server.userRows(this.userId);
        const accepted = [], rejected = [];
        let applied = 0;
        for (const raw of records) {
            if (this.partial && applied >= this.partial.afterRecords) {
                const f = this.partial.failure;
                return f.retryAfterMs === undefined ? { ok: false, kind: f.kind } : { ok: false, kind: f.kind, retryAfterMs: f.retryAfterMs };
            }
            applied++;
            const r = sanitizeRecord(raw);
            if (!r || this.rejectInvalid.has(r.key)) {
                rejected.push({ key: String(raw?.key), kind: "invalid" });
                continue;
            }
            const t = r.t > serverNow + MAX_CLOCK_SKEW_MS ? Math.max(0, serverNow) : r.t; // server-side clamp
            const cur = rows.get(r.key);
            if (cur && cur.rec.t > t) {
                rejected.push({ key: r.key, kind: "stale" });
                continue;
            }
            if (cur && cur.rec.t === t && !!cur.rec.deleted === !!r.deleted && cur.rec.value === r.value) {
                accepted.push(r.key);
                continue;
            } // idempotent retry
            rows.set(r.key, { rec: { ...r, t, serverT: serverNow }, seq: ++this.server.seq });
            accepted.push(r.key);
        }
        return { ok: true, value: { accepted, rejected, cursor: String(this.server.seq), serverNow } };
    }
    async deleteAllData() {
        this.calls.push({ method: "deleteAllData" });
        const g = this.gate("deleteAllData");
        if (g)
            return g;
        this.server.rows.delete(this.userId); // immediate hard delete (owner decision)
        this.server.deletedUsers.add(this.userId);
        return { ok: true, value: { purgeAfter: this.server.now() } }; // idempotent
    }
}
export class FakeAuthPort {
    userId;
    now;
    calls = [];
    session;
    /** next signIn result (default: sign in as `userId`) */
    signInResult = null;
    failures = {};
    online = true;
    subs = new Set();
    constructor(userId = "user-1", now = () => 0, signedIn = false) {
        this.userId = userId;
        this.now = now;
        this.session = signedIn ? { userId, provider: "email_code", createdAt: now() } : null;
    }
    setOffline(v) { this.online = !v; }
    fail(m) {
        if (!this.online && m !== "signOut")
            return { ok: false, kind: "offline" };
        const f = this.failures[m];
        return f ? (f.retryAfterMs === undefined ? { ok: false, kind: f.kind } : { ok: false, kind: f.kind, retryAfterMs: f.retryAfterMs }) : null;
    }
    emit() { for (const cb of [...this.subs])
        cb(this.session); }
    async current() { this.calls.push("current"); return this.session; } // answers locally, offline too
    async signIn(method) {
        this.calls.push("signIn:" + method);
        const f = this.fail("signIn");
        if (f)
            return f;
        const r = this.signInResult ?? { ok: true, value: { userId: this.userId, provider: method, createdAt: this.now() } };
        if (r.ok && !("cancelled" in r.value)) {
            this.session = r.value;
            this.emit();
        }
        return r;
    }
    async signOut() {
        this.calls.push("signOut");
        const f = this.fail("signOut");
        if (f)
            return f;
        this.session = null;
        this.emit();
        return { ok: true, value: undefined };
    }
    async reauthenticate() {
        this.calls.push("reauthenticate");
        const f = this.fail("reauthenticate");
        if (f)
            return f;
        return this.session ? { ok: true, value: undefined } : { ok: false, kind: "unauthorized" };
    }
    async deleteIdentity() {
        this.calls.push("deleteIdentity");
        const f = this.fail("deleteIdentity");
        if (f)
            return f;
        this.session = null;
        this.emit();
        return { ok: true, value: undefined }; // idempotent
    }
    onChange(cb) { this.subs.add(cb); return () => { this.subs.delete(cb); }; }
    /** simulate token revoked elsewhere */
    externalSignOut() { this.session = null; this.emit(); }
}
