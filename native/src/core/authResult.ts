// Shape of what an auth provider hands back, and a sanitiser for it. NO tokens in Stage 1 (a real provider's ID token
// is verified on a server in Stage 2 and never reaches this layer). Tests: src/__tests__/authProviders.test.ts.
import { STORED_PROVIDERS, normalizeEmail, sanitizeDisplayName, validateEmail, type StoredProvider } from "./authValidation";

export type ProviderId = StoredProvider | "guest";
export type AuthResult = { provider: StoredProvider; subject: string; email?: string; displayName?: string; isNewUser: boolean };

const SUBJECT = /^[A-Za-z0-9._:-]{1,128}$/;
/** Untrusted provider output -> AuthResult with ONLY the known fields, or null. Bad optional fields are dropped, not fatal. */
export function sanitizeProviderResult(raw: unknown): AuthResult | null {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (!(STORED_PROVIDERS as readonly unknown[]).includes(r.provider)) return null;
  if (typeof r.subject !== "string" || !SUBJECT.test(r.subject)) return null;
  if (typeof r.isNewUser !== "boolean") return null;
  const out: AuthResult = { provider: r.provider as StoredProvider, subject: r.subject, isNewUser: r.isNewUser };
  if (typeof r.email === "string" && !validateEmail(r.email)) out.email = normalizeEmail(r.email);
  if (typeof r.displayName === "string") { const n = sanitizeDisplayName(r.displayName); if (n) out.displayName = n; }
  return out;
}
