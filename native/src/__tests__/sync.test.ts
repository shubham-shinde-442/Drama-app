import { readFileSync, readdirSync } from "fs";
import { join } from "path";
import * as S from "../core/sync";
import { FakeAuthPort, FakeServer, FakeSyncPort } from "../core/fakes";

// Same cases as app/tests/sync.test.mjs (web twin). assert shim keeps the two files line-for-line comparable.
const assert = {
  deepEqual: (a: any, b: any, m?: string) => expect({ m, a }).toEqual({ m, a: b }),
  equal: (a: any, b: any, m?: string) => expect({ m, a }).toEqual({ m, a: b }),
  ok: (v: any, m?: string) => expect({ m, v: !!v }).toEqual({ m, v: true }),
};
const DIR = join(__dirname, "../../../shared/contract");
const read = (p: string) => readFileSync(p, "utf8");
const fx = (n: string) => JSON.parse(read(join(DIR, n)));
const merge = fx("sync.merge.cases.json"), st = fx("sync.state.cases.json"), first = fx("sync.firstsignin.cases.json"), wire = fx("sync.wire.cases.json"), del = fx("delete.flow.cases.json");
const meta = (o = {}) => ({ ...S.newSyncMeta("client-0001"), ...o });
const expand = (v) => Array.isArray(v) ? v.map(expand) : v && typeof v === "object" ? ("$repeat" in v ? Array.from({ length: v.$repeat }, () => structuredClone(v.item)) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, expand(x)]))) : v;
const J = (x) => JSON.parse(JSON.stringify(x));

test("every sync.*/delete.* fixture file is used by this suite (and listed here)", () => {
  const files = readdirSync(DIR).filter((f) => /^(sync\..*|delete\.flow)\.cases\.json$/.test(f)).sort();
  assert.deepEqual(files, ["delete.flow.cases.json", "sync.firstsignin.cases.json", "sync.merge.cases.json", "sync.state.cases.json", "sync.wire.cases.json"]);
  assert.ok(merge.cases.length >= 40 && st.noteCases.length >= 15 && st.applyCases.length >= 12 && first.cases.length >= 12 && del.cases.length >= 15);
});

test("shared contract: sync.merge", () => {
  for (const c of merge.cases) assert.deepEqual(J(S.mergeRecord(c.local, c.remote, c.serverNow)), c.expect, c.name);
});
test("merge is commutative and idempotent on valid records", () => {
  for (const c of merge.cases) {
    const a = S.sanitizeRecord(c.local), b = S.sanitizeRecord(c.remote);
    if (!a || !b || a.key !== b.key) continue;
    const ab = S.mergeRecord(a, b, c.serverNow).winner, ba = S.mergeRecord(b, a, c.serverNow).winner;
    assert.deepEqual(ab, ba, c.name);
    assert.deepEqual(S.mergeRecord(ab, ab, c.serverNow), { winner: ab, changedLocal: false }, c.name);
  }
});

test("shared contract: sync.state noteLocalChange", () => {
  for (const c of st.noteCases) {
    const m0 = meta(c.meta), frozen = J(m0);
    const m = S.noteLocalChange(c.prev, c.next, m0, c.seriesId, c.now);
    assert.deepEqual(m0, frozen, c.name + " (input not mutated)");
    assert.deepEqual(m.fields, { ...(c.meta?.fields ?? {}), ...c.expect.fields }, c.name);
    assert.deepEqual(m.dirty, c.expect.dirty.length || c.meta?.dirty ? c.expect.dirty : [], c.name);
  }
});
test("shared contract: sync.state applyRecords", () => {
  for (const c of st.applyCases) {
    const m0 = meta(c.meta), s0 = J(c.state);
    const r = S.applyRecords(c.state, m0, c.remote, c.seriesId, c.now);
    assert.deepEqual(c.state, s0, c.name + " (state not mutated)");
    assert.deepEqual(r.state, c.expect.state, c.name);
    assert.deepEqual(r.meta.dirty, c.expect.dirty, c.name);
    for (const [k, v] of Object.entries(c.expect.fields ?? {})) assert.deepEqual(r.meta.fields[k], v, c.name + " " + k);
  }
});
test("applyRecords converges for any order and duplicates", () => {
  const recs = [3, 1, 2].flatMap((n) => [{ key: `progress/room12/${n}`, value: n * 10, t: 100 + n }, { key: `progress/room12/${n}`, value: 1, t: 50 }, { key: `progress/room12/${n}`, value: null, deleted: true, t: n === 2 ? 500 : 5 }, { key: `like/room12/${n}`, value: n % 2 === 0, t: 7 }]);
  const base = { last: null, progress: {}, likes: [], myList: false };
  const ref = S.applyRecords(base, meta(), recs, "room12", 1e6).state;
  for (let seed = 1; seed <= 25; seed++) {
    const shuffled = [...recs, ...recs].sort((a, b) => ((a.key.length * seed + a.t * 7 + (a.value ?? 0)) % 11) - ((b.key.length * seed + b.t * 7 + (b.value ?? 0)) % 11) || seed % 2 - 0.5);
    let s = S.applyRecords(base, meta(), shuffled, "room12", 1e6);
    s = S.applyRecords(s.state, s.meta, recs, "room12", 1e6); // replay
    assert.deepEqual(s.state, ref, "seed " + seed);
  }
});

