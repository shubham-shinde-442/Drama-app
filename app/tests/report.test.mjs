import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MAX_MAILTO_LENGTH, REPORT_EMAIL, REPORT_REASONS, REPORT_REASON_LABELS, buildReportMailto } from "../core/report.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const f = JSON.parse(read("../../shared/contract/report.cases.json"));
const copy = JSON.parse(read("../data/copy.json"));
const native = JSON.parse(read("../../native/src/data/copy.json"));

test("shared contract: report.cases.json", () => {
  assert.ok(f.cases.length > 10);
  for (const c of f.cases) assert.equal(buildReportMailto(c.input, c.maxLength), c.url, c.name);
});
test("reasons and labels match the shared list and the copy", () => {
  assert.deepEqual(REPORT_REASONS, f.reasons.map((r) => r.id));
  for (const r of f.reasons) { assert.equal(REPORT_REASON_LABELS[r.id], r.label); assert.equal(copy["report_reason_" + r.id], r.label); }
});
test("hostile input never reaches the URL unencoded", () => {
  const url = buildReportMailto({ email: REPORT_EMAIL, series: "x", episode: 1, reason: "other" });
  assert.ok(url.startsWith("mailto:" + REPORT_EMAIL + "?subject="));
  assert.ok(!/[\r\n <>"]/.test(url));
  assert.equal(url.split("&").length, 2);
  for (const bad of ["a&b=c", "x\r\nBcc: e@x.co", "<script>", "../../etc", "é", "'; --"]) {
    const u = buildReportMailto({ email: REPORT_EMAIL, series: bad, episode: 1, reason: "other" });
    assert.ok(!decodeURIComponent(u).includes(bad)); assert.equal(u.split("&").length, 2);
  }
});
test("has a length limit", () => {
  const u = buildReportMailto({ email: REPORT_EMAIL, series: "room-12", episode: 9999, reason: "realperson" });
  assert.ok(u.length < MAX_MAILTO_LENGTH);
  assert.equal(buildReportMailto({ email: REPORT_EMAIL, series: "room-12", episode: 9999, reason: "realperson" }, u.length - 1), null);
});
test("mail carries only series, episode and reason", () => {
  const u = decodeURIComponent(buildReportMailto({ email: REPORT_EMAIL, series: "room-12", episode: 2, reason: "copyright" }));
  assert.match(u, /Series: room-12\r\nEpisode: 2\r\nReason: Copyright/);
  assert.ok(!/device|uuid|ip address|model|os version/i.test(u));
});
test("report copy is identical on web and native, with no response-time promise", () => {
  const keys = Object.keys(copy).filter((k) => k.startsWith("report_"));
  assert.ok(keys.length >= 10);
  for (const k of keys) { assert.equal(native[k], copy[k], k); assert.ok(!/within|hours|days|\bwe will (reply|respond)|guarantee|24/i.test(copy[k]), k); }
});
test("web UI: control near the player, dialog markup, anchors built with DOM APIs, CSP unchanged, no inline script", () => {
  const html = read("../index.html"), app = read("../app.js");
  assert.match(html, /<button[^>]*id="reportBtn"[^>]*data-t-aria="report_open"[^>]*><span aria-hidden="true" data-t="report_btn">/);
  assert.match(html, /id="report"[\s\S]*role="dialog"[\s\S]*aria-modal="true"/);
  assert.ok(!/<script(?![^>]*\bsrc=)/.test(html), "no inline script");
  const fn = app.slice(app.indexOf("function openReport"), app.indexOf("function openReport") + 1800);
  assert.match(fn, /buildReportMailto/);
  assert.match(fn, /setAttribute\("href"/);
  assert.ok(!/innerHTML/.test(app), "no innerHTML anywhere in app.js");
  assert.ok(!/fetch\([^)]*mailto/.test(app));
});
test("web report module is precached and the cache name was bumped", () => {
  const sw = read("../sw.js");
  assert.ok(sw.includes('"core/report.js"'));
  assert.match(sw, /CACHE = PREFIX \+ "v(\d+)"/);
  assert.ok(Number(sw.match(/CACHE = PREFIX \+ "v(\d+)"/)[1]) >= 5);
});
test("check-placeholders: flags the placeholder, passes a real address, both clients carry the same constant", async () => {
  const { checkPlaceholders, isPlaceholder, TARGETS } = await import("../../scripts/security/check-placeholders.mjs");
  const src = (v) => `export const REPORT_EMAIL = "${v}";`;
  assert.ok(checkPlaceholders(() => src("report@example.invalid")).every((r) => r.placeholder));
  assert.ok(checkPlaceholders(() => src("takedown@realdomain.co")).every((r) => !r.placeholder));
  assert.ok(checkPlaceholders(() => "nothing here").every((r) => r.placeholder), "missing constant must not pass");
  assert.ok(isPlaceholder("x@example.com") && !isPlaceholder("a@b.co"));
  const real = checkPlaceholders((f) => readFileSync(new URL("../../" + f, import.meta.url), "utf8"));
  assert.equal(real.length, TARGETS.length);
  assert.equal(new Set(real.map((r) => r.value)).size, 1, "web and native must use the same address");
  assert.equal(real[0].value, REPORT_EMAIL);
});
