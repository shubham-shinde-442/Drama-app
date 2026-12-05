// Reminder planner (core/remindPlan.ts, W2-07). Mock-free: services/reminders.ts only runs this plan.
import assert from "../testing/assert";
import { sanitizeDevice, defaultDevice } from "../core/device";
import type { DeviceState } from "../core/device";
import { setReminder, removeReminder } from "../core/deviceActions";
import type { CatalogV3 } from "../core/types";
import {
  plan, reminderId, parseReminderId, hasReminder, releaseAt, scheduledRefs, notificationText, MAX_SCHEDULED, REMINDER_CHANNEL,
} from "../core/remindPlan";
import { t } from "../data/copy";

const DAY = 24 * 3600 * 1000;
const NOW = Date.UTC(2026, 11, 5, 12); // 2026-12-05 12:00 UTC
const ep = (n: number, extra: Record<string, unknown> = {}) => ({ n, title: `Ep ${n}`, ...extra });
const cat = {
  schema: 3, app: { name: "App" }, shelves: [], featured: [], ranking: [],
  series: [{
    id: "alpha", title: "Alpha Story", genres: [], tags: [], badges: [], aiLabel: "AI", freeEpisodes: 3,
    episodes: [
      ep(1, { video: "a1.mp4" }),
      ep(2, { video: "a2.mp4", releaseDate: "2026-12-01" }), // released (has video)
      ep(3, { releaseDate: "2026-12-01" }), // past date, no video
      ep(4, { releaseDate: "2026-12-10" }), // future, date-only (UTC midnight)
      ep(5), // undated
      ep(6, { releaseDate: "2026-12-20T18:00:00+00:00" }), // future, date-time
    ],
  }],
} as unknown as CatalogV3;
const withRems = (...pairs: Array<[string, number]>): DeviceState =>
  pairs.reduce((s, [id, n]) => setReminder(s, id, n, releaseAt(cat, id, n), NOW), defaultDevice() as DeviceState);
const ids = (p: { schedule: { id: string }[] }) => p.schedule.map((x) => x.id).sort();

test("identifier is rem:<seriesId>:<n> and parses back; foreign ids do not parse", () => {
  assert.equal(reminderId("alpha", 4), "rem:alpha:4");
  assert.deepEqual(parseReminderId("rem:alpha:4"), { seriesId: "alpha", n: 4 });
  for (const bad of ["alpha:4", "rem:alpha", "rem:alpha:0", "rem:Alpha:4", "rem::4", "rem:alpha:x", 7, null]) assert.equal(parseReminderId(bad), null, String(bad));
  assert.equal(REMINDER_CHANNEL, "reminders");
});

test("future dated reminder is scheduled at the release time with series title + episode text", () => {
  const p = plan(withRems(["alpha", 4], ["alpha", 6]), cat, NOW, []);
  assert.deepEqual(ids(p), ["rem:alpha:4", "rem:alpha:6"]);
  const four = p.schedule.find((x) => x.n === 4)!;
  assert.equal(four.at, Date.UTC(2026, 11, 10));
  assert.equal(four.title, "Alpha Story");
  assert.equal(four.body, t("toast_episode_out", { n: 4 }));
  assert.deepEqual(notificationText("Alpha Story", 4), { title: "Alpha Story", body: "Episode 4 is out" });
  assert.deepEqual(p.cancel, []);
});

test("past dates are never scheduled (past date, released, now exactly at release)", () => {
  assert.deepEqual(plan(withRems(["alpha", 3], ["alpha", 2]), cat, NOW, []).schedule, []);
  assert.deepEqual(plan(withRems(["alpha", 4]), cat, Date.UTC(2026, 11, 10), []).schedule, []);
  assert.deepEqual(plan(withRems(["alpha", 4]), cat, Date.UTC(2026, 11, 11), []).schedule, []);
});

test("undated releases are never scheduled, even with a stored at", () => {
  assert.deepEqual(plan(withRems(["alpha", 5]), cat, NOW, []).schedule, []);
  const stale = sanitizeDevice({ v: 2, reminders: [{ seriesId: "alpha", n: 5, at: NOW + DAY, createdAt: NOW }] }, NOW);
  assert.deepEqual(plan(stale, cat, NOW, []).schedule, []);
  assert.deepEqual(plan(stale, cat, NOW, ["rem:alpha:5"]).cancel, ["rem:alpha:5"]);
});

test("unknown series / episode and a null catalog schedule nothing", () => {
  const s = sanitizeDevice({ v: 2, reminders: [{ seriesId: "ghost", n: 1, at: NOW + DAY, createdAt: NOW }] }, NOW);
  assert.deepEqual(plan(s, cat, NOW, []), { schedule: [], cancel: [] });
  assert.deepEqual(plan(withRems(["alpha", 4]), null, NOW, ["rem:alpha:4"]), { schedule: [], cancel: ["rem:alpha:4"] });
});

