// In-memory fakes of AuthPort and SyncPort for tests (no network, deterministic). The fake server behaves like the design's backend:
// it stores records, clamps a far-future t, rejects stale pushes, treats an identical (key, t, value, deleted) push as accepted (idempotent).
// Honest by contract: every key it reports as accepted is stored as pushed (same t after the clamp) and readable by the next pull (RT-08).
// Same (key, t) with a different value is stored with a newer serverT (design 5.2 rule 3: tie on t -> higher serverT). It never merges.
import type { AuthPort, AuthSession, ErrKind, FieldRecord, PullResult, PushResult, Res, SignInMethod, SyncPort } from "./ports";
import { MAX_CLOCK_SKEW_MS, sanitizeRecord } from "./sync";

export type FakeMethod = "pull" | "push" | "deleteAllData";
export interface Failure { kind: ErrKind; retryAfterMs?: number }
interface Stored { rec: FieldRecord; seq: number }

/** Shared "server" so two fake devices can talk to one backend. */
export class FakeServer {
  rows = new Map<string, Map<string, Stored>>(); // userId -> key -> row
  seq = 0;
  deletedUsers = new Set<string>();
  constructor(public now: () => number = () => 0) {}
  userRows(u: string) { let m = this.rows.get(u); if (!m) { m = new Map(); this.rows.set(u, m); } return m; }
}

export class FakeSyncPort implements SyncPort {
  calls: { method: string; keys?: string[]; cursor?: string | null }[] = [];
  online = true;
  /** next N calls (any method) fail with this */
  private queue: Failure[] = [];
  private failing: Partial<Record<FakeMethod, Failure>> = {};
  /** push applies the first `afterRecords` records and then fails (response lost): the retry must be idempotent */
  partial: { afterRecords: number; failure: Failure } | null = null;
  /** keys the server rejects as invalid */
  rejectInvalid = new Set<string>();
  unauthorized = false;
  constructor(public server: FakeServer, public userId: string) {}

  setOffline(v: boolean) { this.online = !v; }
  failNext(kind: ErrKind, times = 1, retryAfterMs?: number) { for (let i = 0; i < times; i++) this.queue.push({ kind, retryAfterMs }); }
  failMethod(m: FakeMethod, f: Failure | null) { if (f) this.failing[m] = f; else delete this.failing[m]; }
  private gate(method: FakeMethod): Res<never> | null {
    if (!this.online) return { ok: false, kind: "offline" };
    if (this.unauthorized || this.server.deletedUsers.has(this.userId) && method !== "deleteAllData") return { ok: false, kind: "unauthorized" };
    const q = this.queue.shift();
    const f = q ?? this.failing[method];
    return f ? (f.retryAfterMs === undefined ? { ok: false, kind: f.kind } : { ok: false, kind: f.kind, retryAfterMs: f.retryAfterMs }) : null;
  }
  async pull(sinceCursor: string | null): Promise<Res<PullResult>> {
    this.calls.push({ method: "pull", cursor: sinceCursor });
    const g = this.gate("pull"); if (g) return g;
    const since = sinceCursor === null ? 0 : Number(sinceCursor);
    const rows = [...this.server.userRows(this.userId).values()].filter((r) => r.seq > (Number.isFinite(since) ? since : 0)).sort((a, b) => a.seq - b.seq);
    return { ok: true, value: { records: rows.map((r) => ({ ...r.rec })), cursor: String(this.server.seq), serverNow: this.server.now() } };
  }
  async push(records: FieldRecord[], baseCursor: string | null): Promise<Res<PushResult>> {
    this.calls.push({ method: "push", keys: records.map((r) => r.key), cursor: baseCursor });
    const g = this.gate("push"); if (g) return g;
    const serverNow = this.server.now();
    const rows = this.server.userRows(this.userId);
    const accepted: string[] = [], rejected: PushResult["rejected"] = [];
    let applied = 0;
    for (const raw of records) {
      if (this.partial && applied >= this.partial.afterRecords) { const f = this.partial.failure; return f.retryAfterMs === undefined ? { ok: false, kind: f.kind } : { ok: false, kind: f.kind, retryAfterMs: f.retryAfterMs }; }
      applied++;
      const r = sanitizeRecord(raw);
      if (!r || this.rejectInvalid.has(r.key)) { rejected.push({ key: String((raw as FieldRecord)?.key), kind: "invalid" }); continue; }
      const t = r.t > serverNow + MAX_CLOCK_SKEW_MS ? Math.max(0, serverNow) : r.t; // server-side clamp
      const cur = rows.get(r.key);
      if (cur && cur.rec.t > t) { rejected.push({ key: r.key, kind: "stale" }); continue; }
      if (cur && cur.rec.t === t && !!cur.rec.deleted === !!r.deleted && cur.rec.value === r.value) { accepted.push(r.key); continue; } // idempotent retry
      rows.set(r.key, { rec: { ...r, t, serverT: serverNow }, seq: ++this.server.seq });
      accepted.push(r.key);
    }
    return { ok: true, value: { accepted, rejected, cursor: String(this.server.seq), serverNow } };
  }
  async deleteAllData(): Promise<Res<{ purgeAfter: number }>> {
    this.calls.push({ method: "deleteAllData" });
    const g = this.gate("deleteAllData"); if (g) return g;
    this.server.rows.delete(this.userId); // immediate hard delete (owner decision)
    this.server.deletedUsers.add(this.userId);
    return { ok: true, value: { purgeAfter: this.server.now() } }; // idempotent
  }
}

