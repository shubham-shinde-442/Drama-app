import * as fs from "fs";
import * as path from "path";
import catalog from "../data/catalog.json";
import { FONT_FAMILIES, FONT_TIMEOUT_MS, font, fontsSettled } from "../theme/tokens";
import { BRAND_FALLBACK, MARK_VIEWBOX, PLAY_PATH, RING, RING_PATH, brandName, ringPath, splitWordmark } from "../components/brand/geometry";

// W2-02 NAT-BRAND: bundled fonts, splash timing and the DramaClips L3 logo. Source files are read as text where
// the code cannot run in jest (expo-router layout, react-native-svg components).
const ROOT = path.join(__dirname, "..", "..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const ttfs = fs.readdirSync(path.join(ROOT, "assets/fonts")).filter((f) => f.endsWith(".ttf")).map((f) => f.replace(/\.ttf$/, ""));

describe("bundled fonts", () => {
  test("the font families are exactly the 7 TTF files in assets/fonts", () => {
    expect([...FONT_FAMILIES].sort()).toEqual([...ttfs].sort());
    expect(FONT_FAMILIES).toHaveLength(7);
  });
  test("_layout.tsx loads every family with useFonts, key = file name", () => {
    const src = read("src/app/_layout.tsx");
    expect(src).toMatch(/useFonts\(FONT_FILES\)/);
    const keys = [...src.matchAll(/"([\w-]+)": require\("\.\.\/\.\.\/assets\/fonts\/([\w-]+)\.ttf"\)/g)];
    for (const [, key, file] of keys) expect(key).toBe(file);
    expect(keys.map((m) => m[1]).sort()).toEqual([...ttfs].sort());
  });
  test("headings are Outfit and body is DM Sans", () => {
    for (const k of ["display", "displayBold", "displaySemi"] as const) expect(font[k]).toMatch(/^Outfit-/);
    for (const k of ["body", "bodyMedium", "bodySemi", "bodyBold"] as const) expect(font[k]).toMatch(/^DMSans-/);
  });
});

describe("splash holds until fonts settle or 3 s", () => {
  test("fontsSettled: loaded, error or timeout releases the splash", () => {
    expect(FONT_TIMEOUT_MS).toBe(3000);
    expect(fontsSettled(false, null, false)).toBe(false);
    expect(fontsSettled(true, null, false)).toBe(true);
    expect(fontsSettled(false, new Error("x"), false)).toBe(true);
    expect(fontsSettled(false, null, true)).toBe(true);
  });
  test("_layout.tsx prevents auto-hide, hides when ready and has a timeout", () => {
    const src = read("src/app/_layout.tsx");
    expect(src).toMatch(/SplashScreen\.preventAutoHideAsync\(\)/);
    expect(src).toMatch(/if \(ready\) SplashScreen\.hideAsync\(\)/);
    expect(src).toMatch(/setTimeout\(\(\) => setTimedOut\(true\), FONT_TIMEOUT_MS\)/);
  });
});

describe("DramaClips L3 logo", () => {
  test("accessible name comes from catalog app.name", () => {
    expect(brandName(catalog)).toBe("DramaClips");
    expect(brandName({ app: { name: "  " } })).toBe(BRAND_FALLBACK);
    expect(brandName(null)).toBe(BRAND_FALLBACK);
  });
  test("wordmark splits at the inner capital (\"Clips\" is pink)", () => {
    expect(splitWordmark("DramaClips")).toEqual(["Drama", "Clips"]);
    expect(splitWordmark("Drama")).toEqual(["Drama", ""]);
  });
  test("ring path endpoints sit on the BRIEF circles (outer r210 and inner r130, both @281,256, as mark.svg)", () => {
    expect(MARK_VIEWBOX).toEqual([512, 512]);
    const nums = RING_PATH.match(/-?\d+(\.\d+)?/g)!.map(Number);
    // M x y A r r 0 1 0 x y L x y A r r 0 1 1 x y
    const pts = [[nums[0], nums[1]], [nums[7], nums[8]], [nums[9], nums[10]], [nums[16], nums[17]]];
    const d = (p: number[], c: { cx: number; cy: number }) => Math.hypot(p[0] - c.cx, p[1] - c.cy);
    for (const p of pts.slice(0, 2)) expect(d(p, RING.outer)).toBeCloseTo(210, 1);
    for (const p of pts.slice(2)) expect(d(p, RING.inner)).toBeCloseTo(130, 1);
    expect(RING_PATH).toBe(ringPath());
    expect(RING_PATH).toMatch(/A 210 210 0 1 0 .* A 130 130 0 1 1 /);
    const svg = fs.readFileSync(path.join(__dirname, "../../../docs/app/brand/mark.svg"), "utf8").match(/fill="#ff3d81" d="([^"]+)"/)![1];
    expect(RING_PATH).toBe(svg); // native mark = brand vector source
    expect(PLAY_PATH).toBe("M 231 172 L 417 256 L 231 340 Z");
  });
  test("Logo.tsx: no ROOM 12, label from brandName(catalog), no literal accessibilityLabel", () => {
    const src = read("src/components/brand/Logo.tsx");
    expect(src).not.toMatch(/ROOM 12/i);
    expect(src).toMatch(/const LABEL = brandName\(catalogJson\)/);
    expect(src).not.toMatch(/accessibilityLabel=\s*"/);
    expect(src).toMatch(/fontFamily: font\.display/);
  });
});
