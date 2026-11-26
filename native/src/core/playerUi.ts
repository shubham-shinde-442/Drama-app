// Player UI decisions that must not live in components. Pure, tested in __tests__/playerUi.test.ts.
import type { Catalog } from "./types";
import { resumeTime, type NextAction } from "./progress";

export const AUTO_HIDE_MS = 3500;
export const UP_NEXT_MS = 3000;

/**
 * Pause only when the app really goes to the background. iOS also reports "inactive" for the dev menu, Control Center,
 * notification banners and system sheets; pausing on that made playback stop on its own (E2E finding, Pause -> Play at 0:23).
 */
export const shouldPauseOnAppState = (s: string): boolean => s === "background";

/** Chrome is visible while paused, while idle < 3.5 s, or while held (screen-reader / keyboard focus, open toast). */
export function controlsVisible({ isPlaying, idleMs, held = false }: { isPlaying: boolean; idleMs: number; held?: boolean }): boolean {
  if (!isPlaying || held) return true;
  if (!Number.isFinite(idleMs)) return true;
  return idleMs < AUTO_HIDE_MS;
}

/** A tap on the picture: hidden chrome only comes back, visible chrome toggles play / pause. */
export const tapAction = (visible: boolean): "reveal" | "toggle" => (visible ? "toggle" : "reveal");

/** Vertical upward drag: long enough (or fast enough) and clearly more vertical than horizontal. */
export function isSwipeUp({ dx, dy, vy }: { dx: number; dy: number; vy: number }): boolean {
  if (![dx, dy, vy].every(Number.isFinite)) return false;
  if (dy > -40) return false;
  if (Math.abs(dy) < 2 * Math.abs(dx)) return false;
  return dy <= -80 || vy <= -0.6;
}

export interface UpNextPlan { n: number; title: string; locked: boolean; ms: number; animate: boolean; /** true = advances by itself after ms; false = waits for a tap */ auto: boolean; poster?: string }

/**
 * End-of-episode beat. A card only for an episode that will play or hit the paywall; "soon" and "end" go straight on.
 * Reduce Motion: same 3 s auto-advance, no countdown animation.
 */
export function upNextPlan(a: NextAction, catalog: Catalog | null, reduceMotion: boolean, autoAdvance = true): UpNextPlan | null {
  if (a.type !== "play" && a.type !== "paywall") return null;
  const ep = catalog?.episodes?.find((e) => e.n === a.n);
  if (!ep) return null;
  return { n: ep.n, title: ep.title ?? "", locked: a.type === "paywall", ms: UP_NEXT_MS, animate: !reduceMotion && autoAdvance, auto: autoAdvance, poster: ep.poster };
}

export const countdownSecs = (elapsedMs: number): number => Math.min(3, Math.max(0, Math.ceil((UP_NEXT_MS - (Number.isFinite(elapsedMs) ? elapsedMs : 0)) / 1000)));
export const ringProgress = (elapsedMs: number): number => (Number.isFinite(elapsedMs) ? Math.min(1, Math.max(0, elapsedMs / UP_NEXT_MS)) : 0);

/** Video that is still loading after this long is treated as failed (SPEC AC-54): error + Try again. */
export const LOAD_TIMEOUT_MS = 10000;
export const shouldFailOnLoadTimeout = (status: string): boolean => status === "loading" || status === "idle";

/** Auto-hide is off when the setting is off or an assistive technology needs the controls in place (VoiceOver, Switch Control). */
export const autoHideEnabled = ({ pref, screenReader, switchControl }: { pref: boolean; screenReader: boolean; switchControl: boolean }): boolean => pref && !screenReader && !switchControl;

/** What to do when the video becomes ready: resume position (rule: 3 s <= saved <= duration - 3 s) and whether to start playing. */
export function readyPlan({ saved, duration, suspended }: { saved: unknown; duration: unknown; suspended: boolean }): { resumeAt: number; autoplay: boolean } {
  return { resumeAt: resumeTime(saved, duration), autoplay: !suspended };
}
