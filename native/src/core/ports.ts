// Phase B ports (PHASE_B_DESIGN s4). Types only: adapters (vendor SDK, fetch) live outside core/.
// Result types, not exceptions, cross the port. An adapter that throws is mapped to {ok:false, kind:"unknown"} (see safeCall in sync.ts).
export type ErrKind = "offline" | "unauthorized" | "rate_limited" | "upgrade_required" | "conflict" | "server" | "unknown";
export type Res<T> = { ok: true; value: T } | { ok: false; kind: ErrKind; retryAfterMs?: number };

export interface AuthSession { userId: string; provider: string; createdAt: number }
export type SignInMethod = "email_code" | "apple" | "google";
export interface AuthPort {
  /** Current session or null. Must not hit the network when it can answer locally. */
  current(): Promise<AuthSession | null>;
  signIn(method: SignInMethod): Promise<Res<AuthSession | { cancelled: true }>>;
  signOut(): Promise<Res<void>>;
  /** Fresh re-authentication, required before deletion. */
  reauthenticate(): Promise<Res<void>>;
  /** Server-side deletion of the identity itself (separate from SyncPort.deleteAllData). */
  deleteIdentity(): Promise<Res<void>>;
  /** Fires on external sign-out / token revoked. Returns unsubscribe. */
  onChange(cb: (s: AuthSession | null) => void): () => void;
}

/** key grammar: progress/<series>/<n>, like/<series>/<n>, myList/<series>, last/<series>. */
export interface FieldRecord { key: string; value: unknown; t: number; deleted?: boolean; serverT?: number }
export interface PullResult { records: FieldRecord[]; cursor: string; serverNow: number }
export interface PushResult { accepted: string[]; rejected: { key: string; kind: "stale" | "invalid" }[]; cursor: string; serverNow: number }
/** Dumb transport. SyncPort never decides who wins: ALL merge logic is in core (sync.ts). */
export interface SyncPort {
  pull(sinceCursor: string | null): Promise<Res<PullResult>>;
  push(records: FieldRecord[], baseCursor: string | null): Promise<Res<PushResult>>;
  /** Remove every server record of the signed-in user (not the identity). Idempotent. */
  deleteAllData(): Promise<Res<{ purgeAfter: number }>>;
  exportData?(): Promise<Res<unknown>>;
}
