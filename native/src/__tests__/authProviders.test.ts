import { sanitizeProviderResult } from "../core/authResult";
import { AuthCancelled, AUTH_FEATURES, getProvider, setProvider, resetProviders, visibleMethods, createMockProvider } from "../services/authProviders";

describe("sanitizeProviderResult", () => {
  const good = { provider: "google", subject: "mock-google-1", email: "Demo@Example.com", displayName: " Demo\u0000 ", isNewUser: true };
  test("normalises", () => expect(sanitizeProviderResult(good)).toEqual({ provider: "google", subject: "mock-google-1", email: "demo@example.com", displayName: "Demo", isNewUser: true }));
  test("drops tokens and unknown fields", () => {
    const r = sanitizeProviderResult({ ...good, idToken: "t", accessToken: "a", refreshToken: "r", password: "p" });
    expect(Object.keys(r!).sort()).toEqual(["displayName", "email", "isNewUser", "provider", "subject"]);
  });
  test("optional fields are dropped when bad", () => expect(sanitizeProviderResult({ provider: "apple", subject: "s1", email: "bad", displayName: 5, isNewUser: false })).toEqual({ provider: "apple", subject: "s1", isNewUser: false }));
  test.each([null, 1, "x", [], {}, { ...good, provider: "facebook" }, { ...good, provider: "guest" }, { ...good, subject: "" }, { ...good, subject: "a b" }, { ...good, subject: "x".repeat(200) }, { ...good, isNewUser: "yes" }])("rejects %j", (raw) => expect(sanitizeProviderResult(raw)).toBeNull());
});

describe("mock providers", () => {
  test("deterministic results", async () => {
    resetProviders({ delayMs: 0 });
    const g = await getProvider("google").start();
    expect(g).toMatchObject({ provider: "google", subject: "mock-google-1", email: "demo.google@example.com", isNewUser: true });
    const a = await getProvider("apple").start();
    expect(a.provider).toBe("apple"); expect(a.email).toMatch(/@privaterelay\.appleid\.com$/); expect(a.displayName).toBeUndefined();
    expect(JSON.stringify([g, a])).not.toMatch(/token/i);
  });
  test("email provider needs a valid email and any 6 digits", async () => {
    resetProviders({ delayMs: 0 });
    const e = getProvider("email");
    await expect(e.start({ email: "bad", code: "123456" })).rejects.toThrow("err_email_invalid");
    await expect(e.start({ email: "a@b.co", code: "12" })).rejects.toThrow("err_otp_invalid");
    const r = await e.start({ email: "A@B.co", code: "123456" });
    expect(r).toMatchObject({ provider: "email", email: "a@b.co", isNewUser: true });
    expect(r.subject).toMatch(/^mock-email-[a-z0-9]+$/);
    expect((await e.start({ email: "A@B.co", code: "000000" })).subject).toBe(r.subject);
  });
  test("cancel and failure outcomes", async () => {
    const c = createMockProvider("google", { delayMs: 0, outcome: "cancel" });
    await expect(c.start()).rejects.toBeInstanceOf(AuthCancelled);
    const f = createMockProvider("google", { delayMs: 0, outcome: "error" });
    await expect(f.start()).rejects.toThrow("err_generic");
  });
  test("registry swap", async () => {
    resetProviders({ delayMs: 0 });
    setProvider({ id: "google", labelKey: "x", start: async () => ({ provider: "google", subject: "real-1", isNewUser: false }) });
    expect((await getProvider("google").start()).subject).toBe("real-1");
    resetProviders({ delayMs: 0 });
    expect((await getProvider("google").start()).subject).toBe("mock-google-1");
  });
  test("labels; guest is not a provider; passkeys hidden", () => {
    resetProviders({ delayMs: 0 });
    expect(visibleMethods()).toEqual(["apple", "google", "email"]);
    expect(AUTH_FEATURES.passkeys).toBe(false);
    expect(() => getProvider("guest" as any)).toThrow();
  });
});
