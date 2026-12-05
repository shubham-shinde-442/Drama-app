import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installDom, accName, roleOf } from "./dom-stub.mjs";
import { MemStorage } from "./helpers.mjs";
import { createStore } from "../core/store.js";
import { setReminder } from "../core/deviceActions.js";
import { reminderToggle, announceDue, reminderIcs, downloadFile } from "../ui/reminders.js";

const copy = JSON.parse(readFileSync(new URL("../data/copy.json", import.meta.url), "utf8"));
const t = (k, vars) => { let s = copy[k] ?? k; for (const [a, b] of Object.entries(vars || {})) s = s.split(`{${a}}`).join(String(b)); return s; };
const NOW = Date.UTC(2026, 11, 5, 9, 30, 0);
const catalog = {
  app: { name: "DramaClips" },
  series: [{ id: "room-12", title: "ROOM 12", episodes: [
    { n: 1, title: "Too Late", video: "media/ep1.mp4" },
    { n: 3, title: "The Key", video: "media/ep3.mp4" },
    { n: 4, title: "Coming soon", releaseDate: "2026-12-20" },
    { n: 5, title: "Coming soon" },
  ] }],
};

let doc;
function mkCtx(extra = {}) {
  const storage = new MemStorage();
  const store = createStore({ getStorage: () => storage, now: () => NOW });
  const toasts = [], downloads = [];
  const ctx = { t, store, catalog, now: () => NOW, toast: (msg, opts) => toasts.push({ msg, opts }), ...extra };
  const download = (name, text) => downloads.push({ name, text });
  return { ctx, store, storage, toasts, downloads, download };
}
test.beforeEach(() => { doc = installDom(); });

