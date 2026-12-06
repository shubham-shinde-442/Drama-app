// Player UI decisions that must not live in components (spec 2.12, section 4 tablet player). Pure, tested in __tests__/playerUi.test.ts.
// Up-next / caught-up content and timing live in core/detail.ts (upNextPlan, endCard) and screens/player/* (W2-37);
// this module only decides WHICH end-of-episode beat the Player shows.
import { resumeTime } from "./progress";
import { SPEEDS, type CaptionSize } from "./device";
import { UP_NEXT_MS, UP_NEXT_SEC } from "./detail";

/** Chrome fades after 3 s of playback with no input (spec 2.12 C-playing). */
export const AUTO_HIDE_MS = 3000;
/** Up-next countdown (spec 2.12 "Starts in 5 s"); one value for the whole app, owned by core/detail.ts. */
export { UP_NEXT_MS, UP_NEXT_SEC };

/**
 * Pause only when the app really goes to the background. iOS also reports "inactive" for the dev menu, Control Center,
 * notification banners and system sheets; pausing on that made playback stop on its own (E2E finding, Pause -> Play at 0:23).
 */
export const shouldPauseOnAppState = (s: string): boolean => s === "background";

/** Chrome is visible while paused, while idle < AUTO_HIDE_MS, or while held (screen reader, focused control, open sheet). */
export function controlsVisible({ isPlaying, idleMs, held = false }: { isPlaying: boolean; idleMs: number; held?: boolean }): boolean {
  if (!isPlaying || held) return true;
  if (!Number.isFinite(idleMs)) return true;
  return idleMs < AUTO_HIDE_MS;
}

/** What holds the chrome in place: auto-hide not allowed (screen reader / switch control / setting), a focused control, or an open sheet. */
export const chromeHeld = ({ autoHide, focused, sheetOpen }: { autoHide: boolean; focused: boolean; sheetOpen: boolean }): boolean =>
  !autoHide || focused || sheetOpen;

/** A tap on the picture: hidden chrome only comes back, visible chrome toggles play / pause. */
export const tapAction = (visible: boolean): "reveal" | "toggle" => (visible ? "toggle" : "reveal");

/** Vertical upward drag: long enough (or fast enough) and clearly more vertical than horizontal. */
export function isSwipeUp({ dx, dy, vy }: { dx: number; dy: number; vy: number }): boolean {
  if (![dx, dy, vy].every(Number.isFinite)) return false;
  if (dy > -40) return false;
  if (Math.abs(dy) < 2 * Math.abs(dx)) return false;
  return dy <= -80 || vy <= -0.6;
}

/** Whole seconds left in the up-next countdown (UP_NEXT_SEC..0) and the ring fill (0..1). */
export const countdownSecs = (elapsedMs: number): number =>
  Math.min(UP_NEXT_SEC, Math.max(0, Math.ceil((UP_NEXT_MS - (Number.isFinite(elapsedMs) ? elapsedMs : 0)) / 1000)));
export const ringProgress = (elapsedMs: number): number => (Number.isFinite(elapsedMs) ? Math.min(1, Math.max(0, elapsedMs / UP_NEXT_MS)) : 0);

/** Loading (first load or a re-buffer) for longer than this is treated as failed (spec 2.12: stalled > 10 s -> error). */
export const LOAD_TIMEOUT_MS = 10000;
export const shouldFailOnLoadTimeout = (status: string): boolean => status === "loading" || status === "idle";

/** Auto-hide is off when the setting is off or an assistive technology needs the controls in place (VoiceOver, Switch Control). */
export const autoHideEnabled = ({ pref, screenReader, switchControl }: { pref: boolean; screenReader: boolean; switchControl: boolean }): boolean => pref && !screenReader && !switchControl;

/** What to do when the video becomes ready: resume position (rule: 3 s <= saved <= duration - 3 s) and whether to start playing. */
export function readyPlan({ saved, duration, suspended }: { saved: unknown; duration: unknown; suspended: boolean }): { resumeAt: number; autoplay: boolean } {
  return { resumeAt: resumeTime(saved, duration), autoplay: !suspended };
}

