import { createAuthStore } from "../state/auth";
import { AUTH_KEY } from "../core/authValidation";
import { resetProviders, createMockProvider } from "../services/authProviders";

class AsyncMem {
  m = new Map<string, string>();
  constructor(init: Record<string, string> = {}) { for (const [k, v] of Object.entries(init)) this.m.set(k, v); }
  async getItem(k: string) { return this.m.has(k) ? (this.m.get(k) as string) : null; }
  async setItem(k: string, v: string) { this.m.set(k, v); }
  async removeItem(k: string) { this.m.delete(k); }
}
const NOW = 1_700_000_000_000;
const mk = (init?: Record<string, string>) => { resetProviders({ delayMs: 0 }); const storage = new AsyncMem(init); return { storage, store: createAuthStore({ storage, now: () => NOW }) }; };
const saved = { displayName: "Ann", email: "ann@x.co", provider: "google", ageOk: true, ageAt: NOW - 1 };

test("starts not ready; load restores a valid user and rejects junk", async () => {
  const { store } = mk(); expect(store.get()).toEqual({ user: null, ready: false });
  await store.load(); expect(store.get()).toEqual({ user: null, ready: true });
  const a = mk({ [AUTH_KEY]: JSON.stringify({ ...saved, idToken: "leak" }) }); await a.store.load();
  expect(a.store.get().user).toEqual({ displayName: "Ann", email: "ann@x.co", provider: "google", ageAt: NOW - 1 });
  const b = mk({ [AUTH_KEY]: "{not json" }); await b.store.load(); expect(b.store.get().user).toBeNull();
});
test("storage that throws degrades to memory", async () => {
  resetProviders({ delayMs: 0 });
  const bad = { getItem: async () => { throw new Error("x"); }, setItem: async () => { throw new Error("x"); }, removeItem: async () => { throw new Error("x"); } };
  const s = createAuthStore({ storage: bad, now: () => NOW }); await s.load();
  const r = await s.signInWith("google"); expect(r.status).toBe("needsAge");
  if (r.status === "needsAge") await s.confirmAge(r.pending);
  expect(s.get().user?.provider).toBe("google"); expect(s.get().ready).toBe(true);
});
test("new user: needs age sheet first, nothing is saved until confirmed", async () => {
  const { store, storage } = mk(); await store.load();
  const r = await store.signInWith("google");
  expect(r.status).toBe("needsAge"); expect(store.get().user).toBeNull(); expect(storage.m.size).toBe(0);
  if (r.status !== "needsAge") return;
  await store.confirmAge(r.pending);
  expect(store.get().user).toEqual({ displayName: "Demo Google", email: "demo.google@example.com", provider: "google", ageAt: NOW });
  expect(JSON.parse(storage.m.get(AUTH_KEY) as string)).toEqual({ displayName: "Demo Google", email: "demo.google@example.com", provider: "google", ageOk: true, ageAt: NOW });
  expect(storage.m.size).toBe(1);
});
test("apple relay email, no name -> neutral name", async () => {
  const { store } = mk(); await store.load();
  const r = await store.signInWith("apple"); if (r.status !== "needsAge") throw new Error("x");
  await store.confirmAge(r.pending);
  expect(store.get().user?.displayName).toBe("Member"); expect(store.get().user?.provider).toBe("apple");
});
test("returning user (same provider + email already signed in) skips the age sheet", async () => {
  const { store } = mk({ [AUTH_KEY]: JSON.stringify({ ...saved, email: "demo.google@example.com" }) }); await store.load();
  expect((await store.signInWith("google")).status).toBe("signedIn");
});
test("email provider with code", async () => {
  const { store } = mk(); await store.load();
  await expect(store.signInWith("email", { email: "a@b.co", code: "1" })).rejects.toThrow("err_otp_invalid");
  const r = await store.signInWith("email", { email: "A@b.co", code: "123456" }); if (r.status !== "needsAge") throw new Error("x");
  await store.confirmAge(r.pending);
  expect(store.get().user).toMatchObject({ email: "a@b.co", displayName: "a", provider: "email" });
});
test("cancel is not an error and changes nothing", async () => {
  const { store } = mk(); await store.load();
  const r = await store.signInWith("google", undefined, createMockProvider("google", { delayMs: 0, outcome: "cancel" }));
  expect(r).toEqual({ status: "cancelled" }); expect(store.get().user).toBeNull();
});
test("provider failure rejects with generic key; invalid provider result rejected", async () => {
  const { store } = mk(); await store.load();
  await expect(store.signInWith("google", undefined, createMockProvider("google", { delayMs: 0, outcome: "error" }))).rejects.toThrow("err_generic");
  const junk = { id: "google" as const, labelKey: "x", start: async () => ({ provider: "google", subject: "bad subject!" } as any) };
  await expect(store.signInWith("google", undefined, junk)).rejects.toThrow("err_generic");
});
test("double-tap protection: a second call while one is running is ignored", async () => {
  const { store } = mk(); await store.load();
  const slow = { id: "google" as const, labelKey: "x", start: () => new Promise<any>((r) => setTimeout(() => r({ provider: "google", subject: "s1", isNewUser: true }), 10)) };
  const [a, b] = await Promise.all([store.signInWith("google", undefined, slow), store.signInWith("google", undefined, slow)]);
  expect([a.status, b.status].sort()).toEqual(["busy", "needsAge"]);
});
test("signOut, guest and deleteAccount remove the stored entry", async () => {
  for (const act of ["signOut", "continueAsGuest", "deleteAccount"] as const) {
    const { store, storage } = mk({ [AUTH_KEY]: JSON.stringify(saved) }); await store.load();
    expect(store.get().user).not.toBeNull();
    await store[act]();
    expect(store.get().user).toBeNull(); expect(storage.m.has(AUTH_KEY)).toBe(false);
  }
});
test("subscribers notified; snapshot stable between changes", async () => {
  const { store } = mk(); let n = 0; const off = store.subscribe(() => n++);
  const a = store.get(); expect(store.get()).toBe(a); await store.load(); expect(n).toBeGreaterThan(0); off();
});
