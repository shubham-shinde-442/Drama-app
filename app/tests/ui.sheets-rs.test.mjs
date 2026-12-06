import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installDom, fire, accName, roleOf } from "./dom-stub.mjs";
import { MemStorage } from "./helpers.mjs";
import { createStore } from "../core/store.js";
import { validateCatalog } from "../core/catalog.js";
import { REPORT_EMAIL, REPORT_REASONS, buildReportMailto } from "../core/report.js";
import { useCopy } from "../ui/kit.js";
import { render as renderReport, splitAround } from "../ui/report.js";
import { render as renderShare, shareUrl, shareOrSheet } from "../ui/share.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const copy = JSON.parse(read("../data/copy.json"));
const board = JSON.parse(read("../../shared/contract/copy.board.cases.json")).cases;
const t = (k, vars) => { let s = copy[k] ?? k; for (const [a, b] of Object.entries(vars || {})) s = s.split(`{${a}}`).join(String(b)); return s; };
const NOW = Date.UTC(2026, 11, 5, 9, 30, 0);
const v = validateCatalog({
  schema: 3, app: { name: "DramaClips" },
  series: [{ id: "room-12", title: "ROOM 12", aiLabel: "AI-generated fictional series", freeEpisodes: 2, poster: "media/room-12.jpg", monetization: "off", genres: ["Thriller"],
    episodes: [{ n: 1, title: "Too Late", video: "media/x1.mp4", captions: "burned" }, { n: 2, title: "Say Your Side", video: "media/x2.mp4", captions: "burned" }] }],
});
assert.equal(v.ok, true, JSON.stringify(v.errors));
const catalog = v.catalog;
const flush = () => new Promise((r) => setTimeout(r, 0));

const setGlobal = (k, val) => Object.defineProperty(globalThis, k, { value: val, configurable: true, writable: true });
const origNav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
let clip, shared, shareImpl;
function nav({ share = false, clipboard = true } = {}) {
  clip = []; shared = [];
  const n = {};
  if (clipboard) n.clipboard = { writeText: (s) => { clip.push(s); return Promise.resolve(); } };
  if (share) n.share = (d) => { shared.push(d); return shareImpl ? shareImpl(d) : Promise.resolve(); };
  setGlobal("navigator", n);
}

let doc;
function mk() {
  const storage = new MemStorage();
  const store = createStore({ getStorage: () => storage, now: () => NOW });
  const calls = { toasts: [], sheets: [] };
  const ctx = {
    t, tm: t, store, catalog, now: () => NOW, layout: () => "phone", go: () => {}, back: () => {},
    toast: (m) => calls.toasts.push(m),
    openSheet: (name, params) => { calls.sheets.push({ name, params }); return "sheet"; },
  };
  const root = doc.createElement("div"); root.id = "sheets"; doc.body.append(root);
  const opener = doc.createElement("button"); doc.body.append(opener);
  return { root, ctx, calls, opener };
}
const byName = (root, sel, name) => root.querySelectorAll(sel).find((el) => accName(el) === name);
test.beforeEach(() => { doc = installDom(); useCopy(t); shareImpl = null; nav(); setGlobal("location", { href: "https://drama.example/app/index.html#/watch/room-12/2" }); });
test.after(() => { if (origNav) Object.defineProperty(globalThis, "navigator", origNav); delete globalThis.location; });