// ---------- W2-36: states, end of episode, speed, captions, rail, tablet ----------

/** The 7 board states (Player, C-playing, C-paused, C-buffering, C-error, C-upnext, C-endcard). */
export type PlayerState = "playing" | "chrome-hidden" | "paused" | "buffering" | "error" | "upnext" | "endcard";
export type EndBeat = "upnext" | "endcard";

/** One state, by priority: error > end beat > buffering (not ready, or re-buffering) > paused > playing / chrome-hidden. */
export function playerState(x: { failed: boolean; end: EndBeat | null; ready: boolean; loading: boolean; isPlaying: boolean; chromeVisible: boolean }): PlayerState {
  if (x.failed) return "error";
  if (x.end) return x.end;
  if (!x.ready || x.loading) return "buffering";
  if (!x.isPlaying) return "paused";
  return x.chromeVisible ? "playing" : "chrome-hidden";
}

/**
 * End of an episode. next = nextActionFor result; endCardData = detail.endCard(...) (non-null = caught-up moment).
 * "play" next -> up-next card; caught up -> end card; anything else (paywall in money-on mode, unknown) -> "leave":
 * the Player hands over to navigation (onEnded) as before.
 */
export function endOfEpisode(next: { type?: string } | null | undefined, endCardData: unknown): EndBeat | "leave" {
  if (next && next.type === "play") return "upnext";
  if (endCardData) return "endcard";
  return "leave";
}

/** expo-video `playbackRate` (VideoPlayer.types.d.ts: "Float value between 0 and 16.0") from settings.speed; unknown -> 1. */
export const playbackRate = (speed: unknown): number => (SPEEDS as readonly unknown[]).includes(speed) ? (speed as number) : 1;

/** Caption text per settings.captionSize. Independent of the system text size (spec 2.19), so the Text uses maxFontSizeMultiplier 1. */
export const CAPTION_TEXT: Readonly<Record<CaptionSize, { fontSize: number; lineHeight: number }>> = {
  small: { fontSize: 15, lineHeight: 21 },
  medium: { fontSize: 18, lineHeight: 24 },
  large: { fontSize: 22, lineHeight: 30 },
};
export const captionText = (size: unknown): { fontSize: number; lineHeight: number } =>
  CAPTION_TEXT[(Object.prototype.hasOwnProperty.call(CAPTION_TEXT, size as string) ? size : "medium") as CaptionSize];

/** Public app URL for sharing. Native has none until hosting exists, so Share is hidden on native (spec 2.15, Q8 DEFAULT). */
export const NATIVE_SHARE_URL: string | null = null;
export type RailItem = "like" | "mylist" | "episodes" | "share" | "captions" | "more";
/** Right rail, top to bottom (spec 2.12): Share only when a shareable URL exists. */
export const railItems = ({ shareUrl }: { shareUrl: string | null }): RailItem[] =>
  ["like", "mylist", "episodes", ...(shareUrl ? (["share"] as const) : []), "captions", "more"];

/**
 * Tablet player (G-tabplayer): video 9:16 centred between a title bar and an info row, rail beside it.
 * Returns the largest 9:16 box that fits width - 2 * side by height - top - bottom (never negative).
 */
export function videoBox({ width, height, top, bottom, side }: { width: number; height: number; top: number; bottom: number; side: number }): { w: number; h: number } {
  const ok = (v: number) => (Number.isFinite(v) ? Math.max(0, v) : 0);
  const maxW = ok(width - 2 * side), maxH = ok(height - top - bottom);
  const w = Math.min(maxW, (maxH * 9) / 16);
  return { w: Math.floor(w), h: Math.floor((w * 16) / 9) };
}

/** "1.0" / "0.75" for the speed button's spoken name ("Playback speed, 1.0 times"). */
export const speedNumber = (v: number): string => (Number.isInteger(v) ? v.toFixed(1) : String(v));
