// Library selectors (core/library.js). NOT app/tests/library.test.mjs, which is a different (UI source) test.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateCatalog } from "../core/catalog.js";
import { sanitizeDevice } from "../core/device.js";
import { followingRows, likedRows, historyGroups, reminderRows, dueReminders, meValues, percentOf, APP_LANGUAGES } from "../core/library.js";

const f = JSON.parse(readFileSync(new URL("../../shared/contract/library.cases.json", import.meta.url), "utf8"));
const valid = (c) => { const r = validateCatalog(c); assert.equal(r.ok, true, JSON.stringify(r.errors)); return r.catalog; };
const cat = valid(f.catalogs.lib);
const stateOf = (k) => sanitizeDevice({ v: 2, ...(typeof k.state === "string" ? f.states[k.state] : k.state) }, 0);
const FNS = {
  followingRows: (s, k) => followingRows(cat, s, k.now),
  likedRows: (s) => likedRows(cat, s),
  historyGroups: (s, k) => historyGroups(cat, s, k.now, k.tz),
  reminderRows: (s) => reminderRows(cat, s),
  dueReminders: (s) => dueReminders(cat, s),
  meValues: (s) => meValues(cat, s),
};

test("shared contract: library.cases.json has >= 20 cases, every fn is known and covered", () => {
  assert.ok(f.cases.length >= 20);
  for (const k of f.cases) assert.ok(k.fn in FNS, k.name);
  for (const fn of Object.keys(FNS)) assert.ok(f.cases.some((k) => k.fn === fn), fn);
});
test("shared contract: every case", () => {
  for (const k of f.cases) assert.deepEqual(FNS[k.fn](stateOf(k), k), k.expect, `${k.fn}: ${k.name}`);
});
test("contract states survive sanitizeDevice unchanged (fixtures are valid v2 data)", () => {
  for (const [name, st] of Object.entries(f.states)) {
    const s = sanitizeDevice({ v: 2, ...st }, 0);
    for (const key of Object.keys(st)) assert.deepEqual(s[key], st[key], `${name}.${key}`);
  }
});
test("percentOf: null without a positive duration, clamped 0..100", () => {
  assert.equal(percentOf(19, 69), 28);
  assert.equal(percentOf(10, null), null);
  assert.equal(percentOf(10, 0), null);
  assert.equal(percentOf(null, 60), null);
  assert.equal(percentOf(500, 60), 100);
});
test("history: each row's percent is computed from its real position and duration", () => {
  const s = stateOf({ state: "history" });
  for (const g of historyGroups(cat, s, 1796464800000, 0)) for (const r of g.rows) assert.equal(r.percent, percentOf(r.position, r.duration));
});
test("meValues: language row stays hidden while English is the only app language", () => {
  assert.deepEqual(APP_LANGUAGES, ["en"]);
  assert.equal(meValues(cat, sanitizeDevice({ v: 2, settings: { captionLang: "fr" } }, 0)).language, null);
});
test("pure: inputs not mutated, same input same output", () => {
  const s = stateOf({ state: "history" }), before = JSON.stringify([cat, s]);
  assert.deepEqual(historyGroups(cat, s, 1796464800000, 330), historyGroups(cat, s, 1796464800000, 330));
  for (const fn of Object.values(FNS)) fn(s, { now: 1796464800000, tz: 0 });
  assert.equal(JSON.stringify([cat, s]), before);
});
test("no catalog -> empty rows, no throw", () => {
  const s = stateOf({ state: "reminders" });
  for (const c of [null, undefined, {}]) {
    assert.deepEqual(reminderRows(c, s), []); assert.deepEqual(dueReminders(c, s), []); assert.deepEqual(likedRows(c, s), []);
    assert.deepEqual(historyGroups(c, s, 0, 0), []); assert.deepEqual(followingRows(c, s, 0), []); assert.equal(meValues(c, s).remindersCount, 0);
  }
});
