// W2-42 N-MOTION: pure transition / edge-swipe decisions of screens/StackView.tsx (spec 2 Reduce Motion, 1.1 iOS edge swipe).
import * as fs from "fs";
import * as path from "path";
import {
  EDGE_PT, FADE_MS, SLIDE_MS, dragOffset, nextBlockCount, shouldClaimEdgePan, shouldCompleteBack, stackOf, transitionFor, type EdgeInput,
} from "../screens/StackView";

const on = { reduceMotion: false, motionKnown: true };
const rm = { reduceMotion: true, motionKnown: true };

describe("transitionFor", () => {
  test("push slides in from the right for 250 ms", () => {
    expect(transitionFor({ key: "home:1:root", depth: 1 }, { key: "home:2:detail", depth: 2 }, on)).toEqual({ kind: "slide", from: 1, ms: SLIDE_MS });
    expect(SLIDE_MS).toBe(250);
  });
  test("pop slides in from the left", () => {
    expect(transitionFor({ key: "home:2:detail", depth: 2 }, { key: "home:1:root", depth: 1 }, on)).toEqual({ kind: "slide", from: -1, ms: SLIDE_MS });
  });
  test("Reduce Motion: cross-fade 150 ms instead of a slide", () => {
    expect(transitionFor({ key: "me:1:root", depth: 1 }, { key: "me:2:settings", depth: 2 }, rm)).toEqual({ kind: "fade", ms: FADE_MS });
    expect(transitionFor({ key: "me:2:settings", depth: 2 }, { key: "me:1:root", depth: 1 }, rm)).toEqual({ kind: "fade", ms: FADE_MS });
    expect(FADE_MS).toBe(150);
  });
  test("tab switch, replace, first mount, same key and unknown Reduce Motion are instant cuts", () => {
    expect(transitionFor(null, { key: "home:1:root", depth: 1 }, on)).toEqual({ kind: "none" });
    expect(transitionFor({ key: "home:3:detail", depth: 3 }, { key: "foryou:1:root", depth: 1 }, on)).toEqual({ kind: "none" });
    expect(transitionFor({ key: "home:2:detail", depth: 2 }, { key: "home:2:search", depth: 2 }, on)).toEqual({ kind: "none" });
    expect(transitionFor({ key: "home:2:detail", depth: 2 }, { key: "home:2:detail", depth: 2 }, on)).toEqual({ kind: "none" });
    expect(transitionFor({ key: "home:1:root", depth: 1 }, { key: "home:2:detail", depth: 2 }, { reduceMotion: false, motionKnown: false })).toEqual({ kind: "none" });
  });
  test("stackOf reads the tab from Root's key", () => {
    expect(stackOf("mylist:2:detail")).toBe("mylist");
  });
});

describe("shouldClaimEdgePan", () => {
  const base: EdgeInput = { platform: "ios", depth: 2, blocked: false, hasBack: true, x0: 5, dx: 30, dy: 3 };
  test("horizontal pan from the left 20 pt goes back", () => {
    expect(shouldClaimEdgePan(base)).toBe(true);
    expect(shouldClaimEdgePan({ ...base, x0: EDGE_PT })).toBe(true);
    expect(EDGE_PT).toBe(20);
  });
  test("outside the edge strip: no", () => {
    expect(shouldClaimEdgePan({ ...base, x0: EDGE_PT + 1 })).toBe(false);
  });
  test("never steals a vertical pan (For You pager, lists)", () => {
    expect(shouldClaimEdgePan({ ...base, dx: 10, dy: -60 })).toBe(false);
    expect(shouldClaimEdgePan({ ...base, dx: 20, dy: 15 })).toBe(false);
  });
  test("leftward or tiny moves (taps on the Back button) are not claimed", () => {
    expect(shouldClaimEdgePan({ ...base, dx: -30 })).toBe(false);
    expect(shouldClaimEdgePan({ ...base, dx: 4, dy: 0 })).toBe(false);
  });
  test("disabled while scrubbing, at a tab root, without onBack, and on Android", () => {
    expect(shouldClaimEdgePan({ ...base, blocked: true })).toBe(false);
    expect(shouldClaimEdgePan({ ...base, depth: 1 })).toBe(false);
    expect(shouldClaimEdgePan({ ...base, hasBack: false })).toBe(false);
    expect(shouldClaimEdgePan({ ...base, platform: "android" })).toBe(false);
  });
});

describe("release, drag and blockers", () => {
  test("completes past a third of the width or on a rightward flick", () => {
    expect(shouldCompleteBack({ dx: 140, vx: 0, width: 390 })).toBe(true);
    expect(shouldCompleteBack({ dx: 60, vx: 0.8, width: 390 })).toBe(true);
    expect(shouldCompleteBack({ dx: 60, vx: 0.1, width: 390 })).toBe(false);
    expect(shouldCompleteBack({ dx: 2, vx: 2, width: 390 })).toBe(false);
  });
  test("drag follows the finger, clamped; static with Reduce Motion", () => {
    expect(dragOffset(100, 390, false)).toBe(100);
    expect(dragOffset(-20, 390, false)).toBe(0);
    expect(dragOffset(900, 390, false)).toBe(390);
    expect(dragOffset(100, 390, true)).toBe(0);
  });
  test("block count ignores repeats and never goes negative", () => {
    let n = 0;
    n = nextBlockCount(n, false, true); expect(n).toBe(1);
    n = nextBlockCount(n, true, true); expect(n).toBe(1);
    n = nextBlockCount(n, false, true); expect(n).toBe(2); // a second blocker
    n = nextBlockCount(n, true, false); expect(n).toBe(1);
    n = nextBlockCount(n, true, false); expect(n).toBe(0);
    expect(nextBlockCount(0, true, false)).toBe(0);
  });
});

describe("source rules", () => {
  const src = fs.readFileSync(path.join(__dirname, "../screens/StackView.tsx"), "utf8");
  test("animations read reduceMotion and use the native driver", () => {
    expect(src).toMatch(/reduceMotion/);
    for (const m of src.match(/Animated\.timing\([^)]*\)/g) ?? []) expect(m).toMatch(/useNativeDriver: true/);
  });
  test("no gesture-handler dependency (no root view in the app)", () => {
    expect(src).not.toMatch(/react-native-gesture-handler/);
  });
});
