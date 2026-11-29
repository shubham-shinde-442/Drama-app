import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isLastPlayable, nextActionFor, homeTargetFor, isOpenFor, showMoney, resetProgressOnly } from "../core/flow.js";
import { nextAction, homeTarget } from "../core/progress.js";
import { defaultState } from "../core/state.js";
import { sampleCatalog } from "./helpers.mjs";

const cat = (m) => { const c = sampleCatalog(); if (m) c.series.monetization = m; return c; };
const none = { weeklyUntil: 0, episodes: [] };

test("nextActionFor: off goes straight to the next playable episode, soon stays soon", () => {
  const c = cat("off");
  assert.deepEqual(nextActionFor({ catalog: c, currentN: 2, entitlements: none, now: 1 }), { type: "play", n: 3 });
  assert.deepEqual(nextActionFor({ catalog: c, currentN: 3, entitlements: none, now: 1 }), { type: "soon", n: 4 });
  assert.deepEqual(nextActionFor({ catalog: c, currentN: 5, entitlements: none, now: 1 }), { type: "end", n: null });
});
test("nextActionFor: demo/live/absent equal progress.nextAction for every episode and entitlement", () => {
  for (const m of [undefined, "demo", "live"]) for (const ent of [none, { weeklyUntil: 9e9, episodes: [] }, { weeklyUntil: 0, episodes: [3] }]) {
    const c = cat(m);
    for (let n = 0; n <= 6; n++) assert.deepEqual(nextActionFor({ catalog: c, currentN: n, entitlements: ent, now: 1000 }), nextAction({ catalog: c, currentN: n, entitlements: ent, now: 1000 }), `${m} ${n}`);
  }
});
test("nextActionFor: demo gives paywall for locked next", () => {
  assert.deepEqual(nextActionFor({ catalog: cat("demo"), currentN: 2, entitlements: none, now: 1 }), { type: "paywall", n: 3 });
});
test("homeTargetFor: matches progress.homeTarget in demo, ignores locks when off", () => {
  const st = (o) => ({ ...defaultState(), ...o });
  for (const m of [undefined, "demo"]) for (const s of [st({}), st({ last: 2 }), st({ last: 2, progress: { 2: 10 } }), st({ last: 1, progress: { 1: 5 } })])
    assert.deepEqual(homeTargetFor({ catalog: cat(m), state: s, now: 1 }), homeTarget({ catalog: cat(m), state: s, now: 1 }));
  assert.deepEqual(homeTargetFor({ catalog: cat("off"), state: st({ last: 2 }), now: 1 }), { n: 3, kind: "continue" }, "off: ep3 is not locked");
  assert.deepEqual(homeTargetFor({ catalog: cat("demo"), state: st({ last: 2 }), now: 1 }), { n: 1, kind: "again" });
});
test("isOpenFor / showMoney / resetProgressOnly", () => {
  assert.equal(isOpenFor(cat("off"), cat().episodes[2], none, 1), true);
  assert.equal(isOpenFor(cat("off"), cat().episodes[3], none, 1), false);
  assert.equal(isOpenFor(cat("demo"), cat().episodes[2], none, 1), false);
  assert.equal(showMoney(cat("off")), false); assert.equal(showMoney(cat("demo")), true); assert.equal(showMoney(cat()), true);
  const s = { ...defaultState(), last: 2, progress: { 2: 9 }, entitlements: { weeklyUntil: 5, episodes: [3] } };
  const r = resetProgressOnly(s);
  assert.equal(r.last, null); assert.deepEqual(r.progress, {}); assert.deepEqual(r.entitlements, s.entitlements, "entitlements kept");
});
test("shared contract: flow.cases.json (nextAction / homeTarget / resetProgressOnly)", () => {
  const f = JSON.parse(readFileSync(new URL("../../shared/contract/flow.cases.json", import.meta.url), "utf8"));
  assert.ok(f.cases.length >= 100);
  for (const k of f.cases) {
    const catalog = JSON.parse(JSON.stringify(f.catalog)); if (k.monetization) catalog.series.monetization = k.monetization;
    for (let n = 0; n <= 6; n++) assert.deepEqual(nextActionFor({ catalog, currentN: n, entitlements: k.state.entitlements, now: f.now }), k.expect.nextAction[n], `${k.name} next(${n})`);
    assert.deepEqual(homeTargetFor({ catalog, state: { ...defaultState(), ...k.state }, now: f.now }), k.expect.homeTarget, `${k.name} homeTarget`);
  }
  for (const k of f.resetCases) assert.deepEqual(resetProgressOnly(k.state), k.expect, k.name);
});

test("isLastPlayable: Next is hidden when the next episode is soon or missing, shown when it plays or hits the paywall", () => {
  const c = cat("off"), a = (n, cc = c) => isLastPlayable({ catalog: cc, currentN: n, entitlements: none, now: 1 });
  assert.equal(a(1), false); assert.equal(a(2), false);
  assert.equal(a(3), true);  // next is "soon"
  assert.equal(a(5), true);  // no next
  assert.equal(isLastPlayable({ catalog: cat("demo"), currentN: 2, entitlements: none, now: 1 }), false); // next is locked, not a dead end
  assert.equal(isLastPlayable({ catalog: c, currentN: 99, entitlements: none, now: 1 }), true);
});
