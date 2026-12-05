// jest has no native AsyncStorage module; NewTab -> AppContext -> services/persist imports it (nothing here touches storage).
jest.mock("@react-native-async-storage/async-storage", () => ({ __esModule: true, default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} } }));
jest.mock("expo-notifications", () => ({}));
import assert from "../testing/assert";
import { episodeKey, episodeShort, formatReleaseDate, gridLayout, newSections, releaseName, releaseTag, soonDateText, soonName } from "../screens/home/NewTab";
import { t } from "../data/copy";

const NOW = Date.UTC(2026, 11, 5, 12); // 2026-12-05
const day = (d: number) => new Date(NOW - d * 864e5).toISOString().slice(0, 10);
const ep = (n: number, extra: Record<string, unknown> = {}) => ({ n, title: `T${n}`, ...extra });
function cat(series: any[]): any {
  return { schema: 3, app: { name: "DramaClips" }, series, shelves: [], featured: [], ranking: [] };
}
const s = (id: string, title: string, episodes: any[]) => ({ id, title, genres: [], tags: [], badges: [], aiLabel: "", freeEpisodes: 3, episodes });

const room = s("room12", "ROOM 12", [
  ep(1, { video: "1.mp4", releaseDate: day(60) }),
  ep(2, { video: "2.mp4", releaseDate: day(20) }),
  ep(3, { video: "3.mp4", releaseDate: day(2), title: "The Key" }),
  ep(4, { releaseDate: "2026-12-12" }),
  ep(5, { releaseDate: "2027-01-03" }),
  ep(6),
]);

test("sections: unreleased rows in episode order, releases newest first", () => {
  const v = newSections(cat([room]), NOW);
  assert.deepEqual(v.soon.map((r) => r.n), [4, 5, 6]);
  assert.deepEqual(v.releases.map((r) => r.n), [3, 2, 1]);
  assert.equal(v.empty, false);
});
test("sections: a section with no rows is empty; both empty -> empty flag", () => {
  const allOut = newSections(cat([s("a", "A", [ep(1, { video: "x" })])]), NOW);
  assert.equal(allOut.soon.length, 0);
  assert.equal(allOut.releases.length, 1);
  const noneOut = newSections(cat([s("a", "A", [ep(1)])]), NOW);
  assert.equal(noneOut.releases.length, 0);
  assert.equal(noneOut.soon.length, 1);
  assert.equal(newSections(cat([]), NOW).empty, true);
  assert.equal(newSections(null, NOW).empty, true);
  assert.equal(t("home_empty_series"), "No series yet.");
});
test("lists exactly the unreleased catalog episodes, across series", () => {
  const other = s("b", "B", [ep(1, { video: "v" }), ep(2), ep(3, { video: "" })]);
  const v = newSections(cat([room, other]), NOW);
  assert.deepEqual(v.soon.map(episodeKey), ["room12:4", "room12:5", "room12:6", "b:2", "b:3"]);
});
test("date: formatted, UTC for date-only, year only when not this year; missing -> Date to be announced", () => {
  assert.equal(formatReleaseDate("2026-12-12", NOW, "en-US"), "Dec 12");
  assert.equal(formatReleaseDate("2027-01-03", NOW, "en-US"), "Jan 3, 2027");
  assert.equal(formatReleaseDate(null, NOW, "en-US"), null);
  assert.equal(formatReleaseDate("soon", NOW, "en-US"), null);
  assert.equal(soonDateText({ releaseDate: null }, NOW, "en-US"), "Date to be announced");
  assert.equal(soonDateText({ releaseDate: "2026-12-12" }, NOW, "en-US"), "Dec 12");
  assert.ok(formatReleaseDate("2026-12-12T20:00:00Z", NOW, "en-US"));
});
test("episode text and New tag (30-day rule)", () => {
  assert.equal(episodeShort(3, "The Key"), "EP 3 · The Key");
  assert.equal(episodeShort(4, null), "EP 4");
  const v = newSections(cat([room]), NOW).releases;
  assert.deepEqual(v.map(releaseTag), ["new", "new", null]);
});
test("spoken names carry series, episode, tag and date", () => {
  const v = newSections(cat([room]), NOW);
  assert.equal(releaseName(v.releases[0]), "EP 3 · The Key, ROOM 12, New");
  assert.equal(releaseName(v.releases[2]), "EP 1 · T1, ROOM 12");
  assert.equal(soonName(v.soon[0], NOW, "en-US"), "ROOM 12, EP 4, Coming soon, Dec 12");
  assert.equal(soonName(v.soon[2], NOW, "en-US"), "ROOM 12, EP 6, Coming soon, Date to be announced");
});
test("reminder copy matches the board and its name contains the visible text", () => {
  assert.equal(t("remind_me_aria", { n: 5 }), "Remind me about episode 5");
  assert.equal(t("remind_set_aria", { n: 4 }), "Reminder set for episode 4");
  assert.ok(t("remind_me_aria", { n: 5 }).startsWith(t("remind_me")));
  assert.ok(t("remind_set_aria", { n: 4 }).startsWith(t("remind_set")));
});
test("grid: 3-up phone (113 pt at 393), capped at app width, 4 tablet, 2 at AX3", () => {
  assert.deepEqual(gridLayout(393, 1, true), { cols: 3, cardWidth: 113 });
  assert.equal(gridLayout(1000, 1, true).cols, 3);
  assert.equal(gridLayout(1000, 1, false).cols, 4);
  assert.equal(gridLayout(393, 2.4, true).cols, 2);
});
