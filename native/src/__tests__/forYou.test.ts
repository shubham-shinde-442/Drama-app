// W2-34 N-FORYOU: pure decisions of the For You feed (screens/forYouLogic.ts). No renderer.
import fs from "fs";
import path from "path";
import catalogJson from "../data/catalog.json";
import { validateCatalog } from "../core/catalog";
import { defaultDevice, type DeviceState } from "../core/device";
import { markEnded, recordPlayed, toggleLike, toggleMyList } from "../core/deviceActions";
import { SAVE_INTERVAL_MS } from "../core/progress";
import type { CatalogV3 } from "../core/types";
import { t } from "../data/copy";
import {
  APP_URL, a11yActions, actionDirection, claimsVerticalPan, clampIndex, forYouItems, itemView, likeAnnouncement, listAnnouncement,
  muteLabel, pillLabel, saveDue, shouldPlay, showShare, stepIndex, swipeDirection,
} from "../screens/forYouLogic";

const NOW = Date.parse("2026-12-05T12:00:00Z");
const valid = (c: unknown): CatalogV3 => { const r = validateCatalog(c); if (!r.ok) throw new Error(JSON.stringify(r.errors)); return r.catalog!; };
const shipped = valid(catalogJson);
const ep = (n: number) => ({ n, title: `T${n}`, video: `media/ep${n}.mp4`, poster: `media/ep${n}.jpg`, captions: "burned" });
const series = (id: string) => ({ id, title: id.toUpperCase(), tagline: "Line", poster: "media/ep1.jpg", genres: ["Thriller"], tags: [], monetization: "off", aiLabel: "AI-generated fictional series", freeEpisodes: 2, episodes: [ep(1), ep(2), ep(3)] });
const many = valid({ schema: 3, app: { name: "DramaClips" }, series: [series("a"), series("b")], shelves: [], featured: [], ranking: [] });
const fresh = (): DeviceState => defaultDevice();
const BRACKET = /\[[A-Z]/;

describe("feed items (core/detail feedItems)", () => {
  test("one series: released episodes in order, then the end card", () => {
    expect(forYouItems(shipped, fresh(), NOW)).toEqual([
      { kind: "episode", seriesId: "room-12", n: 1 }, { kind: "episode", seriesId: "room-12", n: 2 },
      { kind: "episode", seriesId: "room-12", n: 3 }, { kind: "end", seriesId: "room-12", n: 3 },
    ]);
  });
  test("many series: one item per series, its next episode to watch", () => {
    const s = markEnded(fresh(), "b", 1, 60, NOW);
    expect(forYouItems(many, s, NOW)).toEqual([{ kind: "episode", seriesId: "a", n: 1 }, { kind: "episode", seriesId: "b", n: 2 }]);
  });
});

describe("navigation: next / previous without a swipe", () => {
  test("next wraps past the end card to the first; previous stops at the first", () => {
    expect(stepIndex(0, "next", 4)).toBe(1);
    expect(stepIndex(3, "next", 4)).toBe(0);
    expect(stepIndex(0, "prev", 4)).toBe(0);
    expect(stepIndex(2, "prev", 4)).toBe(1);
    expect(stepIndex(5, "next", 0)).toBe(0);
  });
  test("clampIndex", () => {
    expect(clampIndex(9, 3)).toBe(2);
    expect(clampIndex(-1, 3)).toBe(0);
    expect(clampIndex(NaN, 3)).toBe(0);
    expect(clampIndex(2, 0)).toBe(0);
  });
  test("screen-reader custom actions are named 'Next video' / 'Previous video' from copy", () => {
    expect(a11yActions()).toEqual([{ name: "next", label: "Next video" }, { name: "prev", label: "Previous video" }]);
    expect(a11yActions().map((a) => a.label)).toEqual([t("foryou_next_aria"), t("foryou_prev_aria")]);
    expect(actionDirection("next")).toBe("next");
    expect(actionDirection("prev")).toBe("prev");
    expect(actionDirection("activate")).toBeNull();
  });
});

describe("gestures", () => {
  test("only clearly vertical moves claim the pan (horizontal edge swipes are left alone)", () => {
    expect(claimsVerticalPan({ dx: 0, dy: -20 })).toBe(true);
    expect(claimsVerticalPan({ dx: 2, dy: 20 })).toBe(true);
    expect(claimsVerticalPan({ dx: 20, dy: 5 })).toBe(false); // edge-swipe back
    expect(claimsVerticalPan({ dx: 15, dy: 20 })).toBe(false); // diagonal
    expect(claimsVerticalPan({ dx: 0, dy: 8 })).toBe(false); // too small
  });
  test("swipe up = next, down = previous, by distance or speed", () => {
    expect(swipeDirection({ dx: 0, dy: -80, vy: 0 })).toBe("next");
    expect(swipeDirection({ dx: 0, dy: -20, vy: -0.8 })).toBe("next");
    expect(swipeDirection({ dx: 0, dy: 90, vy: 0 })).toBe("prev");
    expect(swipeDirection({ dx: 0, dy: 20, vy: 0.9 })).toBe("prev");
    expect(swipeDirection({ dx: 0, dy: -20, vy: -0.1 })).toBeNull();
    expect(swipeDirection({ dx: 100, dy: -80, vy: -1 })).toBeNull();
  });
});

describe("playback rules", () => {
  test("plays only with no sheet, app in the foreground, and an episode item", () => {
    expect(shouldPlay({ sheetOpen: false, appActive: true, isEnd: false })).toBe(true);
    expect(shouldPlay({ sheetOpen: true, appActive: true, isEnd: false })).toBe(false);
    expect(shouldPlay({ sheetOpen: false, appActive: false, isEnd: false })).toBe(false);
    expect(shouldPlay({ sheetOpen: false, appActive: true, isEnd: true })).toBe(false);
  });
  test("progress save cadence is 5 s, forced saves always go", () => {
    expect(SAVE_INTERVAL_MS).toBe(5000);
    expect(saveDue(0, NOW)).toBe(true);
    expect(saveDue(NOW, NOW + 4999)).toBe(false);
    expect(saveDue(NOW, NOW + 5000)).toBe(true);
    expect(saveDue(NOW, NOW + 1, true)).toBe(true);
  });
  test("mute button text", () => {
    expect(muteLabel(true)).toBe("Unmute");
    expect(muteLabel(false)).toBe("Mute");
  });
  test("Share is hidden on native until an app URL is configured (Q8)", () => {
    expect(APP_URL).toBeNull();
    expect(showShare(APP_URL)).toBe(false);
    expect(showShare("  ")).toBe(false);
    expect(showShare("https://example.test")).toBe(true);
  });
});

describe("item view", () => {
  const items = forYouItems(shipped, fresh(), NOW);
  test("episode item: series card, meta, tagline, pill 'Watch from Episode 1', no bracket text", () => {
    const v = itemView(shipped, fresh(), NOW, items[2]);
    if (!v || v.kind !== "episode") throw new Error("expected episode");
    expect(v.title).toBe("ROOM 12");
    expect(v.meta).toEqual(["Thriller", "Episode 3 · The Key"]);
    expect(v.video).toBe("media/ep3.mp4");
    expect(v.pill).toEqual({ label: "Watch from Episode 1", n: 1 });
    expect(v.liked).toBe(false);
    expect(v.onList).toBe(false);
    for (const s of [v.title, v.label, v.pill.label, ...v.meta, v.tagline ?? ""]) expect(s).not.toMatch(BRACKET);
  });
  test("with progress the pill follows the hero CTA rule", () => {
    const s = recordPlayed(fresh(), "room-12", 2, 20, 60, NOW);
    expect(itemView(shipped, s, NOW, items[0])).toMatchObject({ pill: { label: "Continue Episode 2", n: 2 } });
    expect(pillLabel({ n: 1, kind: "again" }, 3)).toEqual({ label: t("home_cta_again_n", { n: 1 }), n: 1 });
    expect(pillLabel(null, 3)).toEqual({ label: "Watch from Episode 3", n: 3 });
  });
  test("Like and My List reflect device state (deviceActions through store.update)", () => {
    let s = toggleLike(fresh(), "room-12", 1, NOW);
    s = toggleMyList(s, "room-12");
    expect(itemView(shipped, s, NOW, items[0])).toMatchObject({ liked: true, onList: true });
    expect(itemView(shipped, s, NOW, items[1])).toMatchObject({ liked: false, onList: true });
    expect(likeAnnouncement(true, 1)).toBe(t("player_rail_liked", { n: 1 }));
    expect(listAnnouncement(false)).toBe(t("player_rail_removed"));
  });
  test("end item: end-card copy and 'Watch again from Episode 1'", () => {
    const v = itemView(shipped, fresh(), NOW, items[3]);
    expect(v).toMatchObject({ kind: "end", heading: t("end_title"), body: t("end_body"), ai: t("end_ai_line"), again: { n: 1, label: "Watch again from Episode 1" } });
  });
  test("unknown series or episode -> null", () => {
    expect(itemView(shipped, fresh(), NOW, { kind: "episode", seriesId: "nope", n: 1 })).toBeNull();
    expect(itemView(shipped, fresh(), NOW, { kind: "episode", seriesId: "room-12", n: 99 })).toBeNull();
    expect(itemView(shipped, fresh(), NOW, null)).toBeNull();
  });
});

describe("screen source", () => {
  const src = fs.readFileSync(path.join(__dirname, "../screens/ForYou.tsx"), "utf8");
  test("one expo-video player instance and an AI chip on every item", () => {
    expect(src.match(/useVideoPlayer\(/g)).toHaveLength(1);
    expect(src).not.toMatch(/createVideoPlayer/);
    // the chip sits in the always-shown header, outside the episode / end branches
    expect(src).toMatch(/<AiChip size="lg" \/>/);
  });
  test("custom accessibility actions are wired", () => {
    expect(src).toMatch(/accessibilityActions=\{a11yActions\(\)\}/);
    expect(src).toMatch(/onAccessibilityAction=/);
  });
  test("no string literals rendered as text", () => {
    expect(src).not.toMatch(/>[A-Za-z][A-Za-z ]+</);
  });
});
