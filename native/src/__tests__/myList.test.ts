// W2-40 N-MYLIST: pure helpers of the My List tab (spec 2.17). No renderer.
import * as assert from "node:assert/strict";
import shipped from "../data/catalog.json";
import { validateCatalog } from "../core/catalog";
import { defaultDevice, type DeviceState } from "../core/device";
import { followingRows, historyGroups, likedRows, DAY_MS } from "../core/library";
import type { CatalogV3 } from "../core/types";
import { t } from "../data/copy";
import {
  barWidth, clearAll, editingAfter, emptyView, episodeText, followingView, groupLabel, headerAction, historyView, initialScroll,
  isSegment, likedView, rememberScroll, removeFollowing, removeLiked, segmentItems, tzOffsetMin, undoLabel,
} from "../screens/tabs/myListLogic";

const NOW = Date.UTC(2026, 11, 5, 12);
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
function catalog(): CatalogV3 {
  const c = clone(shipped) as any;
  const base = c.series[0];
  c.series.push({ ...clone(base), id: "alpha", title: "Alpha", genres: ["Romance"], episodes: [{ n: 1, title: "A1", video: "media/ep1.mp4", captions: "media/ep1.vtt", durationSec: 100 }, { n: 2, title: "A2", video: "media/ep1.mp4", captions: "media/ep1.vtt" }] });
  const r = validateCatalog(c);
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  return r.catalog as CatalogV3;
}
const room = (cat: CatalogV3) => cat.series[0].id;
function state(cat: CatalogV3): DeviceState {
  const s = defaultDevice();
  const id = room(cat);
  return {
    ...s,
    myList: ["alpha", id],
    likes: [{ seriesId: "alpha", n: 1 }, { seriesId: id, n: 1 }, { seriesId: id, n: 2 }],
    series: { ...s.series, alpha: { last: 1, progress: { "1": 27 }, finished: [], unlocked: [] } },
    history: [
      { seriesId: "alpha", n: 1, at: NOW - 1000, position: 27, duration: 100, finished: false },
      { seriesId: id, n: 1, at: NOW - DAY_MS, position: 69, duration: 69, finished: true },
      { seriesId: id, n: 2, at: NOW - 3 * DAY_MS, position: 10, duration: null, finished: false },
    ],
  };
}

describe("My List segments and header (spec 2.17)", () => {
  test("three segments from copy, tablist order", () => {
    assert.deepEqual(segmentItems().map((i) => i.label), [t("mylist_following"), t("mylist_liked"), t("mylist_history")]);
    assert.equal(isSegment("liked"), true);
    assert.equal(isSegment("reminders"), false);
  });
  test("header action: Edit/Done on Following, Clear history on History, none on Liked or when empty", () => {
    assert.deepEqual(headerAction("following", 2, false), { kind: "edit", label: "Edit" });
    assert.deepEqual(headerAction("following", 2, true), { kind: "done", label: "Done" });
    assert.equal(headerAction("following", 0, false), null);
    assert.equal(headerAction("liked", 3, false), null);
    assert.deepEqual(headerAction("history", 1, false), { kind: "clear", label: "Clear history" });
    assert.equal(headerAction("history", 0, false), null);
    assert.equal(editingAfter(true, 0), false);
    assert.equal(editingAfter(true, 1), true);
  });
  test("empty states", () => {
    assert.deepEqual(emptyView("following"), { title: "Nothing saved yet", line: "Tap My List on a series to keep it here.", cta: "Browse series" });
    assert.deepEqual(emptyView("liked"), { title: "No likes yet", line: null, cta: "Browse series" });
    assert.deepEqual(emptyView("history"), { title: "Nothing watched yet", line: null, cta: "Browse series" });
  });
});

describe("rows", () => {
  const cat = catalog(), s = state(cat);
  test("Following: progress text + percent from real position/duration, Continue CTA, remove name", () => {
    const rows = followingRows(cat, s, NOW).map(followingView);
    assert.deepEqual(rows.map((r) => r.seriesId), ["alpha", room(cat)]);
    const a = rows[0];
    assert.equal(a.progressText, "EP 1 of 2 · 0:27 watched");
    assert.equal(a.percent, 27);
    assert.equal(a.progressAria, "Episode 1 progress");
    assert.deepEqual(a.cta, { n: 1, label: "Continue Episode 1" });
    assert.equal(a.removeAria, "Remove Alpha from My List");
    assert.equal(rows[1].progressText, null);
    assert.equal(rows[1].percent, null);
  });
  test("Liked: episode label, series line, Unlike name", () => {
    const rows = likedRows(cat, s).map(likedView);
    assert.equal(rows[0].label, "Episode 1 · A1");
    assert.equal(rows[0].seriesTitle, "Alpha");
    assert.equal(rows[0].unlikeAria, "Unlike episode 1");
    assert.equal(episodeText(3, null), "Episode 3");
  });
  test("History: grouped Today / Yesterday / date, stopped vs Watched vs unknown duration", () => {
    const groups = historyGroups(cat, s, NOW, 0);
    assert.deepEqual(groups.map((g) => groupLabel(g)), ["Today", "Yesterday", "December 2"]);
    const [stopped] = groups[0].rows.map(historyView);
    assert.equal(stopped.meta, "Alpha · stopped at 0:27 of 1:40");
    assert.equal(stopped.percent, 27);
    assert.equal(stopped.percentAria, "Watched 27 percent");
    const done = historyView(groups[1].rows[0]);
    assert.equal(done.meta, "Watched");
    assert.equal(done.percent, null);
    const unknown = historyView(groups[2].rows[0]);
    assert.equal(unknown.meta, cat.series[0].title);
    assert.equal(unknown.percentAria, null);
  });
  test("tz offset is minutes east of UTC; bar width clamps", () => {
    assert.equal(tzOffsetMin({ getTimezoneOffset: () => -330 } as Date), 330);
    assert.equal(barWidth(27), "27%");
    assert.equal(barWidth(140), "100%");
    assert.equal(barWidth(null), "0%");
  });
});

describe("remove + Undo restores in place", () => {
  const cat = catalog();
  test("My List", () => {
    const s = state(cat);
    const rm = removeFollowing(s, "alpha");
    const after = rm.apply(s);
    assert.deepEqual(after.myList, [room(cat)]);
    assert.deepEqual(rm.undo(after).myList, s.myList);
    assert.equal(rm.toast, "Removed from My List");
    assert.equal(undoLabel(), "Undo");
  });
  test("Like (middle item)", () => {
    const s = state(cat);
    const rm = removeLiked(s, room(cat), 1);
    const after = rm.apply(s);
    assert.equal(after.likes.length, 2);
    assert.deepEqual(rm.undo(after).likes, s.likes);
    assert.equal(rm.toast, "Like removed");
  });
  test("Clear history", () => {
    const s = state(cat);
    const rm = clearAll(s);
    const after = rm.apply(s);
    assert.deepEqual(after.history, []);
    assert.deepEqual(rm.undo(after).history, s.history);
    assert.equal(rm.toast, "History cleared");
  });
});

describe("scroll kept per segment", () => {
  test("remembering one segment leaves the others", () => {
    let m = initialScroll();
    m = rememberScroll(m, "liked", 300);
    m = rememberScroll(m, "history", -5);
    assert.deepEqual(m, { following: 0, liked: 300, history: 0 });
  });
});
