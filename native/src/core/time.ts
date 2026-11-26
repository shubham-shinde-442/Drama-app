// Pure time helpers. No DOM.
export const clamp = (v: unknown, min: number, max: number): number => {
  if (typeof v !== "number" || Number.isNaN(v)) return min;
  return Math.min(max, Math.max(min, v));
};
const ok = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;

/** 72 -> "1:12", 3725 -> "1:02:05". Bad input -> "0:00". */
export function formatTime(sec: unknown): string {
  if (!ok(sec)) return "0:00";
  const s = Math.floor(sec), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const p = (x: number) => String(x).padStart(2, "0");
  return h > 0 ? `${h}:${p(m)}:${p(r)}` : `${m}:${p(r)}`;
}

/** aria-valuetext: "0:23 of 1:12". Unknown duration -> just "0:23". */
export function seekValueText(current: unknown, duration: unknown): string {
  if (!ok(duration) || duration === 0) return formatTime(current);
  return `${formatTime(clamp(ok(current) ? current : 0, 0, duration))} of ${formatTime(duration)}`;
}

/** New seek position after moving by delta seconds, always inside 0..duration. */
export function seekTarget(current: unknown, delta: unknown, duration: unknown): number {
  if (!ok(duration) || duration === 0) return ok(current) ? current : 0;
  return clamp((ok(current) ? current : 0) + (typeof delta === "number" && Number.isFinite(delta) ? delta : 0), 0, duration);
}

/** Fraction 0..1 of a touch at x inside a bar that starts at `left` and is `width` wide (all in the same coordinate space, e.g. pageX). */
export function seekFraction(x: unknown, left: unknown, width: unknown): number {
  if (typeof x !== "number" || typeof left !== "number" || typeof width !== "number" || !Number.isFinite(x) || !Number.isFinite(left) || !(width > 0)) return 0;
  return clamp((x - left) / width, 0, 1);
}
