import { OTP_LENGTH, MAX_ATTEMPTS, COOLDOWN_MS, RESEND_MS, sanitizeOtp, isOtpComplete, newOtpGuard, lockRemainingSec, registerFailure, resendRemainingSec, verifyMockOtp, otpProgress } from "../core/authOtp";

test("constants", () => { expect([OTP_LENGTH, MAX_ATTEMPTS, COOLDOWN_MS, RESEND_MS]).toEqual([6, 5, 60_000, 30_000]); });
test("sanitizeOtp keeps up to 6 digits only", () => {
  expect(sanitizeOtp("12 34-56")).toBe("123456");
  expect(sanitizeOtp("1234567890")).toBe("123456");
  expect(sanitizeOtp("abc")).toBe("");
  expect(sanitizeOtp(null as any)).toBe("");
  expect(sanitizeOtp("١٢٣")).toBe(""); // non-ASCII digits are not accepted
});
test("complete + progress text", () => {
  expect(isOtpComplete("123456")).toBe(true); expect(isOtpComplete("12345")).toBe(false);
  expect(otpProgress("123")).toEqual({ entered: 3, total: 6 });
});
test("mock verification: any 6 digits", () => { expect(verifyMockOtp("000000")).toBe(true); expect(verifyMockOtp("12345")).toBe(false); expect(verifyMockOtp("12345a")).toBe(false); });
test("5 failures lock for 60 s, then reset", () => {
  let g = newOtpGuard(); const t0 = 1000;
  for (let i = 1; i < MAX_ATTEMPTS; i++) { g = registerFailure(g, t0); expect(lockRemainingSec(g, t0)).toBe(0); }
  g = registerFailure(g, t0);
  expect(lockRemainingSec(g, t0)).toBe(60);
  expect(lockRemainingSec(g, t0 + 59_001)).toBe(1);
  expect(lockRemainingSec(g, t0 + COOLDOWN_MS)).toBe(0);
  const after = registerFailure(g, t0 + COOLDOWN_MS); // a new window starts after the cooldown
  expect(after.attempts).toBe(1); expect(lockRemainingSec(after, t0 + COOLDOWN_MS)).toBe(0);
});
test("failures while locked do not extend or count", () => {
  let g = newOtpGuard(); for (let i = 0; i < MAX_ATTEMPTS; i++) g = registerFailure(g, 0);
  expect(registerFailure(g, 10_000)).toEqual(g);
});
test("resend timer", () => {
  expect(resendRemainingSec(1000, 1000)).toBe(30);
  expect(resendRemainingSec(1000, 1000 + 29_500)).toBe(1);
  expect(resendRemainingSec(1000, 1000 + 30_000)).toBe(0);
  expect(resendRemainingSec(1000, 0)).toBe(30); // clock went backwards: capped, not huge
});
