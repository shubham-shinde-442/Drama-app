import * as fs from "fs";
import * as path from "path";

// Grep-style audit of the UI source (WP5). It reads the .tsx files as text, so it runs without a device.
// It proves only that props are PRESENT in source; what VoiceOver actually speaks is a manual check (docs/app/qa/accessibility.md).
const SRC = path.join(__dirname, "..");
function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : p.endsWith(".tsx") ? [p] : [];
  });
}
const files = [...walk(path.join(SRC, "components")), ...walk(path.join(SRC, "screens"))];
const rel = (f: string) => path.relative(SRC, f);
const read = (f: string) => fs.readFileSync(f, "utf8");

/** Opening tags `<Name ...>` with their full attribute text (brace-aware, so `=>` and nested JSX in props do not end the tag). */
export function openingTags(src: string, names: string[]): { name: string; attrs: string; line: number }[] {
  const out: { name: string; attrs: string; line: number }[] = [];
  const re = new RegExp(`<(${names.join("|")})(?=[\\s/>])`, "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    let i = m.index + m[0].length, depth = 0, quote = "";
    for (; i < src.length; i++) {
      const ch = src[i];
      if (quote) { if (ch === quote && src[i - 1] !== "\\") quote = ""; continue; }
      if (depth > 0 && (ch === '"' || ch === "'" || ch === "`")) { quote = ch; continue; }
      if (ch === "{") depth++;
      else if (ch === "}") depth--;
      else if (ch === ">" && depth === 0) break;
    }
    out.push({ name: m[1], attrs: src.slice(m.index + m[0].length, i), line: src.slice(0, m.index).split("\n").length });
  }
  return out;
}
const has = (attrs: string, prop: string) => new RegExp(`(^|\\s)${prop}(=|\\s|/|$)`).test(attrs);

describe("tag scanner", () => {
  test("handles arrow functions and nested braces in props", () => {
    const t = openingTags(`<Pressable onPress={() => { go(); }} accessibilityRole="button">x</Pressable>`, ["Pressable"]);
    expect(t).toHaveLength(1);
    expect(t[0].attrs).toContain('accessibilityRole="button"');
  });
  test("does not match longer names", () => {
    expect(openingTags(`<PressableX a="1" />`, ["Pressable"])).toHaveLength(0);
  });
});

describe("every touchable has a role and a name (WCAG 4.1.2, 2.5.3)", () => {
  const bad: string[] = [];
  let seen = 0;
  for (const f of files) {
    const src = read(f);
    for (const t of openingTags(src, ["Pressable", "TouchableOpacity", "TouchableHighlight", "TouchableWithoutFeedback", "TouchableNativeFeedback"])) {
      seen++;
      if (/accessible=\{false\}/.test(t.attrs)) continue; // deliberately not a control for assistive tech (tap areas, backdrops)
      if (!has(t.attrs, "accessibilityRole")) bad.push(`${rel(f)}:${t.line} ${t.name} has no accessibilityRole`);
      if (!has(t.attrs, "accessibilityLabel")) bad.push(`${rel(f)}:${t.line} ${t.name} has no accessibilityLabel`);
    }
    for (const t of openingTags(src, ["GlassButton"])) { seen++; if (!has(t.attrs, "label")) bad.push(`${rel(f)}:${t.line} GlassButton has no label`); }
    for (const t of openingTags(src, ["GlassIconButton"])) { seen++; if (!has(t.attrs, "accessibilityLabel") && !has(t.attrs, "label")) bad.push(`${rel(f)}:${t.line} GlassIconButton has no label`); }
    for (const t of openingTags(src, ["GlassCard"])) if (has(t.attrs, "onPress")) { seen++; if (!has(t.attrs, "accessibilityLabel")) bad.push(`${rel(f)}:${t.line} pressable GlassCard has no accessibilityLabel`); }
    for (const t of openingTags(src, ["GlassChip"])) if (has(t.attrs, "onPress")) { seen++; if (!has(t.attrs, "label")) bad.push(`${rel(f)}:${t.line} pressable GlassChip has no label`); }
    for (const t of openingTags(src, ["GlassListRow"])) if (has(t.attrs, "onPress")) { seen++; if (!has(t.attrs, "title")) bad.push(`${rel(f)}:${t.line} pressable GlassListRow has no title`); }
  }
  test("scans a meaningful number of controls", () => { expect(seen).toBeGreaterThan(40); });
  test("none is missing a role or label", () => { expect(bad).toEqual([]); });
  test("the checker really fails on a bare Pressable", () => {
    const t = openingTags(`<Pressable onPress={go}><Text/></Pressable>`, ["Pressable"])[0];
    expect(has(t.attrs, "accessibilityRole")).toBe(false);
    expect(has(t.attrs, "accessibilityLabel")).toBe(false);
  });
});

