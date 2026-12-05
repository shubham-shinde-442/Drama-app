// W2-05 NAT-KIT: pure logic of the design-canvas kit (no renderer) + source checks on the kit files.
import * as fs from "fs";
import * as path from "path";
import copyJson from "../data/copy.json";
import {
  AX3_FONT_SCALE, CARD_GAP, FOCUS_COLOR, FOCUS_OFFSET, FOCUS_WIDTH, PAGE_GUTTER, TABLET_MIN_WIDTH, TAG_KEYS, TILE_KEYS,
  aiChipText, focusRingOverlay, isAccessibilityTextSize, isCornerTag, posterCardWidth, posterHeight, posterName, pressScale,
  selectedIndex, shelfColumns, skeletonBlocks, tagText, tileName, tileState,
} from "../components/dc/logic";

const copy = copyJson as Record<string, string>;
const DC = path.join(__dirname, "..", "components", "dc");

describe("copy keys the kit resolves exist", () => {
  test("tag, tile, AI, loading, close and see-all keys", () => {
    const keys = [...Object.values(TAG_KEYS), ...Object.values(TILE_KEYS), "tile_aria", "ai_badge", "loading", "close", "shelf_see_all"];
    for (const k of keys) expect(typeof copy[k]).toBe("string");
  });
});

describe("tags and AI chip", () => {
  test("tag text comes from copy; unknown kinds are empty", () => {
    expect(tagText("hot")).toBe(copy.tag_hot);
    expect(tagText("new")).toBe(copy.tag_new);
    expect(tagText("newEpisode")).toBe(copy.tag_new_episode);
    expect(tagText("soon")).toBe(copy.tile_soon);
    expect(tagText("vip")).toBe("");
    expect(tagText("ai")).toBe(""); // the AI chip is not a corner tag
    expect(tagText(null)).toBe("");
    expect(tagText("toString")).toBe("");
    expect(isCornerTag("hot")).toBe(true);
    expect(isCornerTag("ai")).toBe(false);
  });
  test("AI chip: AI on cards, AI-generated on large surfaces", () => {
    expect(aiChipText()).toBe(copy.tag_ai);
    expect(aiChipText("sm")).toBe("AI");
    expect(aiChipText("lg")).toBe(copy.ai_badge);
  });
});

describe("poster card name", () => {
  test("title alone, or title + tag", () => {
    expect(posterName("Night Shift")).toBe("Night Shift");
    expect(posterName("Night Shift", "hot")).toBe("Night Shift, Hot");
    expect(posterName("Night Shift", "new")).toBe("Night Shift, New");
    expect(posterName("Night Shift", "bogus")).toBe("Night Shift");
  });
});

describe("episode tiles say their state in words", () => {
  test("each status", () => {
    expect(tileName({ n: 3 })).toBe("Episode 3");
    expect(tileName({ n: 1, status: "watched" })).toBe("Episode 1, watched");
    expect(tileName({ n: 2, status: "inprogress" })).toBe("Episode 2, in progress");
    expect(tileName({ n: 4, status: "soon" })).toBe("Episode 4, coming soon");
    expect(tileName({ n: 2, title: "Say Your Side", status: "playing" })).toBe(copy.tile_playing_aria.replace("{n}", "2").replace("{title}", "Say Your Side"));
  });
  test("unknown status falls back to the plain name", () => {
    expect(tileState({ n: 5, status: "weird" as never })).toBe("default");
    expect(tileName({ n: 5, status: "weird" as never })).toBe("Episode 5");
  });
  test("no {placeholders} left in any tile name", () => {
    for (const status of [undefined, "watched", "inprogress", "soon", "playing"] as const) expect(tileName({ n: 9, status })).not.toMatch(/[{}]/);
  });
});

