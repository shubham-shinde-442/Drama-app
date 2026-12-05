// RT-15 (red-team 2026-11-29): a null / non-object / bad-typed copy.json must not leave a blank app.
// RT-11: web privacy text names likes and My List, and the reset dialog offers to clear them.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (rel) => readFileSync(new URL(rel, import.meta.url), "utf8");
const app = read("../app.js"), html = read("../index.html"), copy = JSON.parse(read("../data/copy.json"));

// The copy helpers in app.js are a self-contained block (no imports, no DOM) so they can be run here.
const BEGIN = "// ---- copy (pure) ----", END = "// ---- end copy ----";
const block = () => {
  const a = app.indexOf(BEGIN), b = app.indexOf(END);
  assert.ok(a >= 0 && b > a, "copy block markers missing in app.js");
  return app.slice(a, b);
};
const load = () => new Function(block() + "\nreturn { FALLBACK_COPY, validCopy, makeT };")();

test("RT-15: validCopy rejects null, arrays, primitives and string-less objects", () => {
  const { validCopy } = load();
  for (const v of [null, undefined, 5, "x", true, [], ["a"], {}, { a: 1, b: null, c: {} }]) assert.equal(validCopy(v), null, JSON.stringify(v));
});
test("RT-15: validCopy keeps only own string values (non-strings and __proto__ dropped)", () => {
  const { validCopy } = load();
  const v = validCopy(JSON.parse('{"ep_label":5,"a":"A","b":{"x":1},"__proto__":{"polluted":"y"},"c":["z"]}'));
  assert.deepEqual(Object.keys(v), ["a"]);
  assert.equal(v.a, "A"); assert.equal(({}).polluted, undefined); assert.equal(v.polluted, undefined);
});
test("RT-15 PoC: t() never throws and always returns a string (null copy, number values, missing keys)", () => {
  const { makeT, validCopy, FALLBACK_COPY } = load();
  for (const body of ["null", '{"ep_label":5}', '{"ep_label":"Episode {n}"}', "[]"]) {
    const c = validCopy(JSON.parse(body)) || {};
    const t = makeT(() => c);
    const s = t("ep_label", { n: 1 });
    assert.equal(typeof s, "string", body);
    assert.equal(typeof t("error_retry"), "string");
    assert.equal(t("error_retry"), copy.error_retry, "fallback strings come from the built-in set");
  }
  const t0 = makeT(() => null); // even a null source must not throw
  assert.equal(t0("app_name"), FALLBACK_COPY.app_name);
  assert.equal(t0("no_such_key"), "no_such_key");
});
test("RT-15: built-in fallback strings match copy.json where the key exists there", () => {
  const { FALLBACK_COPY } = load();
  for (const k of ["error_retry", "ai_badge_series", "app_name"]) assert.equal(FALLBACK_COPY[k], copy[k], k);
  assert.equal(FALLBACK_COPY.app_name, "DramaClips");
  for (const k of ["error_copy_title", "error_copy_body"]) assert.ok(typeof FALLBACK_COPY[k] === "string" && FALLBACK_COPY[k].length > 0, k);
});
test("RT-15: boot validates copy and shows a visible error screen with Retry instead of a blank app", () => {
  const boot = app.slice(app.indexOf("async function boot()"));
  assert.match(boot, /validCopy\(/);
  assert.match(app, /function showCopyError\(\)/);
  const fn = app.slice(app.indexOf("function showCopyError()"), app.indexOf("function showCopyError()") + 800);
  assert.match(fn, /showLoadError\("copy"/); assert.match(fn, /location\.reload\(\)/);
  // W2-03: the load error screen is ui/launch.js; a built-in fallback (copy keys with FALLBACK_COPY strings) fills it when the module renders nothing
  const fb = app.slice(app.indexOf("function fallbackError("), app.indexOf("function fallbackError(") + 900);
  assert.match(fb, /error_copy_title/); assert.match(fb, /error_copy_body/); assert.match(fb, /error_retry/);
  assert.match(app, /if \(!root\.children\.length\) fallbackError\(/);
  assert.ok(!/copy = await r\.json\(\)/.test(app), "raw JSON must not be assigned to copy");
});

test("RT-11: privacy text (both modes) names likes and My List and says what Reset keeps or clears", () => {
  for (const k of ["privacy_body", "privacy_body_free"]) {
    assert.match(copy[k], /likes/i, k); assert.match(copy[k], /My List/, k);
    assert.match(copy[k], /r12:v2/, k);
    assert.match(copy[k], new RegExp(copy.home_reset_also_clear.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), k + " must name the clear option");
  }
});
// W2-03 removed the old #confirm dialog; the Reset sheet is ui/me.js (W2-21), which re-enables this against its own markup.
test.skip("RT-11: reset dialog has an unchecked 'also clear likes and My List' checkbox, wired to clearLikesAndList (W2-21 re-enables)", () => {
  const m = html.match(/<input[^>]*id="cfAll"[^>]*>/);
  assert.ok(m, "checkbox missing"); assert.match(m[0], /type="checkbox"/); assert.ok(!/checked/.test(m[0]));
  assert.match(html, /<label[^>]*for="cfAll"[^>]*data-t="home_reset_also_clear"|<label[^>]*data-t="home_reset_also_clear"[^>]*for="cfAll"/);
  assert.match(app, /\$\("cfAll"\)\.checked = false/, "box is cleared each time the dialog opens");
  assert.match(app, /const all = \$\("cfAll"\)\.checked;/); assert.match(app, /if \(all\) store\.clearLikesAndList\(\)/);
  assert.ok(copy.home_reset_done_all && !/demo|unlock|pass|coin/i.test(copy.home_reset_done_all));
  assert.ok(!/demo|unlock|pass|coin/i.test(copy.home_reset_also_clear));
});