test("shared contract: sync.firstsignin", () => {
  for (const c of first.cases) {
    const m0 = meta(c.meta), l0 = J(c.local);
    const r = S.firstSignInMerge(c.local, c.remote, m0, c.seriesId, c.now, c.opts);
    assert.deepEqual(c.local, l0, c.name + " (local not mutated)");
    assert.deepEqual(r.state, c.expect.state, c.name);
    assert.deepEqual(r.toPush, c.expect.toPush, c.name);
    assert.deepEqual(r.meta.dirty, c.expect.dirty, c.name);
    assert.equal(r.backup, c.expect.backup, c.name);
    assert.equal(r.reset, c.expect.reset, c.name);
    assert.equal(r.meta.migrated, true, c.name);
    assert.equal(r.meta.userId, c.expect.userId ?? null, c.name);
  }
});
test("firstSignInMerge: dirty records equal toPush (what is pushed is what is stamped)", () => {
  const c = first.cases[0];
  const r = S.firstSignInMerge(c.local, c.remote, meta(c.meta), c.seriesId, c.now, c.opts);
  assert.deepEqual(S.dirtyRecords(r.state, r.meta, c.seriesId), r.toPush);
});

test("shared contract: sync.wire records", () => {
  for (const c of wire.records) assert.deepEqual(S.sanitizeRecord(c.input), c.expect, c.name);
});
test("shared contract: sync.wire pull / push / errors", () => {
  for (const c of wire.pull) {
    const r = S.sanitizePullResult(expand(c.input));
    if (c.expect.count !== undefined) { assert.equal(r.ok, true, c.name); assert.equal(r.value.records.length, c.expect.count, c.name); } else assert.deepEqual(r, c.expect, c.name);
  }
  for (const c of wire.push) assert.deepEqual(S.sanitizePushResult(expand(c.input)), c.expect, c.name);
  for (const c of wire.errors) assert.deepEqual(S.sanitizeError(c.input), c.expect, c.name);
});
test("shared contract: sync.wire batches and meta", () => {
  for (const c of wire.batches) {
    const r = S.prepareBatches(expand(c.input));
    assert.deepEqual({ sizes: r.batches.map((b) => b.length), dropped: r.dropped }, c.expect, c.name);
  }
  const big = S.prepareBatches(Array.from({ length: 1000 }, (_, i) => ({ key: `progress/room12/${i % 9999 + 1}`, value: 86400, t: Number.MAX_SAFE_INTEGER })));
  for (const b of big.batches) assert.ok(JSON.stringify(b).length < S.MAX_BATCH_BYTES);
  for (const c of wire.meta) {
    const m = S.sanitizeMeta(c.input, "fallback-client");
    assert.deepEqual({ clientId: m.clientId, userId: m.userId, fields: m.fields, dirty: m.dirty, cursor: m.cursor, migrated: m.migrated, failures: m.failures, retryAt: m.retryAt, paused: m.paused }, c.expect, c.name);
    assert.equal(m.v, 1);
  }
});
test("shared contract: sync.wire schedule", () => {
  for (const c of wire.schedule.backoff) assert.equal(S.nextBackoffMs(c.attempt), c.ms, String(c.attempt));
  for (const c of wire.schedule.plan) assert.equal(S.planSync(meta(c.meta), c.online, c.now), c.expect, c.name);
  for (const c of wire.schedule.failures) {
    const m = S.noteSyncFailure(meta(c.meta), c.err, c.now);
    assert.deepEqual({ failures: m.failures, retryAt: m.retryAt, paused: m.paused }, c.expect, c.name);
  }
  assert.deepEqual(S.noteSyncSuccess(meta({ failures: 3, retryAt: 9, paused: "unauthorized" })).paused, null);
});

