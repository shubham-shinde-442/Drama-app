import { iconDefs } from "../components/glass/GlassIcon";

// Every name the rail / sheet / library use must have a drawing, and each drawing must have at least one shape.
const NEEDED = ["heart", "bookmark", "share", "list", "play", "pause", "lock", "clock", "check", "chevronRight"] as const;
test("icon defs exist for every name the player rail needs", () => {
  for (const n of NEEDED) {
    const d = (iconDefs as Record<string, { d?: unknown[]; circles?: unknown[]; rects?: unknown[] }>)[n];
    expect(d).toBeDefined();
    expect((d.d?.length ?? 0) + (d.circles?.length ?? 0) + (d.rects?.length ?? 0)).toBeGreaterThan(0);
  }
});
test("every icon def has a shape", () => {
  for (const [name, d] of Object.entries(iconDefs)) {
    expect({ name, n: (d.d?.length ?? 0) + (d.circles?.length ?? 0) + (d.rects?.length ?? 0) > 0 }).toEqual({ name, n: true });
  }
});
