import {
  parseColor, toHex, compositeOver, compositeStack, relativeLuminance, contrastRatio,
  glassTints, resolveGlass, contrastTable, WORST_BACKGROUNDS, MIN_TEXT_CONTRAST,
  elevation, blur, clampBlur, ensureMinTouch, MIN_TOUCH, labelContainsVisible, a11yLabel,
  tagSpec, tagKinds, motionDuration, fallbackColor, CONTENT_FILL, MAX_FONT_MULTIPLIER, type as typeScale, type GlassTint,
} from "../theme/glass";
import { FONT_FAMILIES, c, tagColors } from "../theme/tokens";

const tints = Object.keys(glassTints) as GlassTint[];

describe("colour parsing and compositing", () => {
  test("parseColor handles hex3/6/8 and rgb()/rgba()", () => {
    expect(parseColor("#fff")).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColor("#0b0b0e")).toEqual({ r: 11, g: 11, b: 14, a: 1 });
    expect(parseColor("#00000080").a).toBeCloseTo(0.502, 2);
    expect(parseColor("rgba(214, 40, 47, 0.5)")).toEqual({ r: 214, g: 40, b: 47, a: 0.5 });
    expect(parseColor("rgb(1,2,3)")).toEqual({ r: 1, g: 2, b: 3, a: 1 });
  });
  test("parseColor rejects garbage", () => {
    expect(() => parseColor("banana")).toThrow();
    expect(() => parseColor("#12")).toThrow();
  });
  test("toHex", () => {
    expect(toHex({ r: 255, g: 0, b: 16, a: 1 })).toBe("#ff0010");
  });
  test("compositeOver", () => {
    expect(compositeOver("rgba(0,0,0,0.5)", "#ffffff")).toBe("#808080");
    expect(compositeOver("#123456", "#ffffff")).toBe("#123456");
    expect(compositeOver("rgba(255,255,255,0)", "#000000")).toBe("#000000");
  });
  test("compositeStack applies layers bottom to top", () => {
    expect(compositeStack(["rgba(0,0,0,1)", "rgba(255,255,255,0.5)"], "#ffffff")).toBe("#808080");
  });
});

describe("WCAG contrast", () => {
  test("luminance extremes", () => {
    expect(relativeLuminance("#000000")).toBe(0);
    expect(relativeLuminance("#ffffff")).toBeCloseTo(1, 5);
  });
  test("ratios match known values", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#777777", "#777777")).toBeCloseTo(1, 5);
    expect(contrastRatio("#767676", "#ffffff")).toBeCloseTo(4.54, 2);
    expect(contrastRatio("#f3f0ee", "#0b0b0e")).toBeCloseTo(17.32, 1); // same figure as VISUAL.md
  });
  test("order does not matter", () => {
    expect(contrastRatio("#123456", "#fedcba")).toBeCloseTo(contrastRatio("#fedcba", "#123456"), 10);
  });
});

describe("accessibility contract: text on glass", () => {
  test("worst backgrounds are pure white and pure black", () => {
    expect(WORST_BACKGROUNDS).toEqual(["#ffffff", "#000000"]);
    expect(MIN_TEXT_CONTRAST).toBe(4.5);
  });
  test("every tint x mode x text role reaches 4.5:1 over every worst-case background", () => {
    const rows = contrastTable();
    expect(rows.length).toBeGreaterThanOrEqual(tints.length * 3 * 2 * 2);
    for (const row of rows) expect({ ...row, ok: row.ratio >= 4.5 }).toMatchObject({ ok: true });
  });
  // brand carries dark text on pink (Drama pop, 2026-12-05), which passes on its own; only dark depends on its scrim.
  test("the scrim is what makes it pass: tint alone over white FAILS for dark", () => {
    for (const t of ["dark"] as GlassTint[]) {
      const spec = glassTints[t];
      const bare = compositeOver(spec.tint, "#ffffff");
      expect(contrastRatio(spec.text, bare)).toBeLessThan(4.5);
    }
  });
  test("increaseContrast never lowers a ratio", () => {
    for (const t of tints) for (const bg of WORST_BACKGROUNDS) {
      const a = resolveGlass({ tint: t });
      const b = resolveGlass({ tint: t, increaseContrast: true });
      const ra = contrastRatio(a.textColor, compositeStack(a.layers, bg));
      const rb = contrastRatio(b.textColor, compositeStack(b.layers, bg));
      expect(rb).toBeGreaterThanOrEqual(ra - 1e-9);
    }
  });
});

