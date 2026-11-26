// Pure validation for the UI-only mock auth (D-8). No React, no storage, no network. Tests: src/__tests__/authValidation.test.ts.
// Stage 1 has NO passwords at all (providers + passwordless email code); do not add password handling here.
// Errors are returned as COPY KEYS (see src/data/copy.auth.json), never as sentences, so wording lives in one place.
// Nothing here stores or logs a password.

export const AUTH_KEY = "r12:auth:v1";
export const NAME_MAX = 40;
export const EMAIL_MAX = 254;

export const STORED_PROVIDERS = ["apple", "google", "email"] as const;
export type StoredProvider = (typeof STORED_PROVIDERS)[number];
/** What is kept on this device. No tokens, no passwords. ageAt = when "I am 16 or older" was confirmed (epoch ms). */
export type AuthUser = { displayName: string; email: string; provider: StoredProvider; ageAt: number };
export type FieldErrors<K extends string = string> = Partial<Record<K, string>>;

// C0/C1 controls, DEL, line/paragraph separators, bidi overrides/isolates, zero-width and BOM characters.
// (built from code point ranges so no invisible characters live in this source file)
const RANGES: [number, number][] = [[0x00, 0x1f], [0x7f, 0x9f], [0x200b, 0x200f], [0x2028, 0x202e], [0x2060, 0x2069], [0xfeff, 0xfeff]];
const STRIP = new RegExp("[" + RANGES.map(([a, b]) => String.fromCharCode(a) + "-" + String.fromCharCode(b)).join("") + "]", "g");
const str = (v: unknown): string => (typeof v === "string" ? v : "");

// ---------- email ----------
const LOCAL = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/;
const LABEL = /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/;
export const normalizeEmail = (v: unknown): string => str(v).trim().toLowerCase();

/** Syntactic check only (this is a mock: nothing is verified or sent). */
export function validateEmail(v: unknown): string | null {
  const e = str(v).trim();
  if (!e) return "err_email_required";
  if (e.length > EMAIL_MAX) return "err_email_invalid";
  const at = e.indexOf("@");
  if (at < 1 || at !== e.lastIndexOf("@")) return "err_email_invalid";
  const local = e.slice(0, at), domain = e.slice(at + 1);
  if (local.length > 64 || !LOCAL.test(local)) return "err_email_invalid";
  const labels = domain.split(".");
  if (labels.length < 2 || !labels.every((l) => l.length >= 1 && l.length <= 63 && LABEL.test(l))) return "err_email_invalid";
  if (!/^[A-Za-z]{2,}$/.test(labels[labels.length - 1])) return "err_email_invalid";
  return null;
}
export const isPrivateRelay = (email: string): boolean => /@privaterelay\.appleid\.com$/i.test(str(email).trim());
/** "jane.doe@x.com" -> "j***@x.com". Apple relay addresses -> "Hidden by Apple". Invalid -> "". */
export function maskEmail(email: unknown): string {
  const e = normalizeEmail(email);
  if (validateEmail(e)) return "";
  if (isPrivateRelay(e)) return "Hidden by Apple";
  const at = e.indexOf("@");
  return `${Array.from(e.slice(0, at))[0]}***${e.slice(at)}`;
}
export const emailLocalPart = (email: string): string => normalizeEmail(email).split("@")[0] ?? "";

const chars = (s: string): string[] => Array.from(s);

// ---------- display name ----------
/** Strip control/format characters, trim, cap to NAME_MAX code points. */
export function sanitizeDisplayName(v: unknown): string {
  return chars(str(v).replace(STRIP, "").trim()).slice(0, NAME_MAX).join("").trim();
}
export function validateDisplayName(v: unknown): string | null {
  const clean = str(v).replace(STRIP, "").trim();
  if (!clean) return "err_name_required";
  return chars(clean).length > NAME_MAX ? "err_name_long" : null;
}
export const deriveDisplayName = (email: string): string => (isPrivateRelay(email) ? "" : sanitizeDisplayName(emailLocalPart(email))) || "Member";

/** One sentence for the live-region announcement: "2 problems. <msg>. <msg>". */
export function errorSummary(errors: Record<string, string | undefined>, msg: (key: string) => string): string {
  const keys = Object.values(errors).filter((k): k is string => !!k);
  if (!keys.length) return "";
  return `${keys.length} ${keys.length === 1 ? "problem" : "problems"}. ${keys.map(msg).join(". ")}`;
}

// ---------- persistence shape ----------
/** Parse the raw stored string. Returns ONLY the AuthUser fields or null; unknown fields (tokens, passwords) are dropped. Requires a recorded age confirmation. */
export function sanitizeStoredUser(raw: unknown): AuthUser | null {
  if (typeof raw !== "string" || !raw) return null;
  let o: unknown;
  try { o = JSON.parse(raw); } catch { return null; }
  if (o === null || typeof o !== "object" || Array.isArray(o)) return null;
  const r = o as Record<string, unknown>;
  if (typeof r.displayName !== "string" || typeof r.email !== "string") return null;
  if (!(STORED_PROVIDERS as readonly unknown[]).includes(r.provider)) return null;
  if (r.ageOk !== true || typeof r.ageAt !== "number" || !Number.isFinite(r.ageAt) || r.ageAt <= 0) return null;
  const displayName = sanitizeDisplayName(r.displayName), email = normalizeEmail(r.email);
  if (!displayName || validateEmail(email)) return null;
  return { displayName, email, provider: r.provider as StoredProvider, ageAt: Math.floor(r.ageAt) };
}
