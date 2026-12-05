// W1-01 (ADR-010 decision 4): native/src/data/copy.json is a byte-identical mirror of app/data/copy.json
// (written by `node scripts/sync-copy.mjs`); every board string in shared/contract/copy.board.cases.json must match.
import { readFileSync } from "fs";
import { join } from "path";
import assert from "../testing/assert";
import copyJson from "../data/copy.json";
import { t } from "../data/copy";

const webBytes = readFileSync(join(__dirname, "../../../app/data/copy.json"));
const nativeBytes = readFileSync(join(__dirname, "../data/copy.json"));
const board = JSON.parse(readFileSync(join(__dirname, "../../../shared/contract/copy.board.cases.json"), "utf8")) as {
  _doc: string; cases: { key: string; text: string; board: string; pending?: string }[];
};
const copy = copyJson as Record<string, string>;

// Keys allowed to hold `[` + a capital letter (money-on / legal placeholder text). Empty today; add a key here with a reason.
const BRACKET_OK = new Set<string>([]);
const NOT_VARIANTS = new Set(["ep_tag_free", "meta_free"]); // "Free" labels, not `_free` variants

test("native mirror is byte-identical to app/data/copy.json (run node scripts/sync-copy.mjs)", () => {
  assert.ok(webBytes.equals(nativeBytes), "native/src/data/copy.json differs: run node scripts/sync-copy.mjs");
});
test("copy is a flat object of string values", () => {
  for (const k of Object.keys(copy)) assert.equal(typeof copy[k], "string", k);
});
test("board cases: shape, unique keys, and copy[key] === text (via t())", () => {
  assert.equal(typeof board._doc, "string");
  assert.ok(Array.isArray(board.cases) && board.cases.length >= 250, "every spec 5.1 row is a case");
  const seen = new Set<string>();
  for (const c of board.cases) {
    assert.ok(typeof c.key === "string" && typeof c.text === "string" && typeof c.board === "string", JSON.stringify(c));
    assert.ok(!seen.has(c.key), `duplicate case ${c.key}`); seen.add(c.key);
    if (c.pending) continue; // value owned by a later WP (report reasons: W1-07)
    assert.equal(copy[c.key], c.text, c.key);
    if (!/\{[a-z]+\}/.test(c.text)) assert.equal(t(c.key), c.text, c.key);
  }
});
test("app name is DramaClips; Q14 web privacy variants exist", () => {
  assert.equal(t("app_name"), "DramaClips");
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