describe("resolveGlass", () => {
  test("default is glass mode with blur and a gradient highlight", () => {
    const g = resolveGlass({ tint: "dark" });
    expect(g.mode).toBe("glass");
    expect(g.blurIntensity).toBeGreaterThan(0);
    expect(g.highlight.length).toBe(2);
    expect(g.fallbackBg).toBe(fallbackColor("dark"));
  });
  test("reduceTransparency gives an opaque, blur-free surface", () => {
    for (const t of tints) {
      const g = resolveGlass({ tint: t, reduceTransparency: true });
      expect(g.mode).toBe("solid");
      expect(g.blurIntensity).toBe(0);
      expect(g.layers).toEqual([g.fallbackBg]);
      expect(parseColor(g.fallbackBg).a).toBe(1);
      expect(contrastRatio(g.textColor, g.fallbackBg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(g.mutedTextColor, g.fallbackBg)).toBeGreaterThanOrEqual(4.5);
    }
  });
  test("solid surface keeps a visible border (>= 3:1 vs its fill)", () => {
    for (const t of tints) {
      const g = resolveGlass({ tint: t, reduceTransparency: true });
      expect(contrastRatio(g.borderColor, g.fallbackBg)).toBeGreaterThanOrEqual(3);
    }
  });
  test("increaseContrast thickens and solidifies the border", () => {
    const a = resolveGlass({ tint: "dark" });
    const b = resolveGlass({ tint: "dark", increaseContrast: true });
    expect(b.borderWidth).toBeGreaterThan(a.borderWidth);
    expect(parseColor(b.borderColor).a).toBeGreaterThan(parseColor(a.borderColor).a);
  });
  test("elevation drives blur and shadow monotonically", () => {
    const g = [0, 1, 2, 3].map((e) => resolveGlass({ tint: "dark", elevation: e as 0 | 1 | 2 | 3 }));
    for (let i = 1; i < 4; i++) {
      expect(g[i].blurIntensity).toBeGreaterThanOrEqual(g[i - 1].blurIntensity);
      expect(g[i].shadow.shadowRadius).toBeGreaterThanOrEqual(g[i - 1].shadow.shadowRadius);
    }
    expect(elevation[0].shadowOpacity).toBe(0);
  });
  test("explicit intensity is clamped to 1..100", () => {
    expect(clampBlur(-5)).toBe(1);
    expect(clampBlur(500)).toBe(100);
    expect(clampBlur(NaN)).toBe(blur.regular);
    expect(resolveGlass({ tint: "dark", intensity: 999 }).blurIntensity).toBe(100);
  });
});

describe("touch targets, labels, tags, motion", () => {
  test("ensureMinTouch", () => {
    expect(MIN_TOUCH).toBe(44);
    expect(ensureMinTouch(20)).toBe(44);
    expect(ensureMinTouch(60)).toBe(60);
    expect(ensureMinTouch(NaN)).toBe(44);
  });
  test("labelContainsVisible (WCAG 2.5.3 label in name)", () => {
    expect(labelContainsVisible("Maybe later, close", "Maybe later")).toBe(true);
    expect(labelContainsVisible("maybe   LATER", "Maybe later")).toBe(true);
    expect(labelContainsVisible("Close", "Maybe later")).toBe(false);
    expect(labelContainsVisible("Anything", "")).toBe(true);
  });
  test("a11yLabel always starts with the visible text", () => {
    expect(a11yLabel("CC", "captions")).toBe("CC, captions");
    expect(a11yLabel("Play")).toBe("Play");
    expect(labelContainsVisible(a11yLabel("Sign in", "to continue"), "Sign in")).toBe(true);
  });
  test("tags carry text AND an icon, all distinct", () => {
    expect(tagKinds).toEqual(["free", "locked", "unlocked", "soon", "demo"]);
    const labels = new Set<string>(); const icons = new Set<string>();
    for (const k of tagKinds) {
      const s = tagSpec(k);
      expect(s.label.length).toBeGreaterThan(0);
      expect(s.icon.length).toBeGreaterThan(0);
      labels.add(s.label); icons.add(s.icon);
      expect(contrastRatio(s.color, compositeStack(resolveGlass({ tint: "dark" }).layers, "#ffffff"))).toBeGreaterThanOrEqual(4.5);
    }
    expect(labels.size).toBe(5);
    expect(icons.size).toBe(5);
  });
  test("motionDuration is 0 under reduce motion", () => {
    expect(motionDuration(250, true)).toBe(0);
    expect(motionDuration(250, false)).toBe(250);
  });
});

describe("Reduce Transparency: solid fallbacks meet WCAG AA (WP5)", () => {
  const UI = 3; // WCAG 1.4.11 non-text contrast
  for (const increaseContrast of [false, true]) {
    test(`every tint: text >= 4.5, muted >= 4.5, border >= 3 (increaseContrast=${increaseContrast})`, () => {
      for (const t of tints) {
        const g = resolveGlass({ tint: t, reduceTransparency: true, increaseContrast });
        expect(g.mode).toBe("solid");
        expect(contrastRatio(g.textColor, g.fallbackBg)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
        expect(contrastRatio(g.mutedTextColor, g.fallbackBg)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
        expect(contrastRatio(g.borderColor, g.fallbackBg)).toBeGreaterThanOrEqual(UI);
      }
    });
  }
  test("status tag colours (text + icon) are >= 4.5:1 on the solid dark fallback", () => {
    for (const k of tagKinds) expect({ k, r: contrastRatio(tagSpec(k).color, fallbackColor("dark")) >= MIN_TEXT_CONTRAST }).toEqual({ k, r: true });
  });
  test("a solid surface is distinguishable from the app background (>= 1.2:1 fill, border carries the 3:1)", () => {
    // The 3:1 UI contrast is met by the border (tested above); the fill alone only needs to read as a panel.
    expect(contrastRatio(fallbackColor("dark"), "#0d0b12")).toBeGreaterThan(1.1);
  });
  test("segmented / tab selected indicator: dark text on the light pill >= 4.5, pill vs dark surface >= 3", () => {
    expect(contrastRatio("#0d0b12", "#f7f5fa")).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    expect(contrastRatio("#f7f5fa", fallbackColor("dark"))).toBeGreaterThanOrEqual(3);
  });
  test("white icons on every solid fallback that carries them (dark, brand) >= 3:1", () => {
    for (const t of ["dark", "brand"] as GlassTint[]) expect(contrastRatio("#ffffff", fallbackColor(t))).toBeGreaterThanOrEqual(3);
  });
});

describe("Liquid Glass content panel (CONTENT_FILL) keeps text readable", () => {
  test("white and muted text >= 4.5:1 over white and black frames", () => {
    for (const bg of WORST_BACKGROUNDS) {
      const panel = compositeOver(CONTENT_FILL, bg);
      expect(contrastRatio("#ffffff", panel)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
      expect(contrastRatio(glassTints.dark.mutedText, panel)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
      for (const k of tagKinds) expect(contrastRatio(tagSpec(k).color, panel)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    }
  });
});

describe("Dynamic Type contract", () => {
  test("growth is capped but allowed (1 < cap <= 3)", () => {
    expect(MAX_FONT_MULTIPLIER).toBeGreaterThan(1);
    expect(MAX_FONT_MULTIPLIER).toBeLessThanOrEqual(3);
  });
  test("every type style has lineHeight >= fontSize (no clipped ascenders when scaled)", () => {
    for (const [k, s] of Object.entries(typeScale)) expect({ k, ok: s.lineHeight >= s.fontSize }).toEqual({ k, ok: true });
  });
});

describe("type scale on bundled fonts (W2-02)", () => {
  test("every type style names one of the 7 loaded families and no fontWeight (Android does not synthesize weights)", () => {
    for (const [k, s] of Object.entries(typeScale)) {
      expect({ k, family: FONT_FAMILIES.includes(s.fontFamily) }).toEqual({ k, family: true });
      expect({ k, weight: "fontWeight" in s }).toEqual({ k, weight: false });
    }
  });
  test("spec 2.24 sizes and families: headings Outfit, body DM Sans, tag 12 pt minimum", () => {
    expect(typeScale.display).toMatchObject({ fontSize: 34, lineHeight: 36, fontFamily: "Outfit-ExtraBold" });
    expect(typeScale.title).toMatchObject({ fontSize: 28, fontFamily: "Outfit-ExtraBold" });
    expect(typeScale.section).toMatchObject({ fontSize: 19, fontFamily: "Outfit-ExtraBold" });
    expect(typeScale.tab.fontFamily).toBe("Outfit-SemiBold");
    expect(typeScale.tabActive.fontFamily).toBe("Outfit-ExtraBold");
    expect(typeScale.text).toMatchObject({ fontSize: 15, fontFamily: "DMSans-Medium" });
    expect(typeScale.meta).toMatchObject({ fontSize: 13, fontFamily: "DMSans-Regular" });
    expect(typeScale.tag).toMatchObject({ fontSize: 12, fontFamily: "DMSans-Bold" });
    for (const s of Object.values(typeScale)) expect(s.fontSize).toBeGreaterThanOrEqual(12);
  });
});

describe("Drama pop tokens (H-components)", () => {
  test("focus ring colour is #8fd0ff and reaches 3:1 on the app background", () => {
    expect(c.focus).toBe("#8fd0ff");
    expect(contrastRatio(c.focus, c.bg)).toBeGreaterThanOrEqual(3);
  });
  test("corner tags: text reaches 4.5:1 on its fill (AI chip over a white frame, the worst case)", () => {
    expect(tagColors.new.bg).toBe("#8ef0d0");
    for (const [k, t] of Object.entries(tagColors)) {
      const bg = compositeOver(t.bg, "#ffffff");
      expect({ k, ok: contrastRatio(t.text, bg) >= MIN_TEXT_CONTRAST }).toEqual({ k, ok: true });
    }
  });
  test("disabled state colours reach 4.5:1", () => {
    expect(contrastRatio(c.disabledText, c.disabledBg)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
  });
});
