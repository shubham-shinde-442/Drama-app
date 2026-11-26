// Pure time helpers. No DOM.
export const clamp = (v, min, max) => {
  if (typeof v !== "number" || Number.isNaN(v)) return min;
  return Math.min(max, Math.max(min, v));
};
const ok = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0;

/** 72 -> "1:12", 3725 -> "1:02:05". Bad input -> "0:00". */
export function formatTime(sec) {
  if (!ok(sec)) return "0:00";
  const s = Math.floor(sec), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const p = (x) => String(x).padStart(2, "0");
  return h > 0 ? `${h}:${p(m)}:${p(r)}` : `${m}:${p(r)}`;
}

/** aria-valuetext: "0:23 of 1:12". Unknown duration -> just "0:23". */
export function seekValueText(current, duration) {
  if (!ok(duration) || duration === 0) return formatTime(current);
  return `${formatTime(clamp(ok(current) ? current : 0, 0, duration))} of ${formatTime(duration)}`;
}

/** New seek position after moving by delta seconds, always inside 0..duration. */
export function seekTarget(current, delta, duration) {
  if (!ok(duration) || duration === 0) return ok(current) ? current : 0;
  return clamp((ok(current) ? current : 0) + (Number.isFinite(delta) ? delta : 0), 0, duration);
}

/** Seek-slider key -> new position, or null if the key is not handled / duration unknown. */
export function seekKeyTarget(key, shift, current, duration) {
  if (!ok(duration) || duration === 0) return null;
  const big = shift ? 10 : 5;
  switch (key) {
    case "ArrowRight": case "ArrowUp": return seekTarget(current, big, duration);
    case "ArrowLeft": case "ArrowDown": return seekTarget(current, -big, duration);
    case "PageUp": return seekTarget(current, 10, duration);
    case "PageDown": return seekTarget(current, -10, duration);
    case "Home": return 0;
    case "End": return duration;
    default: return null;
  }
}