test("applyPushResult: accepted/stale/invalid leave dirty; stale and invalid are reported", () => {
  const m = meta({ dirty: ["like/room12/1", "myList/room12", "progress/room12/2", "progress/room12/3"] });
  const r = S.applyPushResult(m, { accepted: ["like/room12/1"], rejected: [{ key: "myList/room12", kind: "stale" }, { key: "progress/room12/2", kind: "invalid" }], cursor: "1", serverNow: 1 });
  assert.deepEqual(r.meta.dirty, ["progress/room12/3"]);
  assert.deepEqual(r.stale, ["myList/room12"]); assert.deepEqual(r.invalid, ["progress/room12/2"]);
  assert.equal(r.meta.cursor, null, "a push never advances the pull cursor");
});
test("safeCall maps a throwing adapter to unknown", async () => {
  assert.deepEqual(await S.safeCall(async () => { throw new Error("boom"); }), { ok: false, kind: "unknown" });
  assert.deepEqual(await S.safeCall(async () => ({ ok: true, value: 1 })), { ok: true, value: 1 });
});
test("sync core has no I/O imports", () => {
  const src = readFileSync(join(__dirname, "../core/sync.ts"), "utf8").replace(/^import type .*$/gm, "");
  assert.ok(!/^import /m.test(src), "sync.ts imports no runtime module");
  assert.ok(!/\b(fetch|localStorage|XMLHttpRequest|document|window|Date\.now|Math\.random|setTimeout)\b/.test(src.replace(/\/\/.*$/gm, "")));
});

test("shared contract: delete.flow", () => {
  for (const c of del.cases) assert.deepEqual(S.evaluateDelete(c.input), c.expect, c.name);
});

