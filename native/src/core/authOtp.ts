// Pure rules for the 6-digit email code step. MOCK: any 6 digits pass; nothing is sent. Tests: src/__tests__/authOtp.test.ts.
export const OTP_LENGTH = 6;
export const MAX_ATTEMPTS = 5;
export const COOLDOWN_MS = 60_000;
export const RESEND_MS = 30_000;

/** ASCII digits only, at most OTP_LENGTH (accepts pasted "123 456"). */
export const sanitizeOtp = (v: unknown): string => (typeof v === "string" ? v.replace(/[^0-9]/g, "").slice(0, OTP_LENGTH) : "");
/** True when this change completes the code (6th digit typed, pasted or autofilled), so auto-submit fires once. */
export const otpAutoSubmits = (prev: string, next: string): boolean => next.length === OTP_LENGTH && prev.length < OTP_LENGTH;
export const isOtpComplete = (v: string): boolean => /^[0-9]{6}$/.test(v);
export const otpProgress = (v: string): { entered: number; total: number } => ({ entered: v.length, total: OTP_LENGTH });
/** Mock check only. A real server compares against the code it sent. */
export const verifyMockOtp = (v: string): boolean => isOtpComplete(v);

export type OtpGuard = { attempts: number; lockedUntil: number };
export const newOtpGuard = (): OtpGuard => ({ attempts: 0, lockedUntil: 0 });
export function lockRemainingSec(g: OtpGuard, now: number): number {
  return g.lockedUntil > now ? Math.ceil((g.lockedUntil - now) / 1000) : 0;
}
/** Count a wrong code. The 5th failure locks for COOLDOWN_MS; after that a fresh window starts. Failures while locked change nothing. */
export function registerFailure(g: OtpGuard, now: number): OtpGuard {
  if (lockRemainingSec(g, now) > 0) return g;
  const base = g.lockedUntil !== 0 ? newOtpGuard() : g;
  const attempts = base.attempts + 1;
  return attempts >= MAX_ATTEMPTS ? { attempts, lockedUntil: now + COOLDOWN_MS } : { attempts, lockedUntil: 0 };
}
/** Seconds until "Resend code" is allowed (0 = allowed). Capped so a clock change cannot create a huge wait. */
export function resendRemainingSec(sentAt: number, now: number): number {
  const elapsed = Math.max(0, now - sentAt);
  return Math.min(RESEND_MS / 1000, Math.max(0, Math.ceil((RESEND_MS - elapsed) / 1000)));
}
