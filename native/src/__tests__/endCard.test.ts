// W2-37 N-PLAYER-END: pure decisions of the up-next card and the caught-up end card (spec 2.12 C-upnext / C-endcard).
jest.mock("@react-native-async-storage/async-storage", () => ({ __esModule: true, default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} } }));
jest.mock("expo-notifications", () => ({}));
import assert from "../testing/assert";
import { countdownDue, secondsLeft, upNextAnnouncement, upNextHeading, upNextHeadingA11y, upNextPrimary, upNextView } from "../screens/player/UpNext";
import { endCardView, splitAround } from "../screens/player/EndCard";
import { UP_NEXT_MS } from "../core/detail";
import { defaultDevice } from "../core/device";
import { t } from "../data/copy";

const NOW = Date.UTC(2026, 11, 5, 12);
const day = (d: number) => new Date(NOW - d * 864e5).toISOString().slice(0, 10);
const ep = (n: number, extra: Record<string, unknown> = {}) => ({ n, title: `T${n}`, ...extra });
const cat = (series: any[]): any => ({ schema: 3, app: { name: "DramaClips" }, series, shelves: [], featured: [], ranking: [] });
const s = (id: string, title: string, episodes: any[], extra: Record<string, unknown> = {}) =>
  ({ id, title, genres: ["Thriller"], tags: [], badges: [], aiLabel: "", freeEpisodes: 3, monetization: "off", episodes, ...extra });

const room = s("room12", "ROOM 12", [
  ep(1, { video: "1.mp4", releaseDate: day(60) }),
  ep(2, { video: "2.mp4", releaseDate: day(20) }),
  ep(3, { video: "3.mp4", releaseDate: day(2), title: "The Key" }),
  ep(4, { releaseDate: "2026-12-12" }),
  ep(5),
  ep(6),
]);
const done = s("done", "DONE", [ep(1, { video: "1.mp4" }), ep(2, { video: "2.mp4" })]);
const C = cat([room, done]);
const fresh = (): any => defaultDevice();
const withFinished = (id: string, ns: number[]): any => {
  const st = fresh();
  st.series = { ...(st.series || {}), [id]: { last: null, progress: {}, finished: ns, unlocked: [] } };
  return st;
};

describe("up next", () => {
  test("countdown when autoplay on and no Reduce Motion / screen reader", () => {
    const v = upNextView(C, fresh(), NOW, "room12", 2, { autoplayNext: true, reduceMotion: false, screenReader: false });
    assert.deepEqual(v && { plan: v.plan, nextN: v.nextN, title: v.title }, { plan: "countdown", nextN: 3, title: "The Key" });
  });
  test("manual with Reduce Motion, screen reader, or the setting off", () => {
    for (const o of [{ reduceMotion: true }, { screenReader: true }, { autoplayNext: false }]) {
      assert.equal(upNextView(C, fresh(), NOW, "room12", 1, o)?.plan, "manual");
    }
  });
  test("none (null) when next is unreleased, after the last episode, unknown series or episode", () => {
    assert.equal(upNextView(C, fresh(), NOW, "room12", 3, {}), null);
    assert.equal(upNextView(C, fresh(), NOW, "done", 2, {}), null);
    assert.equal(upNextView(C, fresh(), NOW, "nope", 1, {}), null);
    assert.equal(upNextView(C, fresh(), NOW, "room12", 99, {}), null);
    assert.equal(upNextView(null, fresh(), NOW, "room12", 1, {}), null);
  });
  test("5 s countdown: seconds left and due", () => {
    assert.equal(UP_NEXT_MS, 5000);
    assert.equal(secondsLeft(0), 5);
    assert.equal(secondsLeft(1), 5);
    assert.equal(secondsLeft(1000), 4);
    assert.equal(secondsLeft(4999), 1);
    assert.equal(secondsLeft(5000), 0);
    assert.equal(secondsLeft(NaN), 5);
    assert.equal(secondsLeft(-50), 5);
    assert.equal(countdownDue(4999), false);
    assert.equal(countdownDue(5000), true);
    assert.equal(countdownDue(NaN), false);
  });
  test("texts come from copy; announced text names the episode, with the timer only for a countdown", () => {
    assert.equal(upNextHeading(3, "The Key"), t("ep_label_title", { n: 3, title: "The Key" }));
    assert.equal(upNextHeading(3, null), t("ep_label", { n: 3 }));
    assert.equal(upNextHeadingA11y(3, "The Key"), t("player_h1", { n: 3, title: "The Key" }));
    assert.equal(upNextPrimary("countdown"), t("upnext_play_now"));
    assert.equal(upNextPrimary("manual"), t("upnext_play_next"));
    assert.equal(upNextAnnouncement({ plan: "countdown", nextN: 3, title: "The Key" }), `${t("upnext_label")}, ${t("player_h1", { n: 3, title: "The Key" })}, ${t("upnext_starts", { s: 5 })}`);
    assert.ok(!upNextAnnouncement({ plan: "manual", nextN: 3, title: null }).includes(t("upnext_starts", { s: 5 })));
  });
});

describe("caught-up end card", () => {
  test("last released episode: eyebrow, next line with date, Remind me, Watch again from 1", () => {
    const v = endCardView(C, fresh(), NOW, "room12", 3, "en-US")!;
    assert.equal(v.eyebrow, t("end_eyebrow", { series: "ROOM 12", n: 3, total: 6 }));
    assert.equal(v.remindN, 4);
    assert.equal(v.againN, 1);
    assert.equal(v.nextLine!.a11y, t("end_next_line", { n: 4, date: "Dec 12" }));
    assert.equal(v.nextLine!.before + v.nextLine!.date + v.nextLine!.after, v.nextLine!.a11y);
    assert.equal(v.nextLine!.date, "Dec 12");
  });
  test("undated next episode -> Date to be announced", () => {
    const c2 = cat([s("x", "X", [ep(1, { video: "1.mp4" }), ep(2)])]);
    assert.equal(endCardView(c2, fresh(), NOW, "x", 1)!.nextLine!.date, t("new_date_tba"));
  });
  test("all released and watched: Episode N of N, no next line, no Remind me", () => {
    const v = endCardView(C, withFinished("done", [1]), NOW, "done", 2)!;
    assert.equal(v.eyebrow, t("player_ep_of", { n: 2, total: 2 }));
    assert.equal(v.nextLine, null);
    assert.equal(v.remindN, null);
    assert.equal(v.againN, 1);
  });
  test("not a caught-up moment -> null (next is playable, unknown series/episode)", () => {
    assert.equal(endCardView(C, fresh(), NOW, "room12", 2), null);
    assert.equal(endCardView(C, fresh(), NOW, "nope", 1), null);
    assert.equal(endCardView(C, fresh(), NOW, "room12", 42), null);
  });
  test("splitAround keeps the date slot wherever the template puts it", () => {
    const p = splitAround("end_next_line", { n: 4 }, "date", "Dec 12");
    assert.equal(p.before + p.date + p.after, t("end_next_line", { n: 4, date: "Dec 12" }));
    assert.equal(p.date, "Dec 12");
  });
  test("no rendered string is bracket text", () => {
    const v = endCardView(C, fresh(), NOW, "room12", 3)!;
    for (const str of [v.eyebrow, v.nextLine!.a11y, t("end_caught_up"), t("end_watch_again"), t("end_back_home_aria"), t("upnext_cancel")]) {
      assert.ok(!/\[[A-Z]/.test(str), str);
    }
  });
});