export class FakeAuthPort implements AuthPort {
  calls: string[] = [];
  session: AuthSession | null;
  /** next signIn result (default: sign in as `userId`) */
  signInResult: Res<AuthSession | { cancelled: true }> | null = null;
  failures: Partial<Record<"signIn" | "signOut" | "reauthenticate" | "deleteIdentity", Failure>> = {};
  online = true;
  private subs = new Set<(s: AuthSession | null) => void>();
  constructor(public userId = "user-1", public now: () => number = () => 0, signedIn = false) {
    this.session = signedIn ? { userId, provider: "email_code", createdAt: now() } : null;
  }
  setOffline(v: boolean) { this.online = !v; }
  private fail(m: keyof FakeAuthPort["failures"]): Res<never> | null {
    if (!this.online && m !== "signOut") return { ok: false, kind: "offline" };
    const f = this.failures[m];
    return f ? (f.retryAfterMs === undefined ? { ok: false, kind: f.kind } : { ok: false, kind: f.kind, retryAfterMs: f.retryAfterMs }) : null;
  }
  private emit() { for (const cb of [...this.subs]) cb(this.session); }
  async current() { this.calls.push("current"); return this.session; } // answers locally, offline too
  async signIn(method: SignInMethod): Promise<Res<AuthSession | { cancelled: true }>> {
    this.calls.push("signIn:" + method);
    const f = this.fail("signIn"); if (f) return f;
    const r = this.signInResult ?? { ok: true as const, value: { userId: this.userId, provider: method, createdAt: this.now() } };
    if (r.ok && !("cancelled" in r.value)) { this.session = r.value; this.emit(); }
    return r;
  }
  async signOut(): Promise<Res<void>> {
    this.calls.push("signOut");
    const f = this.fail("signOut"); if (f) return f;
    this.session = null; this.emit();
    return { ok: true, value: undefined };
  }
  async reauthenticate(): Promise<Res<void>> {
    this.calls.push("reauthenticate");
    const f = this.fail("reauthenticate"); if (f) return f;
    return this.session ? { ok: true, value: undefined } : { ok: false, kind: "unauthorized" };
  }
  async deleteIdentity(): Promise<Res<void>> {
    this.calls.push("deleteIdentity");
    const f = this.fail("deleteIdentity"); if (f) return f;
    this.session = null; this.emit();
    return { ok: true, value: undefined }; // idempotent
  }
  onChange(cb: (s: AuthSession | null) => void) { this.subs.add(cb); return () => { this.subs.delete(cb); }; }
  /** simulate token revoked elsewhere */
  externalSignOut() { this.session = null; this.emit(); }
}
