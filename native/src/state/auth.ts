// UI-ONLY mock auth (DECISIONS D-8). No network, no backend, no real account, no passwords, no tokens.
// Persists ONLY {displayName, email, provider, ageOk, ageAt} under 'r12:auth:v1' (same write-through pattern as the app store;
// failures fall back to memory). Real providers replace services/authProviders.ts in Stage 2 (docs/app/native/AUTH.md).
import { useSyncExternalStore } from "react";
import { AUTH_KEY, deriveDisplayName, normalizeEmail, sanitizeDisplayName, sanitizeStoredUser, type AuthUser } from "../core/authValidation";
import { sanitizeProviderResult, type AuthResult } from "../core/authResult";
import { AuthCancelled, getProvider, type AuthProvider, type ProviderKey, type StartInput } from "../services/authProviders";

export type AuthSnapshot = { user: AuthUser | null; ready: boolean };
export type AsyncKV = {
  getItem(k: string): Promise<string | null>;
  setItem(k: string, v: string): Promise<void>;
  removeItem(k: string): Promise<void>;
};
export type SignInOutcome =
  | { status: "signedIn" }
  | { status: "needsAge"; pending: AuthResult }
  | { status: "cancelled" }
  | { status: "busy" };

/** AsyncStorage is required lazily so pure tests do not load the native module. */
function defaultStorage(): AsyncKV {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require("@react-native-async-storage/async-storage").default as AsyncKV;
}

export function createAuthStore({ storage, now = () => Date.now() }: { storage?: AsyncKV; now?: () => number } = {}) {
  let snap: AuthSnapshot = { user: null, ready: false };
  let loading: Promise<void> | null = null;
  let busy = false;
  const subs = new Set<() => void>();
  const kv = (): AsyncKV | null => { try { return storage ?? defaultStorage(); } catch { return null; } };
  const set = (next: AuthSnapshot) => { snap = next; subs.forEach((f) => { try { f(); } catch { /* a bad subscriber must not break auth */ } }); };
  const persist = (u: AuthUser | null) => {
    const s = kv(); if (!s) return;
    try {
      const p = u ? s.setItem(AUTH_KEY, JSON.stringify({ displayName: u.displayName, email: u.email, provider: u.provider, ageOk: true, ageAt: u.ageAt })) : s.removeItem(AUTH_KEY);
      Promise.resolve(p).catch(() => { /* memory-only when storage fails */ });
    } catch { /* same */ }
  };
  const clear = () => { persist(null); set({ user: null, ready: true }); };

  return {
    get: () => snap,
    subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
    /** Reads the saved profile once. Safe to call repeatedly. Never throws. */
    load(): Promise<void> {
      if (!loading) {
        loading = (async () => {
          let user: AuthUser | null = null;
          try { const s = kv(); if (s) user = sanitizeStoredUser(await s.getItem(AUTH_KEY)); } catch { user = null; }
          set({ user: snap.user ?? user, ready: true });
        })();
      }
      return loading;
    },
    /**
     * Runs a provider. Cancel -> {status:"cancelled"} (no error). A second call while one runs -> {status:"busy"}.
     * A NEW user is not created yet: the UI must show the 16+ sheet and call confirmAge(pending).
     * Throws Error(copy key) on failure. `provider` override is for tests and for swapping in a real provider.
     */
    async signInWith(id: ProviderKey, input?: StartInput, provider?: AuthProvider): Promise<SignInOutcome> {
      if (busy) return { status: "busy" };
      busy = true;
      try {
        let raw: unknown;
        try { raw = await (provider ?? getProvider(id)).start(input); }
        catch (e) {
          if (e instanceof AuthCancelled) return { status: "cancelled" };
          const m = e instanceof Error ? e.message : "";
          throw new Error(/^err_[a-z_]+$/.test(m) ? m : "err_generic");
        }
        const r = sanitizeProviderResult(raw);
        if (!r || r.provider !== id) throw new Error("err_generic");
        const returning = snap.user && snap.user.provider === r.provider && !!r.email && snap.user.email === r.email;
        if (returning) { set({ user: snap.user, ready: true }); return { status: "signedIn" }; }
        return { status: "needsAge", pending: r };
      } finally { busy = false; }
    },
    /** Creates the demo account after "I am 16 or older" was confirmed. The age sheet is the only caller. */
    async confirmAge(pending: AuthResult): Promise<void> {
      const r = sanitizeProviderResult(pending);
      if (!r) throw new Error("err_generic");
      const email = r.email ?? "";
      const user: AuthUser = {
        displayName: sanitizeDisplayName(r.displayName ?? "") || deriveDisplayName(email),
        email: normalizeEmail(email) || "no-email@example.invalid", provider: r.provider, ageAt: now(),
      };
      persist(user); set({ user, ready: true });
    },
    continueAsGuest() { clear(); },
    signOut() { clear(); },
    /** Removes ALL local auth data. Nothing is online in this demo, so nothing else exists to delete. */
    async deleteAccount(): Promise<void> { clear(); },
  };
}

const store = createAuthStore();
let started = false;
const subscribe = (f: () => void) => {
  if (!started) { started = true; void store.load(); }
  return store.subscribe(f);
};

export type AuthApi = AuthSnapshot & {
  signInWith: (id: ProviderKey, input?: StartInput) => Promise<SignInOutcome>;
  confirmAge: (pending: AuthResult) => Promise<void>;
  continueAsGuest(): void;
  signOut(): void;
  deleteAccount(): Promise<void>;
};
const actions = {
  signInWith: (id: ProviderKey, input?: StartInput) => store.signInWith(id, input),
  confirmAge: (p: AuthResult) => store.confirmAge(p),
  continueAsGuest: () => store.continueAsGuest(),
  signOut: () => store.signOut(),
  deleteAccount: () => store.deleteAccount(),
};
export function useAuth(): AuthApi {
  const s = useSyncExternalStore(subscribe, store.get, store.get);
  return { user: s.user, ready: s.ready, ...actions };
}