test("source: copy keys exist, board wording, no innerHTML / style= / bracket text / literals / new hex", () => {
  for (const f of ["report", "share"]) {
    const src = read(`../ui/${f}.js`);
    const keys = [...src.matchAll(/\bt\(\s*"([a-z0-9_]+)"\s*[,)]/g)].map((m) => m[1]);
    assert.ok(keys.length >= 5, f);
    for (const k of keys) assert.equal(typeof copy[k], "string", k);
    assert.doesNotMatch(src, /\.(innerHTML|outerHTML)\b|insertAdjacentHTML/);
    assert.doesNotMatch(src, /setAttribute\(\s*["']style["']|\bstyle:\s*["']/);
    const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    assert.doesNotMatch(code, /\[[A-Z]|"Report|"Share|Copy link|Address copied|Link copied|What’s wrong|Details \(|Episode \d/);
  }
  assert.doesNotMatch(read("../ui/sheets-rs.css"), /#[0-9a-fA-F]{3,8}\b/, "no new hex values in CSS");
  for (const c of board.filter((c) => c.board === "C-report" || c.board === "C-share" || c.key === "toast_address_copied")) {
    if (!c.pending) assert.equal(copy[c.key], c.text, c.key);
  }
});

test("report (episode): dialog titled 'Report episode 2', fieldset group label, 5 radios with offensive checked", () => {
  const { root, opener } = mk();
  const h = renderReport(root, mk().ctx, { name: "report", seriesId: "room-12", n: 2, opener });
  const dlg = root.querySelector('[role="dialog"]');
  assert.equal(dlg.getAttribute("aria-modal"), "true");
  assert.equal(accName(dlg), "Report episode 2");
  assert.equal(doc.activeElement, root.querySelector("h2"));
  assert.ok(byName(root, "button", "Close"));
  assert.equal(root.querySelector("legend").textContent, "What’s wrong?");
  assert.ok(root.querySelector("fieldset").contains(root.querySelector("legend")));
  const radios = root.querySelectorAll('input[type="radio"]');
  assert.deepEqual(radios.map((r) => r.getAttribute("value")), REPORT_REASONS);
  assert.deepEqual(radios.map((r) => roleOf(r)), REPORT_REASONS.map(() => "radio"));
  assert.deepEqual(radios.map(accName), REPORT_REASONS.map((r) => copy["report_reason_" + r]));
  assert.deepEqual(radios.map((r) => r.checked), [true, false, false, false, false]);
  assert.equal(new Set(radios.map((r) => r.getAttribute("name"))).size, 1);
  const ta = root.querySelector("textarea");
  assert.equal(root.querySelector(`label[for="${ta.id}"]`).textContent, "Details (optional)");
  h.close();
  assert.equal(doc.activeElement, opener, "focus returns to the opener");
  assert.equal(root.querySelector('[role="dialog"]'), null, "removed on close");
});

test("report: Send is a mailto link from buildReportMailto; reason change and typed details update it; details absent when untyped", () => {
  const { root, ctx } = mk();
  renderReport(root, ctx, { name: "report", seriesId: "room-12", n: 2 });
  const send = byName(root, "a", "Send report by email");
  assert.equal(send.getAttribute("href"), buildReportMailto({ email: REPORT_EMAIL, seriesId: "room-12", n: 2, reason: "offensive" }));
  assert.ok(!decodeURIComponent(send.getAttribute("href")).includes("Details (optional):\r\nx"));
  const tech = root.querySelectorAll('input[type="radio"]')[2];
  tech.checked = true; fire(tech, "change");
  assert.equal(send.getAttribute("href"), buildReportMailto({ email: REPORT_EMAIL, seriesId: "room-12", n: 2, reason: "technical" }));
  const ta = root.querySelector("textarea");
  ta.value = "   "; fire(ta, "input");
  assert.equal(send.getAttribute("href"), buildReportMailto({ email: REPORT_EMAIL, seriesId: "room-12", n: 2, reason: "technical" }), "whitespace = not typed");
  ta.value = "Sound drops at 0:40"; fire(ta, "input");
  const u = decodeURIComponent(send.getAttribute("href"));
  assert.match(u, /Series: room-12\r\nEpisode: 2\r\nReason: Video, sound or captions problem/);
  assert.ok(u.endsWith("Details (optional):\r\nSound drops at 0:40"));
});

test("report (series, no n): 'Report a problem' title and a series-only mail", () => {
  const { root, ctx } = mk();
  renderReport(root, ctx, { name: "report", seriesId: "room-12" });
  assert.equal(accName(root.querySelector('[role="dialog"]')), "Report a problem");
  const u = decodeURIComponent(byName(root, "a", "Send report by email").getAttribute("href"));
  assert.match(u, /subject=Report a problem: room-12/);
  assert.ok(!/Episode/.test(u));
});

test("report: fallback line from copy with the address; Copy copies it and toasts 'Address copied'", async () => {
  const { root, ctx, calls } = mk();
  renderReport(root, ctx, { name: "report", seriesId: "room-12", n: 1 });
  assert.equal(root.querySelector(".rs-fallback__lead").textContent, "No mail app? Write to");
  assert.equal(root.querySelector(".rs-fallback__address").textContent, REPORT_EMAIL);
  assert.deepEqual(splitAround("a \u0000 b"), ["a ", " b"]);
  byName(root, "button", "Copy").click();
  await flush();
  assert.deepEqual(clip, [REPORT_EMAIL]);
  assert.deepEqual(calls.toasts, ["Address copied"]);
});

test("report: no clipboard -> no false 'copied' toast", async () => {
  nav({ clipboard: false });
  const { root, ctx, calls } = mk();
  renderReport(root, ctx, { name: "report", seriesId: "room-12", n: 1 });
  byName(root, "button", "Copy").click();
  await flush();
  assert.deepEqual(calls.toasts, []);
});

test("shareUrl: episode -> watch hash, series -> series hash, current page URL without its hash", () => {
  const loc = { href: "https://drama.example/app/#/me" };
  assert.equal(shareUrl("room-12", 2, loc), "https://drama.example/app/#/watch/room-12/2");
  assert.equal(shareUrl("room-12", undefined, loc), "https://drama.example/app/#/series/room-12");
  assert.equal(shareUrl("Bad Id!", 2, loc), null);
  assert.equal(shareUrl("room-12", 2, null), null);
});

test("share sheet (episode): title, preview with poster + AI chip, episode title, link; Copy link -> 'Link copied'", async () => {
  const { root, ctx, calls, opener } = mk();
  const h = renderShare(root, ctx, { name: "share", seriesId: "room-12", n: 2, opener });
  const dlg = root.querySelector('[role="dialog"]');
  assert.equal(accName(dlg), "Share this episode");
  assert.ok(root.querySelector(".rs-preview__art").querySelector(".kit-ai"), "AI chip on the poster");
  assert.equal(root.querySelector(".rs-preview__img").getAttribute("alt"), "");
  assert.equal(root.querySelector(".rs-preview__title").textContent, "ROOM 12 · Episode 2");
  assert.equal(root.querySelector(".rs-preview__ep").textContent, "Say Your Side");
  assert.equal(root.querySelector(".rs-preview__url").textContent, "https://drama.example/app/index.html#/watch/room-12/2");
  assert.equal(byName(root, "button", "Share…"), undefined, "no system share -> no Share… button");
  byName(root, "button", "Copy link").click();
  await flush();
  assert.deepEqual(clip, ["https://drama.example/app/index.html#/watch/room-12/2"]);
  assert.deepEqual(calls.toasts, ["Link copied"]);
  h.close();
  assert.equal(doc.activeElement, opener);
});

test("share sheet (series, no n): series link and title, no episode line", () => {
  const { root, ctx } = mk();
  renderShare(root, ctx, { name: "share", seriesId: "room-12" });
  assert.equal(accName(root.querySelector('[role="dialog"]')), copy.share_series_aria);
  assert.equal(root.querySelector(".rs-preview__title").textContent, "ROOM 12");
  assert.equal(root.querySelector(".rs-preview__ep"), null);
  assert.equal(root.querySelector(".rs-preview__url").textContent, "https://drama.example/app/index.html#/series/room-12");
});

test("share sheet: no shareable URL or unknown series -> nothing rendered", () => {
  const { root, ctx } = mk();
  assert.equal(renderShare(root, ctx, { name: "share", seriesId: "nope", n: 1 }), null);
  delete globalThis.location;
  assert.equal(renderShare(root, ctx, { name: "share", seriesId: "room-12", n: 1 }), null);
  assert.equal(root.querySelector('[role="dialog"]'), null);
});

test("share sheet: Share… shown when navigator.share exists, calls it and closes on success", async () => {
  nav({ share: true });
  const { root, ctx } = mk();
  renderShare(root, ctx, { name: "share", seriesId: "room-12", n: 2 });
  byName(root, "button", "Share…").click();
  await flush();
  assert.deepEqual(shared, [{ title: "ROOM 12", url: "https://drama.example/app/index.html#/watch/room-12/2" }]);
  assert.equal(root.querySelector('[role="dialog"]'), null);
});

test("shareOrSheet: system share first; fallback sheet when missing or failing; cancel opens nothing", async () => {
  const p = { seriesId: "room-12", n: 2 };
  nav();
  let m = mk();
  assert.equal(await shareOrSheet(m.ctx, p), "sheet");
  assert.deepEqual(m.calls.sheets.map((s) => s.name), ["share"]);
  nav({ share: true });
  m = mk();
  assert.equal(await shareOrSheet(m.ctx, p), "system");
  assert.equal(shared.length, 1);
  assert.deepEqual(m.calls.sheets, []);
  shareImpl = () => Promise.reject(Object.assign(new Error("x"), { name: "AbortError" }));
  assert.equal(await shareOrSheet(m.ctx, p), "cancel");
  assert.deepEqual(m.calls.sheets, []);
  shareImpl = () => Promise.reject(new TypeError("nope"));
  assert.equal(await shareOrSheet(m.ctx, p), "sheet");
  assert.deepEqual(m.calls.sheets.map((s) => s.params), [p]);
});