describe("shelf columns by width and text size", () => {
  test("3 phone, 4 tablet, 2 at AX3", () => {
    expect(shelfColumns(393)).toBe(3);
    expect(shelfColumns(320)).toBe(3);
    expect(shelfColumns(TABLET_MIN_WIDTH - 1)).toBe(3);
    expect(shelfColumns(TABLET_MIN_WIDTH)).toBe(4);
    expect(shelfColumns(834)).toBe(4);
    expect(shelfColumns(1194)).toBe(4);
    expect(shelfColumns(393, AX3_FONT_SCALE)).toBe(2);
    expect(shelfColumns(834, 2.35)).toBe(2); // iOS AX3
    expect(shelfColumns(393, 1.94)).toBe(3); // iOS AX2 stays 3-up
  });
  test("bad input stays safe", () => {
    expect(shelfColumns(NaN)).toBe(3);
    expect(isAccessibilityTextSize(NaN)).toBe(false);
  });
  test("card width: 393 wide 3-up is 113 x 170 (spec 2.24)", () => {
    const w = posterCardWidth(393, 3);
    expect(w).toBe(113);
    expect(posterHeight(w)).toBe(170);
    expect(PAGE_GUTTER).toBe(16);
    expect(CARD_GAP).toBe(10);
  });
  test("card width never drops below the 44 pt target", () => {
    expect(posterCardWidth(100, 4)).toBe(44);
    expect(posterCardWidth(NaN, 3)).toBe(44);
    expect(posterCardWidth(393, 0)).toBe(393 - 32);
  });
});

describe("tabs, skeleton, focus, press", () => {
  const items = [{ id: "popular" }, { id: "new" }, { id: "ranking" }];
  test("selectedIndex", () => {
    expect(selectedIndex(items, "new")).toBe(1);
    expect(selectedIndex(items, "missing")).toBe(0);
    expect(selectedIndex([], "x")).toBe(-1);
  });
  test("skeleton block counts", () => {
    expect(skeletonBlocks("shelf")).toBe(3);
    expect(skeletonBlocks("text")).toBe(2);
    expect(skeletonBlocks("row")).toBe(1);
    expect(skeletonBlocks("hero")).toBe(1);
    expect(skeletonBlocks("unknown")).toBe(1);
  });
  test("focus ring is 3 px #8fd0ff at a 2 px offset", () => {
    expect([FOCUS_COLOR, FOCUS_WIDTH, FOCUS_OFFSET]).toEqual(["#8fd0ff", 3, 2]);
    const s = focusRingOverlay(10);
    expect(s).toMatchObject({ position: "absolute", top: -5, left: -5, right: -5, bottom: -5, borderWidth: 3, borderColor: "#8fd0ff", borderRadius: 15 });
  });
  test("press scale only without Reduce Motion", () => {
    expect(pressScale(true, false)).toBe(0.97);
    expect(pressScale(true, true)).toBe(1);
    expect(pressScale(false, false)).toBe(1);
  });
});

describe("kit source rules", () => {
  const files = fs.readdirSync(DC).filter((f) => f.endsWith(".tsx"));
  const read = (f: string) => fs.readFileSync(path.join(DC, f), "utf8");
  test("all 13 components exist and are exported", () => {
    const names = ["PosterCard", "AiChip", "Tag", "ToggleButton", "SubTabs", "SegmentTabs", "TileGrid", "Shelf", "ListRow", "SwitchRow", "RadioGroup", "DcSheet", "Skeleton"];
    const index = fs.readFileSync(path.join(DC, "index.ts"), "utf8");
    for (const n of names) {
      expect(files).toContain(`${n}.tsx`);
      expect(index).toMatch(new RegExp(`export \\{ ${n}\\b`));
    }
  });
  test("logic.ts stays pure (no React, no react-native)", () => {
    const src = fs.readFileSync(path.join(DC, "logic.ts"), "utf8");
    expect(src).not.toMatch(/from "react"|from "react-native"/);
  });
  test("no English literals rendered as text children", () => {
    for (const f of files) expect([f, read(f).match(/>\s*[A-Z][a-z]+[^<{]*</g)]).toEqual([f, null]);
  });
  test("no fontWeight with the custom families", () => {
    for (const f of files) expect([f, /fontWeight/.test(read(f))]).toEqual([f, false]);
  });
  test("poster card always renders the AI chip (no prop can hide it)", () => {
    const src = read("PosterCard.tsx");
    expect(src).toMatch(/<AiChip size="sm" \/>/);
    expect(src).not.toMatch(/hideAi|showAi|aiChip\?/i);
  });
  test("every pressable control keeps a 44 pt minimum", () => {
    for (const f of files) if (/<Pressable/.test(read(f))) expect([f, /MIN_TOUCH|hit\.row|minWidth: TILE|width\b/.test(read(f))]).toEqual([f, true]);
  });
});