describe("Reduce Motion goes through one hook", () => {
  test("only glass/a11y.ts talks to AccessibilityInfo about Reduce Motion", () => {
    const offenders = files.filter((f) => /isReduceMotionEnabled|reduceMotionChanged/.test(read(f))).map(rel);
    expect(offenders).toEqual([]);
  });
  test("every file that runs an Animated animation reads reduceMotion", () => {
    const offenders = files.filter((f) => /Animated\.(timing|spring|loop|decay|sequence|parallel|event)\b|\.interpolate\(/.test(read(f)) && !/reduceMotion/.test(read(f))).map(rel);
    expect(offenders).toEqual([]);
  });
  test("press-scale transforms are guarded", () => {
    const offenders = files.filter((f) => /transform: \[\{ scale/.test(read(f)) && !/reduceMotion/.test(read(f))).map(rel);
    expect(offenders).toEqual([]);
  });
});

describe("Dynamic Type", () => {
  test("nothing turns font scaling off", () => {
    const offenders = files.filter((f) => /allowFontScaling=\{false\}/.test(read(f))).map(rel);
    expect(offenders).toEqual([]);
  });
  test("raw <Text> / <TextInput> outside GlassText cap their growth", () => {
    const bad: string[] = [];
    for (const f of files) {
      if (f.endsWith("GlassText.tsx")) continue;
      for (const t of openingTags(read(f), ["Text", "TextInput"])) if (!/maxFontSizeMultiplier/.test(t.attrs)) bad.push(`${rel(f)}:${t.line} <${t.name}> has no maxFontSizeMultiplier`);
    }
    expect(bad).toEqual([]);
  });
  test("fixed heights/widths are limited to non-text shapes (allow-list)", () => {
    // Anything that holds text uses minHeight/flexWrap. These are bars, thumbs, handles, poster thumbnails and an icon-only avatar.
    const allowed = [
      /width: 40, height: 5/, // sheet drag handle
      /width: 60, height: 90/, /width: 48, height: 72/, // poster thumbnails (Image, not text)
      /width: 72, height: 72/, // icon-only avatar
      /height: 6\b/, /height: 3,/, // progress tracks
      /barHit: \{ height: 48/, // seek-bar hit area (>= 44)
      /width: 18, height: 18/, // seek thumb
      /width: 26, height: 26/, // checkbox box / provider glyph (shape only; the label is separate text that wraps)
    ];
    const bad: string[] = [];
    for (const f of files) {
      if (f.endsWith("Gallery.tsx")) continue;
      read(f).split("\n").forEach((line, i) => {
        if (/(^|[\s{,])(height|maxHeight): ?[0-9]+/.test(line) && !/(min|border|stroke)/i.test(line.match(/(\w*[hH]eight): ?[0-9]+/)?.[1] ?? "") && !allowed.some((a) => a.test(line))) bad.push(`${rel(f)}:${i + 1} ${line.trim()}`);
      });
    }
    expect(bad).toEqual([]);
  });
});

describe("blur budget (Reduce-cost rendering)", () => {
  test("no BlurView or default-blur surface is created inside a .map() (per-row blur)", () => {
    const bad: string[] = [];
    for (const f of files) {
      const src = read(f);
      const re = /\.map\(/g; let m: RegExpExecArray | null;
      while ((m = re.exec(src))) {
        let i = m.index + m[0].length, depth = 1;
        for (; i < src.length && depth > 0; i++) { if (src[i] === "(") depth++; else if (src[i] === ")") depth--; }
        const body = src.slice(m.index, i);
        if (/<BlurView/.test(body)) bad.push(`${rel(f)}: BlurView in map`);
        for (const t of openingTags(body, ["GlassSurface", "GlassCard"])) if (!/blur=\{false\}/.test(t.attrs) && !f.endsWith("Gallery.tsx") && !f.endsWith("GlassSurface.tsx")) bad.push(`${rel(f)}: ${t.name} without blur={false} in map`);
      }
    }
    expect(bad).toEqual([]);
  });
  test("each screen file declares at most 4 default-blur surfaces (budget ~4 per screen incl. the tab bar)", () => {
    const over: string[] = [];
    for (const f of walk(path.join(SRC, "screens"))) {
      const src = read(f);
      const n = openingTags(src, ["GlassSurface", "GlassCard", "BlurView"]).filter((t) => !/blur=\{false\}/.test(t.attrs)).length;
      if (n > 4) over.push(`${rel(f)} ${n}`);
    }
    expect(over).toEqual([]);
  });
  test("static content screens (Profile, Settings, Library lists) use tint-only cards", () => {
    for (const name of ["tabs/Profile.tsx", "tabs/Settings.tsx"]) {
      const tags = openingTags(read(path.join(SRC, "screens", name)), ["GlassSurface", "GlassCard"]);
      expect(tags.filter((t) => !/blur=\{false\}/.test(t.attrs)).map((t) => `${name}:${t.line}`)).toEqual([]);
    }
  });
});

describe("late-bound a11y fixes", () => {
  test("GlassSheet and GlassInput have no hard-coded accessibilityLabel string literals", () => {
    for (const f of ["components/glass/GlassSheet.tsx", "components/glass/GlassInput.tsx"]) {
      const src = read(path.join(SRC, f));
      expect(src).not.toMatch(/accessibilityLabel=\s*"/);
      expect(src).not.toMatch(/accessibilityLabel=\{[^}]*"[A-Z][^"]*"/); // copy keys are lower_snake; capitalised literals are English text
    }
    const auth = JSON.parse(read(path.join(SRC, "data/copy.auth.json")));
    for (const k of ["a11y_close", "a11y_show_password", "a11y_hide_password"]) expect(typeof auth[k]).toBe("string");
  });
  test("RingGlow stays static until the OS Reduce Motion value is known", () => {
    const logo = read(path.join(SRC, "components/brand/Logo.tsx"));
    expect(logo).toMatch(/const run = animated && motionKnown && !reduce/);
    // W2-02: the DramaClips L3 logo replaced the ROOM 12 door; its name comes from catalog app.name, not a literal.
    expect(logo).not.toMatch(/ROOM 12/i);
    expect(logo).toMatch(/accessibilityLabel = LABEL/);
    const a11y = read(path.join(SRC, "components/glass/a11y.ts"));
    expect(a11y).toMatch(/const off: GlassA11y = \{[^}]*motionKnown: false/);
  });
});