test("source: copy keys used exist; no innerHTML; no bracket text; no English literals in labels", () => {
  const src = readFileSync(new URL("../ui/reminders.js", import.meta.url), "utf8");
  const keys = [...src.matchAll(/t\((?:on \? )?"([a-z_]+)"(?: : "([a-z_]+)")?/g)].flatMap((m) => [m[1], m[2]]).filter(Boolean);
  assert.ok(keys.length >= 6, keys.join());
  for (const k of keys) assert.equal(typeof copy[k], "string", k);
  assert.doesNotMatch(src, /\.(innerHTML|outerHTML)\b|insertAdjacentHTML/);
  const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(code, /Remind me|Reminder set|is out|\[[A-Z]/);
});

test("toggle off: label, aria-label, aria-pressed=false, a button", () => {
  const { ctx, download } = mkCtx();
  const b = reminderToggle({ seriesId: "room-12", n: 5, at: null, ctx, download });
  assert.equal(roleOf(b), "button");
  assert.equal(b.getAttribute("aria-pressed"), "false");
  assert.equal(accName(b), "Remind me about episode 5");
  assert.equal(b.querySelector(".kit-toggle__label").textContent, "Remind me");
});

test("toggle on with no date: state saved (at null), no download, toast 'Reminder set', on labels + check icon", () => {
  const { ctx, store, storage, toasts, downloads, download } = mkCtx();
  const b = reminderToggle({ seriesId: "room-12", n: 5, at: null, ctx, download });
  b.click();
  assert.equal(b.getAttribute("aria-pressed"), "true");
  assert.equal(accName(b), "Reminder set for episode 5");
  assert.equal(b.querySelector(".kit-toggle__label").textContent, "Reminder set");
  assert.equal(b.querySelector("svg").children[0].getAttribute("d"), "M5 12l5 5 9-10", "check icon");
  assert.deepEqual(store.get().reminders.map(({ seriesId, n, at }) => ({ seriesId, n, at })), [{ seriesId: "room-12", n: 5, at: null }]);
  assert.equal(JSON.parse(storage.getItem("r12:v2")).reminders.length, 1, "persisted");
  assert.equal(downloads.length, 0, "no .ics without a date");
  assert.deepEqual(toasts.map((x) => x.msg), ["Reminder set"]);
});

test("toggle on with a date: downloads dramaclips-<id>-ep<n>.ics once, stores release ms; off removes, no new file", () => {
  const { ctx, store, toasts, downloads, download } = mkCtx();
  const b = reminderToggle({ seriesId: "room-12", n: 4, at: "2026-12-20", ctx, download });
  b.click();
  assert.equal(downloads.length, 1);
  assert.equal(downloads[0].name, "dramaclips-room-12-ep4.ics");
  assert.match(downloads[0].text, /\r\nDTSTART;VALUE=DATE:20261220\r\n/);
  assert.match(downloads[0].text, /\r\nSUMMARY:ROOM 12 · Episode 4\r\n/);
  assert.match(downloads[0].text, /\r\nDTSTAMP:20261205T093000Z\r\n/);
  assert.equal(store.get().reminders[0].at, Date.UTC(2026, 11, 20));
  assert.deepEqual(toasts.map((x) => x.msg), ["Reminder set"]);
  b.click();
  assert.equal(b.getAttribute("aria-pressed"), "false");
  assert.equal(accName(b), "Remind me about episode 4");
  assert.equal(store.get().reminders.length, 0);
  assert.equal(downloads.length, 1);
});

test("date found in the catalog when at is not a string; a throwing download still saves and toasts", () => {
  const { ctx, store, toasts } = mkCtx();
  const b = reminderToggle({ seriesId: "room-12", n: 4, at: null, ctx, download: () => { throw new Error("blocked"); } });
  b.click();
  assert.equal(store.get().reminders.length, 1);
  assert.deepEqual(toasts.map((x) => x.msg), ["Reminder set"]);
  assert.equal(reminderIcs({ seriesId: "room-12", n: 5, at: null, ctx }), null, "episode 5 has no date");
  assert.equal(reminderIcs({ seriesId: "room-12", n: 4, at: null, ctx }).name, "dramaclips-room-12-ep4.ics");
});

test("initial state and refresh() read the store; a refused set stays off", () => {
  const { ctx, store, download } = mkCtx();
  store.update((s) => setReminder(s, "room-12", 5, null, NOW));
  const b = reminderToggle({ seriesId: "room-12", n: 5, ctx, download });
  assert.equal(b.getAttribute("aria-pressed"), "true");
  assert.equal(accName(b), "Reminder set for episode 5");
  store.update((s) => ({ ...s, reminders: [] }));
  b.refresh();
  assert.equal(b.getAttribute("aria-pressed"), "false");

  const bad = reminderToggle({ seriesId: "Not An Id", n: 5, ctx, download });
  bad.click();
  assert.equal(bad.getAttribute("aria-pressed"), "false");
});

test("announceDue: one 'Episode {n} is out' toast per released reminder, then cleared (shown once)", () => {
  const { ctx, store, toasts } = mkCtx();
  store.update((s) => setReminder(setReminder(setReminder(s, "room-12", 3, null, NOW), "room-12", 5, null, NOW), "room-12", 1, null, NOW));
  const rows = announceDue(ctx);
  assert.deepEqual(rows.map((r) => r.n).sort(), [1, 3]);
  assert.deepEqual(toasts.map((x) => x.msg).sort(), ["Episode 1 is out", "Episode 3 is out"]);
  assert.deepEqual(store.get().reminders.map((r) => r.n), [5], "unreleased reminder kept");
  assert.deepEqual(announceDue(ctx), []);
  assert.equal(toasts.length, 2);
});

test("default downloadFile: Blob object URL, temporary <a download> clicked and removed, URL revoked", (tc) => {
  tc.mock.timers.enable({ apis: ["setTimeout"] });
  const made = [], revoked = [], clicks = [];
  const orig = { c: URL.createObjectURL, r: URL.revokeObjectURL };
  URL.createObjectURL = (blob) => { made.push(blob); return "blob:test/1"; };
  URL.revokeObjectURL = (u) => revoked.push(u);
  try {
    doc.body.addEventListener("click", (ev) => clicks.push({ href: ev.target.getAttribute("href"), download: ev.target.getAttribute("download") }));
    downloadFile("dramaclips-room-12-ep4.ics", "BEGIN:VCALENDAR\r\n");
    assert.equal(made.length, 1);
    assert.equal(made[0].type, "text/calendar;charset=utf-8");
    assert.deepEqual(clicks, [{ href: "blob:test/1", download: "dramaclips-room-12-ep4.ics" }]);
    assert.equal(doc.body.querySelector("a"), null, "anchor removed");
    assert.deepEqual(revoked, []);
    tc.mock.timers.tick(1000);
    assert.deepEqual(revoked, ["blob:test/1"]);
  } finally { URL.createObjectURL = orig.c; URL.revokeObjectURL = orig.r; }
});
