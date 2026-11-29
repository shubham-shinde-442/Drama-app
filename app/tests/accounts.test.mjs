import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { accountsEnabled, accountsFromValue } from "../core/accounts.js";

const doc = (content) => ({ querySelector: () => (content === undefined ? null : { getAttribute: () => content }) });
test("only literal true enables accounts", () => {
  assert.equal(accountsEnabled(doc("true")), true);
  assert.equal(accountsFromValue(true), true);
  for (const v of ["True", "TRUE", " true", "1", "yes", "", "false", null, undefined, 1, {}, []]) assert.equal(accountsFromValue(v), false, String(v));
});
test("default off: no document, no meta, throwing document", () => {
  assert.equal(accountsEnabled(undefined), false);
  assert.equal(accountsEnabled(doc(undefined)), false);
  assert.equal(accountsEnabled({ querySelector() { throw new Error("x"); } }), false);
});
test("shipped index.html does not enable accounts and has no sign-in UI", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(!/name="r12-accounts"[^>]*content="true"/.test(html));
  assert.ok(!/sign.?in|log.?in|create account/i.test(html));
});
