// W1-01 (ADR-010 decision 4): one copy source. app/data/copy.json is the source, native/src/data/copy.json a byte-identical
// mirror written by `node scripts/sync-copy.mjs`; every board string in shared/contract/copy.board.cases.json must match.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const raw = (rel) => readFileSync(new URL(rel, import.meta.url));
const webBytes = raw("../data/copy.json"), nativeBytes = raw("../../native/src/data/copy.json");
const copy = JSON.parse(webBytes.toString("utf8"));
const board = JSON.parse(raw("../../shared/contract/copy.board.cases.json").toString("utf8"));

// Keys allowed to hold `[` + a capital letter (money-on / legal placeholder text). Empty today; add a key here with a reason.
const BRACKET_OK = new Set([]);
const NOT_VARIANTS = new Set(["ep_tag_free", "meta_free"]); // "Free" labels, not `_free` variants (copy.test.mjs, review F3; meta_free = spec 5.1)

test("native mirror is byte-identical to app/data/copy.json (run node scripts/sync-copy.mjs)", () => {
  assert.ok(webBytes.equals(nativeBytes), "native/src/data/copy.json differs: run node scripts/sync-copy.mjs");
});
test("copy is a flat object of string values", () => {
  assert.ok(copy && typeof copy === "object" && !Array.isArray(copy));
  for (const k of Object.keys(copy)) assert.equal(typeof copy[k], "string", k);
});
test("board cases: shape, unique keys, and copy[key] === text", () => {
  assert.equal(typeof board._doc, "string");
  assert.ok(Array.isArray(board.cases) && board.cases.length >= 250, "every spec 5.1 row is a case");
  const seen = new Set();
  for (const c of board.cases) {
    assert.ok(typeof c.key === "string" && typeof c.text === "string" && typeof c.board === "string", JSON.stringify(c));
    assert.ok(!seen.has(c.key), `duplicate case ${c.key}`); seen.add(c.key);
    if (c.pending) continue; // value owned by a later WP (report reasons: W1-07)
    assert.equal(copy[c.key], c.text, c.key);
  }
});
test("board cases: app name and the Q14 web privacy variants", () => {
  assert.equal(copy.app_name, "DramaClips");
  assert.equal(copy.privacy_b4_web, "Reminders are saved on this device. No email or number is collected.");
  assert.equal(copy.privacy_b6_web, "Once hosted, the server sees your IP address, like any website.");
});
test("no value shows bracket placeholder text ([ + capital letter)", () => {
  for (const k of Object.keys(copy)) if (!BRACKET_OK.has(k)) assert.ok(!/\[[A-Z]/.test(copy[k]), `${k}: ${copy[k]}`);
});
test("every _free / _free_noacct / _native variant has a base key", () => {
  for (const k of Object.keys(copy)) {
    if (NOT_VARIANTS.has(k)) continue;
    const m = k.match(/^(.+?)(_free_noacct|_free|_native)$/);
    if (m) assert.ok(m[1] in copy, `${k} has no base key ${m[1]}`);
  }
});
