// W2-35 N-DETAIL: pure helpers of screens/SeriesDetail.tsx over the shared detail contract catalogs (spec 2.11, B-detailsoon).
jest.mock("@react-native-async-storage/async-storage", () => ({ __esModule: true, default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} } }));
jest.mock("expo-notifications", () => ({}));
import * as assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join } from "path";
import { validateCatalog } from "../core/catalog";
import { sanitizeDevice } from "../core/device";
import { seriesDetail, episodeTiles } from "../core/detail";
import type { CatalogV3 } from "../core/types";
import { tileName } from "../components/dc";
import { t } from "../data/copy";
import { ctaText, detailMetaText, kitTiles, nextCard, outText, primaryAction, releaseDateText, tileAction } from "../screens/SeriesDetail";

const f = JSON.parse(readFileSync(join(__dirname, "../../../shared/contract/detail.cases.json"), "utf8"));
const cat = (k: string): CatalogV3 => { const r = validateCatalog(f.catalogs[k]); assert.equal(r.ok, true); return r.catalog!; };
const NOW = 1800000000000;
const fresh = sanitizeDevice({ v: 2, series: {} }, NOW);
const detail = (k: string, id: string, state = fresh) => seriesDetail(cat(k), state, NOW, id)!;

describe("series detail (room-12: 3 of 6 out)", () => {
  const d = detail("room12", "room-12");
  test("meta, count, CTA and primary action", () => {
    assert.equal(detailMetaText(d), "Thriller · 6 episodes · Free");
    assert.equal(outText(d), "3 of 6 out");
    assert.equal(ctaText(d.cta), "Play Episode 1");
    assert.equal(primaryAction(d), "play");
  });
  test("synopsis is absent while the catalog has none", () => assert.equal(d.synopsis, null));
  test("next-episode card: Episode 4 arrives + a date (never bracket text)", () => {
    const card = nextCard(d.nextArrives, "en-US")!;
    assert.equal(card.title, "Episode 4 arrives");
    assert.equal(card.date, "December 20");
    assert.doesNotMatch(card.date, /\[/);
  });
  test("tiles state their status in their names", () => {
    const state = sanitizeDevice({ v: 2, series: { "room-12": { finished: [1], progress: { 2: 30 } } } }, NOW);
    const names = kitTiles(episodeTiles(cat("room12"), state, NOW, "room-12")).map(tileName);
    assert.deepEqual(names, ["Episode 1, watched", "Episode 2, in progress", "Episode 3", "Episode 4, coming soon", "Episode 5, coming soon", "Episode 6, coming soon"]);
  });
  test("coming-soon tiles toast, others open", () => {
    const tiles = kitTiles(episodeTiles(cat("room12"), fresh, NOW, "room-12"));
    assert.deepEqual(tileAction(tiles[0]), { type: "open", n: 1 });
    assert.deepEqual(tileAction(tiles[3]), { type: "soon" });
  });
});

describe("CTA labels (Home button rule)", () => {
  test("continue / again / watch", () => {
    assert.equal(ctaText({ n: 2, kind: "continue" }), "Continue Episode 2");
    assert.equal(ctaText({ n: 1, kind: "again" }), "Watch again from Episode 1");
    assert.equal(ctaText({ n: 3, kind: "watch" }), "Play Episode 3");
    assert.equal(ctaText(null), null);
  });
});

describe("coming-soon-only (B-detailsoon)", () => {
  const d = detail("soonOnly", "nova");
  test("meta says Coming soon, no count, no Play, Remind me is primary", () => {
    assert.equal(detailMetaText(d), "Romance · Coming soon");
    assert.equal(outText(d), null);
    assert.equal(primaryAction(d), "remind");
    assert.equal(nextCard(d.nextArrives, "en-US")!.title, "Episode 1 arrives");
  });
  test("every tile is coming soon", () => {
    const tiles = kitTiles(episodeTiles(cat("soonOnly"), fresh, NOW, "nova"));
    assert.ok(tiles.every((x) => x.status === "soon" && tileAction(x).type === "soon"));
  });
});

describe("edge cases", () => {
  test("no genre drops the leading separator", () => {
    assert.equal(detailMetaText(detail("long25", "short")), "25 episodes · Free");
    assert.equal(detailMetaText({ meta: { genre: null, total: 2, free: true, comingSoon: true }, total: 2, comingSoonOnly: true }), "Coming soon");
  });
  test("all out: no next card", () => assert.equal(nextCard(detail("full3", "done").nextArrives), null));
  test("missing or unreadable date -> Date to be announced", () => {
    for (const v of [null, undefined, "", "soon", "2026-13-45x"]) assert.equal(releaseDateText(v as string | null), t("new_date_tba"));
    assert.equal(releaseDateText("2027-01-10", "en-US"), "January 10");
  });
  test("unknown series has no detail", () => assert.equal(seriesDetail(cat("room12"), fresh, NOW, "nope"), null));
  test("all released and nothing to play is never 'remind'", () =>
    assert.equal(primaryAction({ cta: null, comingSoonOnly: false, nextArrives: null }), "none"));
});