// ---- fakes
const rec = (n, v, t) => ({ key: `progress/room12/${n}`, value: v, t });
const mk = (now = 1000000) => { const clock = { now }; const server = new FakeServer(() => clock.now); return { clock, server, sync: new FakeSyncPort(server, "u1") }; };
test("fake sync port: push, pull by cursor, idempotent retry, stale, clamp, invalid", async () => {
  const { sync, clock } = mk();
  let r = await sync.push([rec(1, 5, 100), rec(2, 6, clock.now + 3 * 864e5), { key: "bad", value: 1, t: 1 }], null);
  assert.deepEqual(r.value.accepted, ["progress/room12/1", "progress/room12/2"]);
  assert.deepEqual(r.value.rejected, [{ key: "bad", kind: "invalid" }]);
  r = await sync.push([rec(1, 5, 100), rec(1, 9, 50)], null);
  assert.deepEqual(r.value.accepted, ["progress/room12/1"], "same (key,t) accepted, no change");
  assert.deepEqual(r.value.rejected, [{ key: "progress/room12/1", kind: "stale" }]);
  const p = await sync.pull(null);
  assert.equal(p.value.records.find((x) => x.key.endsWith("/2")).t, clock.now, "server clamps far-future t");
  assert.equal((await sync.pull(p.value.cursor)).value.records.length, 0);
});
test("fake sync port: offline, queued failures, retryAfter, partial failure then idempotent retry", async () => {
  const { sync } = mk();
  sync.setOffline(true);
  assert.deepEqual(await sync.pull(null), { ok: false, kind: "offline" });
  sync.setOffline(false);
  sync.failNext("rate_limited", 1, 3000);
  assert.deepEqual(await sync.push([rec(1, 1, 5)], null), { ok: false, kind: "rate_limited", retryAfterMs: 3000 });
  assert.equal((await sync.push([rec(1, 1, 5)], null)).ok, true, "failure was one-shot");
  sync.partial = { afterRecords: 1, failure: { kind: "server" } };
  assert.equal((await sync.push([rec(2, 1, 5), rec(3, 1, 5)], null)).ok, false);
  assert.equal((await sync.pull(null)).value.records.length, 2, "first record of the failed push was applied");
  sync.partial = null;
  const retry = await sync.push([rec(2, 1, 5), rec(3, 1, 5)], null);
  assert.deepEqual(retry.value.accepted.length, 2);
  assert.equal((await sync.pull(null)).value.records.length, 3, "no duplicates");
});
test("fake sync port: two devices converge through core merge only", async () => {
  const { server } = mk();
  const a = new FakeSyncPort(server, "u1"), b = new FakeSyncPort(server, "u1");
  await a.push([rec(3, 40, 100)], null); await b.push([rec(3, 10, 200)], null);
  const pa = (await a.pull(null)).value;
  const r = S.applyPull({ last: null, progress: { 3: 40 } }, meta({ fields: { "progress/room12/3": { t: 100 } } }), pa, "room12");
  assert.deepEqual(r.state.progress, { 3: 10 }); assert.equal(r.meta.cursor, pa.cursor);
});
test("fake sync port: deleteAllData is immediate, idempotent, then unauthorized; records logged", async () => {
  const { sync, server } = mk();
  await sync.push([rec(1, 1, 5)], null);
  assert.equal((await sync.deleteAllData()).ok, true);
  assert.equal((await sync.deleteAllData()).ok, true);
  assert.equal(server.rows.has("u1"), false);
  assert.deepEqual(await sync.pull(null), { ok: false, kind: "unauthorized" });
  assert.deepEqual(sync.calls.map((c) => c.method), ["push", "deleteAllData", "deleteAllData", "pull"]);
});
test("fake auth port: sign in/out, cancel, failures, offline, onChange, external sign-out", async () => {
  const a = new FakeAuthPort("u9", () => 5);
  const seen = []; const off = a.onChange((s) => seen.push(s && s.userId));
  assert.equal(await a.current(), null);
  assert.deepEqual((await a.signIn("email_code")).value, { userId: "u9", provider: "email_code", createdAt: 5 });
  a.externalSignOut(); a.signInResult = { ok: true, value: { cancelled: true } };
  assert.deepEqual((await a.signIn("apple")).value, { cancelled: true });
  a.signInResult = null; a.setOffline(true);
  assert.deepEqual(await a.signIn("google"), { ok: false, kind: "offline" });
  assert.equal(await a.current(), null, "current() answers offline");
  a.setOffline(false); await a.signIn("google"); off(); await a.signOut();
  assert.deepEqual(seen, ["u9", null, "u9"]);
  a.failures.deleteIdentity = { kind: "server" };
  assert.deepEqual(await a.deleteIdentity(), { ok: false, kind: "server" });
});
test("evaluateDelete agrees with a driver using the fakes", async () => {
  for (const c of del.cases) {
    const i = c.input;
    if (!i.online || i.reauth === "cancelled" || i.deleteIdentity === undefined) continue; // offline / cancelled / missing-outcome cases are pure-decision only
    const { sync } = mk(); const auth = new FakeAuthPort("u1", () => 1, true);
    if (i.reauth && i.reauth !== "ok") auth.failures.reauthenticate = { kind: i.reauth };
    if (i.deleteData && i.deleteData !== "ok") sync.failMethod("deleteAllData", { kind: i.deleteData });
    if (i.deleteIdentity && i.deleteIdentity !== "ok") auth.failures.deleteIdentity = { kind: i.deleteIdentity };
    const outcome = (r) => (r.ok ? "ok" : r.kind);
    const o = { online: true, clearLocal: i.clearLocal, resume: i.resume };
    if (i.resume !== "identity") { o.reauth = outcome(await auth.reauthenticate()); if (o.reauth === "ok") o.deleteData = outcome(await sync.deleteAllData()); }
    if (i.resume === "identity" || o.deleteData === "ok") o.deleteIdentity = outcome(await auth.deleteIdentity());
    assert.deepEqual(S.evaluateDelete(o), c.expect, c.name);
  }
});

test("app/core/sync.js and fakes.js are exactly the transpile of the TypeScript sources (no drift)", () => {
  const ts = require("typescript");
  for (const f of ["sync", "fakes"]) {
    const src = readFileSync(join(__dirname, "../core/" + f + ".ts"), "utf8");
    const js = ts.transpileModule(src, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, removeComments: false } }).outputText.replace(/from "\.\/sync"/g, 'from "./sync.js"');
    const web = readFileSync(join(__dirname, "../../../app/core/" + f + ".js"), "utf8").replace(/^\/\/ GENERATED[^\n]*\n/, "");
    assert.ok(web === js, f + ".js differs from " + f + ".ts: regenerate it");
  }
});
