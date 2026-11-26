import { AUTH_KEY, validateEmail, normalizeEmail, sanitizeDisplayName, validateDisplayName, deriveDisplayName, maskEmail, isPrivateRelay, sanitizeStoredUser, errorSummary } from "../core/authValidation";

test("storage key", () => { expect(AUTH_KEY).toBe("r12:auth:v1"); });
describe("email", () => {
  test.each(["a@b.co", "first.last+tag@sub.example.com", " Me@Example.COM "])("valid %s", (e) => expect(validateEmail(e)).toBeNull());
  test.each(["", "   "])("required %j", (e) => expect(validateEmail(e)).toBe("err_email_required"));
  test.each(["abc", "a@b", "a@@b.co", "a b@c.co", "@b.co", "a@.co", "a@b..co", "a@b.c", ".a@b.co", "a.@b.co", "a@-b.co"])("invalid %s", (e) => expect(validateEmail(e)).toBe("err_email_invalid"));
  test("too long / non-string", () => { expect(validateEmail("a".repeat(250) + "@b.co")).toBe("err_email_invalid"); expect(validateEmail(undefined as any)).toBe("err_email_required"); });
  test("normalise", () => expect(normalizeEmail("  Me@Example.COM ")).toBe("me@example.com"));
  test("mask", () => {
    expect(maskEmail("jane.doe@example.com")).toBe("j***@example.com");
    expect(maskEmail("a@b.co")).toBe("a***@b.co");
    expect(maskEmail("nope")).toBe("");
    expect(maskEmail("abc123@privaterelay.appleid.com")).toBe("Hidden by Apple");
  });
  test("private relay", () => { expect(isPrivateRelay("x@privaterelay.appleid.com")).toBe(true); expect(isPrivateRelay("x@example.com")).toBe(false); });
});
describe("display name", () => {
  test("strips control chars and trims", () => {
    expect(sanitizeDisplayName("  Ann\u0000\u0007 Lee\n ")).toBe("Ann Lee");
    expect(sanitizeDisplayName("a‮b")).toBe("ab");
  });
  test("caps at 40", () => expect(sanitizeDisplayName("x".repeat(80))).toHaveLength(40));
  test("validate", () => {
    expect(validateDisplayName("  \u0000 ")).toBe("err_name_required");
    expect(validateDisplayName("x".repeat(41))).toBe("err_name_long");
    expect(validateDisplayName("Ann")).toBeNull();
  });
  test("derive", () => { expect(deriveDisplayName("jane.doe@x.co")).toBe("jane.doe"); expect(deriveDisplayName("a".repeat(60) + "@x.co")).toHaveLength(40); expect(deriveDisplayName("x@privaterelay.appleid.com")).toBe("Member"); });
});
describe("stored user sanitiser", () => {
  const ok = { displayName: "Ann", email: "A@b.co", provider: "google", ageOk: true, ageAt: 1_700_000_000_000 };
  test("accepts valid", () => expect(sanitizeStoredUser(JSON.stringify(ok))).toEqual({ displayName: "Ann", email: "a@b.co", provider: "google", ageAt: 1_700_000_000_000 }));
  test.each([
    null, "", "nope", "[]", "1",
    JSON.stringify({ ...ok, displayName: 1 }), JSON.stringify({ ...ok, email: "bad" }), JSON.stringify({ ...ok, displayName: "" }),
    JSON.stringify({ ...ok, provider: "guest" }), JSON.stringify({ ...ok, provider: "facebook" }),
    JSON.stringify({ ...ok, ageOk: false }), JSON.stringify({ ...ok, ageAt: "x" }), JSON.stringify({ ...ok, ageAt: -1 }),
  ])("rejects %j", (raw) => expect(sanitizeStoredUser(raw as any)).toBeNull());
  test("caps length and drops extra fields (tokens, passwords)", () => {
    const u = sanitizeStoredUser(JSON.stringify({ ...ok, displayName: "x".repeat(99), password: "s", idToken: "t", hash: "h" }));
    expect(u).toEqual({ displayName: "x".repeat(40), email: "a@b.co", provider: "google", ageAt: ok.ageAt });
  });
});
test("errorSummary", () => { expect(errorSummary({ a: "E", b: "P" }, (k) => `m:${k}`)).toBe("2 problems. m:E. m:P"); expect(errorSummary({ a: undefined }, (k) => k)).toBe(""); });
