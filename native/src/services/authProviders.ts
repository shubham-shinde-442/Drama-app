// Auth provider abstraction. Stage 1 ships MOCKS ONLY: no network, no OAuth, no tokens, no accounts.
// Screens talk to `getProvider(id).start()` and never to a vendor SDK, so real providers (expo-apple-authentication,
// a Google sign-in library) can replace the mocks with `setProvider(...)` without touching screens. See docs/app/native/AUTH.md.
import { normalizeEmail, validateEmail } from "../core/authValidation";
import { verifyMockOtp } from "../core/authOtp";
import type { AuthResult, ProviderId } from "../core/authResult";

export type { AuthResult, ProviderId };
export type ProviderKey = "apple" | "google" | "email";
export type StartInput = { email?: string; code?: string };
export interface AuthProvider { id: ProviderKey; labelKey: string; start(input?: StartInput): Promise<AuthResult> }

/** The user dismissed the sheet. Not an error: callers show nothing. */
export class AuthCancelled extends Error { constructor() { super("cancelled"); this.name = "AuthCancelled"; } }

/** Feature flags. Passkeys are NOT rendered anywhere in Stage 1 (needs a domain, server and a native module). */
export const AUTH_FEATURES = { passkeys: false } as const;
/** Order of the buttons on the Continue screen. Apple and Google are equal (guideline 4.8 + Google branding). Guest is separate and quieter. */
export const visibleMethods = (): ProviderKey[] => ["apple", "google", "email"];

export type MockOptions = { delayMs?: number; outcome?: "ok" | "cancel" | "error" };
const wait = (ms: number) => (ms > 0 ? new Promise<void>((r) => setTimeout(r, ms)) : Promise.resolve());
const hash = (s: string): string => { let h = 5381; for (const c of s) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };

export function createMockProvider(id: ProviderKey, { delayMs = 600, outcome = "ok" }: MockOptions = {}): AuthProvider {
  const labelKey = `provider_${id}`;
  return {
    id, labelKey,
    async start(input) {
      await wait(delayMs);
      if (outcome === "cancel") throw new AuthCancelled();
      if (outcome === "error") throw new Error("err_generic");
      if (id === "google") return { provider: "google", subject: "mock-google-1", email: "demo.google@example.com", displayName: "Demo Google", isNewUser: true };
      // Apple "Hide My Email" style relay address; Apple only returns the name on the first sign-in, and users may withhold it.
      if (id === "apple") return { provider: "apple", subject: "mock-apple-1", email: "demo.apple.7f3k@privaterelay.appleid.com", isNewUser: true };
      const bad = validateEmail(input?.email);
      if (bad) throw new Error(bad);
      if (!verifyMockOtp(input?.code ?? "")) throw new Error("err_otp_invalid");
      const email = normalizeEmail(input?.email);
      return { provider: "email", subject: `mock-email-${hash(email)}`, email, isNewUser: true };
    },
  };
}

const registry = new Map<ProviderKey, AuthProvider>();
export function resetProviders(opts?: MockOptions): void {
  for (const id of ["apple", "google", "email"] as const) registry.set(id, createMockProvider(id, opts));
}
resetProviders();
export function getProvider(id: ProviderKey): AuthProvider {
  const p = registry.get(id);
  if (!p) throw new Error(`no auth provider: ${String(id)}`);
  return p;
}
/** Swap in a real provider at integration time. */
export function setProvider(p: AuthProvider): void { registry.set(p.id, p); }