test("removed reminders are cancelled; reset (no reminders) cancels every rem:* id", () => {
  const s = withRems(["alpha", 4], ["alpha", 6]);
  const p = plan(removeReminder(s, "alpha", 4), cat, NOW, ["rem:alpha:4", "rem:alpha:6"]);
  assert.deepEqual(p, { schedule: [], cancel: ["rem:alpha:4"] });
  assert.deepEqual(plan(defaultDevice(), cat, NOW, ["rem:alpha:4", "rem:alpha:6"]).cancel, ["rem:alpha:4", "rem:alpha:6"]);
});

test("ids that are not ours are never cancelled; duplicates collapse", () => {
  const p = plan(defaultDevice(), cat, NOW, ["other-1", "rem:alpha:4", "rem:alpha:4", { id: "x", at: 1 }]);
  assert.deepEqual(p.cancel, ["rem:alpha:4"]);
});

test("idempotent: applying the plan and planning again gives nothing to do", () => {
  const s = withRems(["alpha", 4], ["alpha", 6], ["alpha", 5], ["alpha", 3]);
  const first = plan(s, cat, NOW, ["rem:alpha:3", "rem:gone:1"]);
  const after = ["rem:alpha:3", "rem:gone:1"].filter((id) => !first.cancel.includes(id)).concat(first.schedule.map((x) => x.id));
  assert.deepEqual(plan(s, cat, NOW, after), { schedule: [], cancel: [] });
  const refs = first.schedule.map((x) => ({ id: x.id, at: x.at }));
  assert.deepEqual(plan(s, cat, NOW, refs), { schedule: [], cancel: [] });
  assert.deepEqual(plan(s, cat, NOW, refs), plan(s, cat, NOW, refs));
});

test("a scheduled id at a different time (release date moved) is cancelled and scheduled again", () => {
  const p = plan(withRems(["alpha", 4]), cat, NOW, [{ id: "rem:alpha:4", at: Date.UTC(2026, 11, 9) }]);
  assert.deepEqual(p.cancel, ["rem:alpha:4"]);
  assert.deepEqual(ids(p), ["rem:alpha:4"]);
});

test("without permission nothing is scheduled but cancels still apply", () => {
  const p = plan(withRems(["alpha", 4]), cat, NOW, ["rem:gone:1"], false);
  assert.deepEqual(p, { schedule: [], cancel: ["rem:gone:1"] });
});

test("at most MAX_SCHEDULED, the soonest first", () => {
  const episodes = Array.from({ length: MAX_SCHEDULED + 5 }, (_, i) => ep(i + 1, { releaseDate: new Date(NOW + (MAX_SCHEDULED + 5 - i) * DAY).toISOString() }));
  const big = { ...cat, series: [{ ...(cat.series[0] as object), episodes }] } as unknown as CatalogV3;
  const s = sanitizeDevice({ v: 2, reminders: episodes.map((e) => ({ seriesId: "alpha", n: e.n, at: null, createdAt: NOW })) }, NOW);
  const p = plan(s, big, NOW, []);
  assert.equal(p.schedule.length, MAX_SCHEDULED);
  assert.ok(p.schedule.every((x) => x.n > 5)); // episodes 1..5 are the latest releases
});

test("hasReminder / releaseAt", () => {
  const s = withRems(["alpha", 4], ["alpha", 5]);
  assert.equal(hasReminder(s, "alpha", 4), true);
  assert.equal(hasReminder(s, "alpha", 6), false);
  assert.equal(hasReminder(null, "alpha", 4), false);
  assert.equal(s.reminders.find((r) => r.n === 5)!.at, null);
  assert.equal(releaseAt(cat, "alpha", 4), Date.UTC(2026, 11, 10));
  assert.equal(releaseAt(cat, "alpha", 5), null);
  assert.equal(releaseAt(cat, "nope", 1), null);
  assert.equal(releaseAt(null, "alpha", 4), null);
});

test("scheduledRefs reads data.at, else an Android date trigger value, else null; skips junk", () => {
  const refs = scheduledRefs([
    { identifier: "rem:alpha:4", content: { data: { at: 10 } }, trigger: { type: "date", value: 99 } },
    { identifier: "rem:alpha:6", content: { data: {} }, trigger: { type: "date", value: 20 } },
    { identifier: "rem:alpha:7", content: {}, trigger: { type: "date", date: new Date(30) } },
    { identifier: "rem:alpha:8", content: { data: null }, trigger: { type: "calendar", value: { hour: 1 } } },
    { content: {} }, null, "x",
  ]);
  assert.deepEqual(refs, [{ id: "rem:alpha:4", at: 10 }, { id: "rem:alpha:6", at: 20 }, { id: "rem:alpha:7", at: 30 }, { id: "rem:alpha:8", at: null }]);
  assert.deepEqual(scheduledRefs(undefined), []);
});

test("copy keys the toggle and notification use exist (no literal fallbacks)", () => {
  for (const k of ["remind_me", "remind_set", "remind_me_aria", "remind_set_aria", "toast_episode_out", "me_reminders"]) assert.notEqual(t(k), k, k);
  assert.equal(t("remind_me_aria", { n: 5 }), "Remind me about episode 5");
  assert.equal(t("remind_set_aria", { n: 4 }), "Reminder set for episode 4");
});
