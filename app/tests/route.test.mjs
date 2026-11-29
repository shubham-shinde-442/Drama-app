import test from "node:test";
import assert from "node:assert/strict";
import { parseHash, buildHash, resolveRoute, backPlan } from "../core/router.js";
import { sampleCatalog } from "./helpers.mjs";

test("parseHash valid routes", () => {
  assert.deepEqual(parseHash(""), { name: "home", invalid: false });
  assert.deepEqual(parseHash("#"), { name: "home", invalid: false });
  assert.deepEqual(parseHash("#/"), { name: "home", invalid: false });
  assert.deepEqual(parseHash("#/watch/3"), { name: "watch", n: 3, invalid: false });
  assert.deepEqual(parseHash("#/unlock/12"), { name: "unlock", n: 12, invalid: false });
  assert.deepEqual(parseHash("#/watch/3/"), { name: "watch", n: 3, invalid: false });
  assert.deepEqual(parseHash("/watch/3"), { name: "watch", n: 3, invalid: false }, "no leading #");
});
test("parseHash invalid -> home flagged invalid", () => {
  for (const h of ["#/watch", "#/watch/", "#/watch/0", "#/watch/-1", "#/watch/1.5", "#/watch/abc", "#/watch/02",
    "#/watch/1/2", "#/nope", "#/unlock/x", "#/watch/99999999999999999999", "#/WATCH/1", "#//", "#/watch/%00", null, undefined, 5, {}]) {
    const r = parseHash(h);
    assert.equal(r.name, "home", String(h));
    assert.equal(r.invalid, true, String(h));
  }
});
test("buildHash", () => {
  assert.equal(buildHash({ name: "home" }), "#/");
  assert.equal(buildHash({ name: "watch", n: 3 }), "#/watch/3");
  assert.equal(buildHash({ name: "unlock", n: 4 }), "#/unlock/4");
  assert.equal(buildHash({ name: "watch", n: 0 }), "#/");
  assert.equal(buildHash({ name: "watch", n: "x" }), "#/");
  assert.equal(buildHash({ name: "bogus", n: 1 }), "#/");
  assert.equal(buildHash(null), "#/");
});
test("round trip", () => {
  for (const r of [{ name: "home" }, { name: "watch", n: 7 }, { name: "unlock", n: 2 }]) {
    const p = parseHash(buildHash(r));
    assert.equal(p.name, r.name); assert.equal(p.n, r.n);
  }
});
test("resolveRoute: reconcile with catalog + entitlements", () => {
  const cat = sampleCatalog(), none = { weeklyUntil: 0, episodes: [] }, now = 1000;
  const r = (route, ent = none) => resolveRoute(route, cat, ent, now);
  assert.deepEqual(r({ name: "home" }), { name: "home" });
  assert.deepEqual(r({ name: "watch", n: 1 }), { name: "watch", n: 1 });
  assert.deepEqual(r({ name: "watch", n: 3 }), { name: "unlock", n: 3 }, "locked -> unlock");
  assert.deepEqual(r({ name: "watch", n: 3 }, { weeklyUntil: 5000, episodes: [] }), { name: "watch", n: 3 });
  assert.deepEqual(r({ name: "watch", n: 4 }), { name: "home" }, "coming soon -> home");
  assert.deepEqual(r({ name: "watch", n: 99 }), { name: "home" }, "unknown -> home");
  assert.deepEqual(r({ name: "unlock", n: 3 }), { name: "unlock", n: 3 });
  assert.deepEqual(r({ name: "unlock", n: 1 }), { name: "watch", n: 1 }, "already open -> watch (race)");
  assert.deepEqual(r({ name: "unlock", n: 4 }), { name: "home" });
  assert.deepEqual(r({ name: "unlock", n: 99 }), { name: "home" });
  assert.deepEqual(resolveRoute({ name: "watch", n: 1 }, null, none, now), { name: "home" }, "no catalog");
});

test("legal routes #/terms and #/privacy", () => {
  assert.deepEqual(parseHash("#/terms"), { name: "terms", invalid: false });
  assert.deepEqual(parseHash("#/privacy/"), { name: "privacy", invalid: false });
  assert.equal(parseHash("#/terms/1").invalid, true);
  assert.equal(parseHash("#/Terms").invalid, true);
  assert.equal(buildHash({ name: "terms" }), "#/terms");
  assert.equal(buildHash({ name: "privacy" }), "#/privacy");
  const cat = sampleCatalog();
  assert.deepEqual(resolveRoute({ name: "terms" }, cat, { weeklyUntil: 0, episodes: [] }, 1), { name: "terms" });
  assert.deepEqual(resolveRoute({ name: "privacy" }, null, null, 1), { name: "privacy" }, "legal pages work without a catalog");
});

test("backPlan: history.back only when the app pushed entries", () => {
  assert.equal(backPlan(1), "back"); assert.equal(backPlan(3), "back");
  for (const d of [0, -1, NaN, undefined, null, "2"]) assert.equal(backPlan(d), "replace-home");
});

test("resolveRoute with monetization off: unlock plays, soon stays home, no unlock route ever", () => {
  const cat = sampleCatalog(); cat.series.monetization = "off";
  const none = { weeklyUntil: 0, episodes: [] }, r = (route) => resolveRoute(route, cat, none, 1000);
  assert.deepEqual(r({ name: "unlock", n: 3 }), { name: "watch", n: 3 }, "#/unlock/3 just plays");
  assert.deepEqual(r({ name: "watch", n: 3 }), { name: "watch", n: 3 }, "no lock");
  assert.deepEqual(r({ name: "unlock", n: 5 }), { name: "watch", n: 5 });
  assert.deepEqual(r({ name: "unlock", n: 4 }), { name: "home" }, "soon -> home");
  assert.deepEqual(r({ name: "watch", n: 4 }), { name: "home" });
  assert.deepEqual(r({ name: "unlock", n: 99 }), { name: "home" });
});
test("resolveRoute: demo and live behave the same (locked -> unlock)", () => {
  for (const m of ["demo", "live", undefined]) {
    const cat = sampleCatalog(); if (m) cat.series.monetization = m;
    assert.deepEqual(resolveRoute({ name: "watch", n: 3 }, cat, { weeklyUntil: 0, episodes: [] }, 1), { name: "unlock", n: 3 }, String(m));
  }
});
