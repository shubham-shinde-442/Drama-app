import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const read = (rel) => readFileSync(new URL(rel, import.meta.url), "utf8");
const copy = JSON.parse(read("../data/copy.json"));
const MONEY = /\b(coins?|pass(es)?|unlock\w*|lock(ed)?|paid|pay\w*|payments?|charg\w+|demo|buy|sell|purchas\w+|price\w*|refunds?|paywall|subscri\w+)\b/i;
// ep_tag_free and meta_free (spec 5.1 "Free" meta label) are labels, not variants of `ep_tag` / `meta` (known suffix collision, review F3; not renamed here).
const NOT_VARIANTS = new Set(["ep_tag_free", "meta_free"]);
const variants = Object.keys(copy).filter((k) => k.endsWith("_free") && !NOT_VARIANTS.has(k));

test("every _free variant has a base key and contains no money words (tm() serves these when monetization is off)", () => {
  assert.ok(variants.length >= 8);
  for (const k of variants) {
    assert.ok(k.slice(0, -5) in copy, `${k} has no base key`);
    assert.ok(!MONEY.test(copy[k]), `${k}: ${copy[k]}`);
  }
});
test("every tm()-served text key that mentions money has a _free variant", () => {
  // Keys rendered through tm() in app.js and every ui/*.js screen module must not leak money copy in off mode (W2-03: scan ui/ too).
  const uiDir = new URL("../ui/", import.meta.url);
  const ui = readdirSync(uiDir).filter((f) => f.endsWith(".js"));
  assert.ok(ui.includes("shell.js") && ui.length >= 15, "ui modules found");
  const srcs = [read("../app.js"), ...ui.map((f) => readFileSync(new URL(f, uiDir), "utf8"))];
  const served = new Set();
  for (const src of srcs) {
    for (const m of src.matchAll(/\btm\("([a-z_]+?)"[,)]/g)) served.add(m[1]);
    for (const m of src.matchAll(/\btm\(r\.name \+ "(_[a-z_]+)"\)/g)) for (const p of ["terms", "privacy"]) served.add(p + m[1]);
  }
  for (const k of served) assert.ok(!MONEY.test(copy[k + "_free"] ?? copy[k]), `${k} shows money words in off mode`);
});
test("page and manifest descriptions are neutral and keep the AI-generated disclosure", () => {
  const html = read("../index.html"), man = JSON.parse(read("../manifest.webmanifest"));
  const meta = html.match(/<meta name="description" content="([^"]*)"/)[1];
  for (const d of [meta, man.description]) {
    assert.ok(/AI-generated/.test(d), d);
    assert.ok(!/demo|payment|coins?|paywall/i.test(d), d);
  }
});
test("demo notice and paywall ship hidden; only applyMode(money on) reveals the notice", () => {
  const html = read("../index.html"), app = read("../app.js");
  assert.match(html, /<p id="demoNotice"[^>]*\bhidden\b/);
  assert.match(html, /<div id="paywall"[^>]*\bhidden\b/);
  assert.match(app, /if \(money\) \{ \$\("demoNotice"\)\.hidden = false;/);
});
// W2-03: the footer Reset button is gone; Reset is a row on Me + a sheet in ui/me.js (W2-21 re-enables against that module).
test.skip("reset button ships neutral (no money/demo words, no data-t) and applyMode sets its text in both modes (W2-21 re-enables)", () => {
  const html = read("../index.html"), app = read("../app.js");
  const m = html.match(/<button[^>]*id="resetBtn"[^>]*>([^<]*)<\/button>/);
  assert.ok(m && m[1].trim().length > 0, "reset button needs static text");
  assert.ok(!MONEY.test(m[0]), m[0]);
  assert.ok(!/data-t=/.test(m[0]), "data-t would fill it with demo copy before the catalog loads");
  const fn = app.slice(app.indexOf("function applyMode()"), app.indexOf("async function boot()"));
  assert.ok(fn.indexOf('$("resetBtn").textContent') < fn.indexOf("if (money)"), "text must be set before the money early-return");
});

test("free promise line: base empty (demo mode shows nothing), _free says it honestly without 'always' or a price", () => {
  assert.equal(copy.home_free_line, "");
  assert.match(copy.home_free_line_free, /^Free to watch for now\.$/);
  assert.ok(!/always|forever|\$|€|£|\d/i.test(copy.home_free_line_free));
});
// W2-03: the free line moves from index.html to ui/home.js (W2-10 re-enables against that module).
test.skip("free promise line ships hidden in the Home markup (W2-10 re-enables)", () => {
  assert.match(read("../index.html"), /<p id="freeLine"[^>]*\bhidden\b/);
});
test("web and native share the disclosure, age note, free line and catalog error wording", () => {
  const native = JSON.parse(read("../../native/src/data/copy.json"));
  for (const k of ["ai_footer", "age_note", "ai_badge", "ai_badge_series", "home_free_line", "home_free_line_free", "error_catalog_title", "error_catalog_body", "end_title", "end_body", "error_retry"]) {
    assert.equal(native[k], copy[k], k);
  }
  assert.ok(!/16/.test(native.age_note.replace("Suggested for ages 16 and up. ", "")), "no unreviewed age claim beyond the suggestion");
  assert.match(native.age_note, /No age rating has been reviewed yet\./);
});
