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
test("W1-07: five reasons in board order plus Copyright (Q12), labels equal the copy on web and native", () => {
  assert.deepEqual(REPORT_REASONS, ["offensive", "realperson", "technical", "copyright", "other"]);
  for (const r of REPORT_REASONS) {
    assert.equal(copy["report_reason_" + r], REPORT_REASON_LABELS[r], r);
    assert.equal(native["report_reason_" + r], REPORT_REASON_LABELS[r], r);
  }
});
test("W1-07: no episode -> 'Report a problem' subject and no Episode line", () => {
  const u = decodeURIComponent(buildReportMailto({ email: REPORT_EMAIL, seriesId: "room-12", reason: "technical" }));
  assert.match(u, /\?subject=Report a problem: room-12 - Video, sound or captions problem&body=Series: room-12\r\nReason: /);
  assert.ok(!/Episode/.test(u));
  assert.equal(buildReportMailto({ email: REPORT_EMAIL, seriesId: "room-12", n: null, reason: "other" }), buildReportMailto({ email: REPORT_EMAIL, seriesId: "room-12", reason: "other" }));
});
test("W1-07: details appear only when typed and are always encoded", () => {
  const base = { email: REPORT_EMAIL, seriesId: "room-12", n: 2, reason: "other" };
  for (const d of [undefined, "", "   \r\n ", null, 7]) assert.equal(buildReportMailto({ ...base, details: d }), buildReportMailto(base));
  const hostile = "x&body=y\r\nBcc: e@x.co?cc=z#q <b>";
  const u = buildReportMailto({ ...base, details: hostile });
  assert.ok(!/[\r\n <>"#]/.test(u));
  assert.equal(u.split("&").length, 2);
  assert.equal(u.split("?").length, 2);
  assert.ok(decodeURIComponent(u).endsWith("Details (optional):\r\nx&body=y\r\nBcc: e@x.co?cc=z#q <b>"));
  assert.doesNotThrow(() => buildReportMailto({ ...base, details: "\ud800 lone" }));
  const long = buildReportMailto({ ...base, details: "\u00e9".repeat(5000) });
  assert.ok(long.length <= MAX_MAILTO_LENGTH);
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
test("web UI: Report control near the player opens the report sheet, no inline script, no innerHTML", () => {
  const html = read("../index.html"), app = read("../app.js");
  assert.match(html, /<button[^>]*id="reportBtn"[^>]*data-t-aria="report_open"[^>]*><span aria-hidden="true" data-t="report_btn">/);
  assert.ok(!/<script(?![^>]*\bsrc=)/.test(html), "no inline script");
  assert.match(app, /sheets\.open\("report"/);
  assert.ok(!/innerHTML/.test(app), "no innerHTML anywhere in app.js");
  assert.ok(!/fetch\([^)]*mailto/.test(app));
});
// W2-03 moved the report sheet out of index.html/app.js into ui/report.js; W2-19 re-enabled these against that module.
test("web UI: report sheet is a kit dialog in ui/report.js, mailto built with buildReportMailto and set with DOM APIs", () => {
  const ui = read("../ui/report.js"), dialog = read("../dialog.js");
  assert.match(dialog, /role: "dialog", "aria-modal": "true"/);
  assert.match(ui, /createSheet\(/);
  assert.match(ui, /buildReportMailto\(/);
  assert.match(ui, /setAttribute\("href"/);
  assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML/.test(ui), "no innerHTML in ui/report.js");
  assert.ok(!/fetch\(|sendBeacon|XMLHttpRequest/.test(ui), "the app sends nothing itself");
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
