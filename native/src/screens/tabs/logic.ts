// Pure logic for Home / Library / Profile / Settings. No React, no storage.
import type { Catalog, Episode, ViewState } from "../../core/types";
import { accessFor } from "../../core/entitlements";
import { copyKey, t } from "../../data/copy";

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export interface ContinueItem { episode: Episode; positionSec: number; durationSec: number | null; leftSec: number | null; fraction: number }

/** Seconds left, or null when the duration is unknown. Never negative. */
export function timeLeftSec(position: number, duration: number | null | undefined): number | null {
  if (!num(duration) || duration <= 0) return null;
  return Math.max(0, Math.ceil(duration - (num(position) ? position : 0)));
}
export function progressFraction(position: number, duration: number | null | undefined): number {
  if (!num(duration) || duration <= 0 || !num(position)) return 0;
  return Math.min(1, Math.max(0, position / duration));
}
/** "45 s left", "1 min left" (rounded up), "Almost done" at 0, "" when unknown. */
export function formatTimeLeft(sec: number | null): string {
  if (sec === null || !num(sec)) return "";
  if (sec <= 0) return "Almost done";
  if (sec < 60) return `${Math.ceil(sec)} s left`;
  return `${Math.ceil(sec / 60)} min left`;
}

function resumable(catalog: Catalog, state: ViewState, now: number, e: Episode | undefined): ContinueItem | null {
  if (!e || !e.video) return null;
  const acc = accessFor(catalog, e, state.entitlements, now);
  if (acc !== "free" && acc !== "unlocked" && acc !== "open") return null;
  const pos = state.progress ? state.progress[e.n] : undefined;
  if (!num(pos) || pos <= 0) return null;
  const dur = num(e.durationSec) && e.durationSec > 0 ? e.durationSec : null;
  if (dur !== null && pos >= dur) return null;
  return { episode: e, positionSec: pos, durationSec: dur, leftSec: timeLeftSec(pos, dur), fraction: progressFraction(pos, dur) };
}
/** The episode to offer under "Continue watching": the last opened one if it has progress, else the furthest episode with progress. */
export function continueWatching(catalog: Catalog | null, state: ViewState, now: number): ContinueItem | null {
  if (!catalog || !Array.isArray(catalog.episodes)) return null;
  const eps = catalog.episodes;
  const byLast = resumable(catalog, state, now, eps.find((e) => e.n === state.last));
  if (byLast) return byLast;
  for (let i = eps.length - 1; i >= 0; i--) {
    const r = resumable(catalog, state, now, eps[i]);
    if (r) return r;
  }
  return null;
}
/** Episodes open only because of a (demo) purchase, not the free ones. Always empty when monetization is "off" (accessFor never returns "unlocked"). */
export function unlockedEpisodes(catalog: Catalog | null, state: ViewState, now: number): Episode[] {
  if (!catalog || !Array.isArray(catalog.episodes)) return [];
  return catalog.episodes.filter((e) => accessFor(catalog, e, state.entitlements, now) === "unlocked");
}

/** Header blur opacity from scroll offset: 0 up to 24 pt, 1 from 96 pt. */
export function headerOpacity(y: number): number {
  if (!num(y)) return 0;
  return Math.min(1, Math.max(0, (y - 24) / 72));
}

export interface UiPrefs { haptics: boolean; /** hide player controls ~3.5 s into playback */ autoHideControls: boolean; /** start the next episode by itself after the Up-next card */ autoAdvance: boolean }
export const UI_PREFS_KEY = "r12:ui";
export const defaultUiPrefs: UiPrefs = { haptics: true, autoHideControls: true, autoAdvance: true };
export function parseUiPrefs(raw: string | null | undefined): UiPrefs {
  if (!raw) return { ...defaultUiPrefs };
  try {
    const o = JSON.parse(raw);
    const b = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);
    return { haptics: b(o?.haptics, defaultUiPrefs.haptics), autoHideControls: b(o?.autoHideControls, defaultUiPrefs.autoHideControls), autoAdvance: b(o?.autoAdvance, defaultUiPrefs.autoAdvance) };
  } catch { return { ...defaultUiPrefs }; }
}
export const serializeUiPrefs = (p: UiPrefs): string => JSON.stringify({ haptics: !!p.haptics, autoHideControls: !!p.autoHideControls, autoAdvance: !!p.autoAdvance });

export function displayName(user: { displayName: string; email: string } | null | undefined, guest: string): string {
  if (!user) return guest;
  return user.displayName.trim() || user.email || guest;
}

/** Profile account UI (accounts deferred, ADR 009). Off: no sign-in / sign-out / delete rows, no account banner, user never shown. */
export type ProfileAccountRows = "none" | "signin" | "signout_delete";
export const profileAccountRows = (accounts: boolean, signedIn: boolean): ProfileAccountRows => (!accounts ? "none" : signedIn ? "signout_delete" : "signin");
/** The banner says "Demo account" / "sign-in details", so it exists only with accounts on. */
export const showProfileBanner = (accounts: boolean): boolean => accounts;
/** Reset may clear local auth data only when accounts exist. */
export const resetClearsAuth = (accounts: boolean): boolean => accounts;

/**
 * Native wording (ADR-010 decision 4): where web and native texts differ, native keeps `<key>_native`. Picks the mode-aware key
 * (copyKey), then its `_native` variant when one exists; `_free_noacct` keys have none and stay as they are.
 */
export function nativeKey(key: string, mode?: string | null, accounts?: boolean): string {
  const k = accounts === undefined ? copyKey(key, mode) : copyKey(key, mode, accounts);
  return t(k + "_native") !== k + "_native" ? k + "_native" : k;
}
/** t() with the native variant: `tn("settings_title")`, `tn("privacy_body", mode)`. */
export const tn = (key: string, mode?: string | null, vars?: Record<string, string | number>): string => t(nativeKey(key, mode), vars);
