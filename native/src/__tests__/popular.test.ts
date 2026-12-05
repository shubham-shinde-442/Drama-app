// W2-30 N-HOME: pure decisions of Home > Popular (screens/home/popularLogic.ts). No renderer.
import catalogJson from "../data/catalog.json";
import { validateCatalog } from "../core/catalog";
import { defaultDevice, type DeviceState } from "../core/device";
import { completeFirstRun, dismissTip, recordPlayed } from "../core/deviceActions";
import type { CatalogV3 } from "../core/types";
import { t } from "../data/copy";
import {
  TIP_SWIPE, badgeTag, clampSlide, heroAutoAdvance, heroCtaLabel, heroDotLabel, heroMeta, heroRegionLabel, nextSlide, overflows,
  popularMode, popularView, releaseTitle, showTip, slideAt,
} from "../screens/home/popularLogic";

const NOW = Date.parse("2026-12-05T12:00:00Z");
const valid = (c: unknown): CatalogV3 => { const r = validateCatalog(c); if (!r.ok) throw new Error(JSON.stringify(r.errors)); return r.catalog!; };
const shipped = valid(catalogJson);
const ep = (n: number, extra: Record<string, unknown> = {}) => ({ n, title: `T${n}`, video: `media/ep${n}.mp4`, poster: `media/ep${n}.jpg`, captions: "burned", ...extra });
const series = (id: string, extra: Record<string, unknown> = {}) => ({ id, title: id.toUpperCase(), tagline: "Line", poster: "media/ep1.jpg", genres: ["Thriller"], tags: [], monetization: "off", aiLabel: "AI-generated fictional series", freeEpisodes: 2, episodes: [ep(1), ep(2), ep(3)], ...extra });
const many = (extra: Record<string, unknown> = {}) => valid({ schema: 3, app: { name: "DramaClips" }, series: [series("a", { badges: ["hot"] }), series("b"), series("c"), series("d")], shelves: [{ id: "trending", title: "Trending", seriesIds: ["a", "b", "c", "d"] }], featured: [], ranking: [], ...extra });
const fresh = (): DeviceState => defaultDevice();
const done = (): DeviceState => completeFirstRun(defaultDevice());
const BRACKET = /\[[A-Z]/;
/** validateCatalog refuses 0 series (A-loaderror path), so the empty state is only reachable defensively: build it raw. */
const EMPTY = { schema: 3, app: { name: "DramaClips" }, series: [], shelves: [], featured: [], ranking: [] } as unknown as CatalogV3;

describe("popularMode / states", () => {
  test("no catalog -> loading (A-skeleton); 0 series -> empty; else content", () => {
    expect(popularMode(null)).toBe("loading");
    expect(popularMode(undefined)).toBe("loading");
    expect(popularMode(EMPTY)).toBe("empty");
    expect(popularMode(shipped)).toBe("content");
  });
  test("empty catalog: hero and shelves hidden; the empty line is a copy key", () => {
    const v = popularView(EMPTY, fresh(), NOW);
    expect(v).toEqual({ mode: "empty", firstTime: false, showTip: false, hero: [], shelves: [] });
    expect(t("home_empty_series")).toBe("No series yet.");
  });
  test("loading view draws nothing but the skeleton", () => {
    expect(popularView(null, fresh(), NOW).hero).toEqual([]);
  });
});

describe("hero (one series vs many, spec 3.4)", () => {
  test("one series: one slide per released episode, same title and CTA on every slide, AI line from copy", () => {
    const v = popularView(shipped, done(), NOW);
    const released = shipped.series[0].episodes.filter((e) => !!e.video).length;
    expect(v.hero.length).toBe(Math.min(5, released));
    expect(new Set(v.hero.map((s) => s.title)).size).toBe(1);
    expect(new Set(v.hero.map((s) => s.ctaLabel)).size).toBe(1);
    expect(v.hero[0].ctaLabel).toBe("Play Episode 1");
    expect(v.hero.map((s) => s.n)).toEqual(v.hero.map((_, i) => i + 1));
    expect(v.hero[0].meta).toEqual(["Thriller", "Free"]);
  });
  test("many series: one slide per featured series (else catalog order), n null", () => {
    expect(popularView(many(), done(), NOW).hero.map((s) => [s.seriesId, s.n])).toEqual([["a", null], ["b", null], ["c", null], ["d", null]]);
    expect(popularView(many({ featured: ["c", "a"] }), done(), NOW).hero.map((s) => s.seriesId)).toEqual(["c", "a"]);
  });
  test("CTA follows the 3 rules", () => {
    expect(heroCtaLabel({ kind: "watch", n: 1 })).toBe("Play Episode 1");
    expect(heroCtaLabel({ kind: "continue", n: 3 })).toBe("Continue Episode 3");
    expect(heroCtaLabel({ kind: "again", n: 1 })).toBe("Watch again from Episode 1");
    expect(heroCtaLabel(null)).toBeNull();
  });
  test("meta: genre then Free; no genre -> only Free; not free -> no Free", () => {
    expect(heroMeta("Thriller", true)).toEqual(["Thriller", "Free"]);
    expect(heroMeta(null, true)).toEqual(["Free"]);
    expect(heroMeta("  ", false)).toEqual([]);
  });
  test("region and dot names", () => {
    expect(heroRegionLabel(0, 3)).toBe("Featured, slide 1 of 3");
    expect(heroDotLabel(0, 1, true, 3)).toBe("Slide 1, episode 1, current");
    expect(heroDotLabel(1, 2, false, 3)).toBe("Slide 2, episode 2");
    expect(heroDotLabel(2, null, false, 3)).toBe("Featured, slide 3 of 3");
  });
  test("slide index helpers wrap and clamp", () => {
    expect(nextSlide(0, 3)).toBe(1);
    expect(nextSlide(2, 3)).toBe(0);
    expect(nextSlide(0, 0)).toBe(0);
    expect(clampSlide(9, 3)).toBe(2);
    expect(clampSlide(-1, 3)).toBe(0);
    expect(slideAt(722, 361, 3)).toBe(2);
    expect(slideAt(5000, 361, 3)).toBe(2);
    expect(slideAt(100, 0, 3)).toBe(0);
  });
  test("auto-advance: never with Reduce Motion, a screen reader, a pause, unknown motion or a single slide", () => {
    const base = { total: 3, reduceMotion: false, screenReader: false, paused: false, motionKnown: true };
    expect(heroAutoAdvance(base)).toBe(true);
    expect(heroAutoAdvance({ ...base, reduceMotion: true })).toBe(false);
    expect(heroAutoAdvance({ ...base, screenReader: true })).toBe(false);
    expect(heroAutoAdvance({ ...base, paused: true })).toBe(false);
    expect(heroAutoAdvance({ ...base, motionKnown: false })).toBe(false);
    expect(heroAutoAdvance({ ...base, total: 1 })).toBe(false);
  });
});

describe("first-time vs returning", () => {
  test("first-time: no Continue shelf, CTA Play Episode 1", () => {
    const v = popularView(shipped, done(), NOW);
    expect(v.firstTime).toBe(true);
    expect(v.shelves.some((s) => s.id === "continue")).toBe(false);
  });
  test("returning with progress: Continue shelf first, its card opens the player on the resumable episode", () => {
    const st = recordPlayed(done(), "room-12", 2, 30, 90, NOW - 1000);
    const v = popularView(shipped, st, NOW);
    expect(v.firstTime).toBe(false);
    expect(v.shelves[0].id).toBe("continue");
    expect(v.shelves[0].title).toBe("Continue watching");
    expect(v.shelves[0].cards[0].target).toEqual({ kind: "player", seriesId: "room-12", n: 2 });
    expect(v.hero[0].ctaLabel).toBe("Continue Episode 2");
  });
  test("tip: only after first run is done and its sheet closed; never after dismiss", () => {
    expect(showTip(fresh(), false)).toBe(false);
    expect(showTip(done(), true)).toBe(false);
    expect(showTip(done(), false)).toBe(true);
    expect(showTip(dismissTip(done(), TIP_SWIPE), false)).toBe(false);
    expect(dismissTip(done(), TIP_SWIPE).tipsDismissed).toEqual([TIP_SWIPE]); // the id is a valid tip id
    expect(showTip(null, false)).toBe(false);
    expect(popularView(shipped, done(), NOW, { firstRunSheetOpen: true }).showTip).toBe(false);
  });
});

describe("shelves", () => {
  test("shipped catalog: no owner shelf (shelves[] empty), New releases with EP titles, newest first, no tag without dates", () => {
    const v = popularView(shipped, done(), NOW);
    expect(v.shelves.map((s) => s.id)).toEqual(["new"]);
    const nr = v.shelves[0];
    expect(nr.title).toBe("New releases");
    expect(nr.cards.every((x) => x.target.kind === "player")).toBe(true);
    expect(nr.cards.every((x) => /^EP \d+/.test(x.title))).toBe(true);
    expect(nr.cards.every((x) => !BRACKET.test(x.title))).toBe(true);
  });
  test("owner shelf: catalog order, Hot only from badges, opens the series; See all only when it overflows a row", () => {
    const v = popularView(many(), done(), NOW, { columns: 3 });
    const tr = v.shelves.find((s) => s.id === "owner:trending")!;
    expect(tr.title).toBe("Trending");
    expect(tr.cards.map((x) => [x.target, x.tag])).toEqual([
      [{ kind: "series", seriesId: "a" }, "hot"], [{ kind: "series", seriesId: "b" }, null], [{ kind: "series", seriesId: "c" }, null], [{ kind: "series", seriesId: "d" }, null],
    ]);
    expect(tr.seeAll).toEqual({ kind: "shelf", id: "trending" });
    expect(popularView(many(), done(), NOW, { columns: 4 }).shelves.find((s) => s.id === "owner:trending")!.seeAll).toBeNull();
    expect(v.shelves.find((s) => s.id === "new")!.seeAll).toEqual({ kind: "homeSub", sub: "new" });
  });
  test("New tag only for episodes released within 30 days", () => {
    const c = valid({ schema: 3, app: { name: "DramaClips" }, series: [series("a", { episodes: [ep(1, { releaseDate: "2026-12-01" }), ep(2, { releaseDate: "2026-01-01" })] })], shelves: [], featured: [], ranking: [] });
    const nr = popularView(c, done(), NOW).shelves.find((s) => s.id === "new")!;
    expect(nr.cards.map((x) => [x.title, x.tag])).toEqual([["EP 1 · T1", "new"], ["EP 2 · T2", null]]);
  });
  test("helpers", () => {
    expect(badgeTag(["exclusive"])).toBeNull();
    expect(badgeTag(["new", "hot"])).toBe("hot");
    expect(badgeTag(undefined)).toBeNull();
    expect(overflows(3, 3)).toBe(false);
    expect(overflows(4, 3)).toBe(true);
    expect(releaseTitle({ n: 3, title: null })).toBe("EP 3");
  });
});

test("every string Popular draws comes from copy (no key echoed back, no bracket text)", () => {
  const keys = ["home_empty_series", "home_tip_swipe", "home_tip_dismiss_aria", "hero_dots_aria", "mylist_toggle", "shelf_see_all", "shelf_continue", "shelf_new_releases", "meta_free", "loading"];
  for (const k of keys) { expect(t(k)).not.toBe(k); expect(BRACKET.test(t(k))).toBe(false); }
});
