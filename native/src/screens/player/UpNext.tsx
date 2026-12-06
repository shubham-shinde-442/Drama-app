// Up-next card (W2-37 N-PLAYER-END, spec 2.12 C-upnext, board C-upnext.dc.html). Rendered by the Player at the end of
// episode `n`. Countdown (5 s, then plays the next episode) only when "Play next episode automatically" is on and neither
// Reduce Motion nor a screen reader is on; otherwise a manual card ("Play next" + "Cancel"). Cancel -> onClose (the
// Player stays at the end frame, paused). Announced once. Decisions live in the pure helpers below (__tests__/endCard.test.ts).
import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Image, Pressable, Text, View, type ImageSourcePropType } from "react-native";
import { useApp } from "../../state/AppContext";
import { UP_NEXT_MS, UP_NEXT_SEC, upNextPlan, type UpNextOpts, type UpNextPlan } from "../../core/detail";
import { nextActionFor } from "../../core/episodes";
import { seriesCatalog } from "../../core/catalog";
import { seriesView, type DeviceState } from "../../core/device";
import type { CatalogV3 } from "../../core/types";
import { posterSource } from "../../data/media";
import { t } from "../../data/copy";
import { AiChip, focusRingOverlay, pressScale } from "../../components/dc";
import { GlassIcon } from "../../components/glass/GlassIcon";
import { useGlassA11y } from "../../components/glass/a11y";
import { MAX_FONT_MULTIPLIER, type as typeScale } from "../../theme/glass";
import { appMaxWidth, c, r, sp } from "../../theme/tokens";

// ---------- pure helpers ----------

export interface UpNextView { plan: Exclude<UpNextPlan, "none">; nextN: number; title: string | null; poster: string | null }

/**
 * What the card shows after episode n of seriesId: null when nothing playable follows (the Player shows EndCard or nothing).
 * The next episode comes from nextActionFor (money off: a next released episode is always "play").
 */
export function upNextView(catalog: CatalogV3 | null | undefined, state: DeviceState | null | undefined, now: number, seriesId: string, n: number, opts: UpNextOpts): UpNextView | null {
  const cat = seriesCatalog(catalog, seriesId);
  if (!cat || !state) return null;
  const next = nextActionFor({ catalog: cat, currentN: n, entitlements: seriesView(state, seriesId).entitlements, now });
  const plan = upNextPlan(next, opts);
  if (plan === "none" || typeof next.n !== "number") return null;
  const ep = cat.episodes.find((e) => e.n === next.n);
  const str = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
  return { plan, nextN: next.n, title: ep && str(ep.title) ? ep.title : null, poster: ep && str(ep.poster) ? ep.poster : str(cat.series.poster) ? cat.series.poster : null };
}

/** Whole seconds left in the countdown, UP_NEXT_SEC..0 (bad input counts as no time elapsed). */
export const secondsLeft = (elapsedMs: number): number =>
  Math.min(UP_NEXT_SEC, Math.max(0, Math.ceil((UP_NEXT_MS - (Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0)) / 1000)));
/** True once the countdown has run out (time to play the next episode). */
export const countdownDue = (elapsedMs: number): boolean => Number.isFinite(elapsedMs) && elapsedMs >= UP_NEXT_MS;

/** Visible heading: "Episode 3 · The Key", or "Episode 3" without a title. */
export const upNextHeading = (n: number, title: string | null): string => (title ? t("ep_label_title", { n, title }) : t("ep_label", { n }));
/** Spoken heading (no visual dot): "Episode 3, The Key". */
export const upNextHeadingA11y = (n: number, title: string | null): string => (title ? t("player_h1", { n, title }) : t("ep_label", { n }));
/** The single announcement when the card appears: "Up next, Episode 3, The Key" (+ ", Starts in 5 s" with a countdown). */
export function upNextAnnouncement(v: Pick<UpNextView, "plan" | "nextN" | "title">): string {
  const parts = [t("upnext_label"), upNextHeadingA11y(v.nextN, v.title)];
  if (v.plan === "countdown") parts.push(t("upnext_starts", { s: UP_NEXT_SEC }));
  return parts.join(", ");
}
/** Primary button text: "Play now" during a countdown, "Play next" on the manual card. */
export const upNextPrimary = (plan: UpNextView["plan"]): string => t(plan === "countdown" ? "upnext_play_now" : "upnext_play_next");

// ---------- hooks ----------

/** Screen reader on/off plus whether the OS answered yet (the countdown never starts before both a11y values are known). */
function useScreenReader(): { on: boolean; known: boolean } {
  const [v, setV] = useState({ on: false, known: false });
  useEffect(() => {
    let live = true;
    const done = (on: boolean) => { if (live) setV({ on, known: true }); };
    try {
      const p = AccessibilityInfo.isScreenReaderEnabled?.();
      if (p) p.then(done).catch(() => done(false)); else done(false);
    } catch { done(false); }
    const sub = AccessibilityInfo.addEventListener?.("screenReaderChanged", (on: boolean) => done(on));
    return () => { live = false; sub?.remove?.(); };
  }, []);
  return v;
}

const artSource = (p: string | null): ImageSourcePropType | null =>
  posterSource(p ?? undefined) ?? (typeof p === "string" && /^https?:\/\//.test(p) ? { uri: p } : null);

// ---------- component ----------

export interface UpNextProps {
  seriesId: string;
  /** The episode that just ended. */
  n: number;
  onPlayNext: (n: number) => void;
  /** Not used by the up-next card (EndCard uses it); part of the shared end-of-episode contract. */
  onReplay: (n: number) => void;
  /** Cancel: the Player stays at the end frame, paused. */
  onClose: () => void;
}

/** C-upnext overlay. Renders nothing when no playable episode follows `n` or before the OS a11y settings are known. */
export function UpNext({ seriesId, n, onPlayNext, onClose }: UpNextProps): React.ReactElement | null {
  const { state, fullCatalog, now } = useApp();
  const { reduceMotion, motionKnown } = useGlassA11y();
  const sr = useScreenReader();
  const known = motionKnown && sr.known;
  // A screen reader or Reduce Motion turning on mid-countdown switches to the manual card (the timer effect is cleared).
  const v = known ? upNextView(fullCatalog, state, now(), seriesId, n, { autoplayNext: state.settings.autoplayNext, reduceMotion, screenReader: sr.on }) : null;
  const plan = v?.plan ?? null;
  const nextN = v?.nextN ?? null;

  const [left, setLeft] = useState(UP_NEXT_SEC);
  const fired = useRef(false);
  const play = useRef(onPlayNext);
  play.current = onPlayNext;

  // Countdown: ticks the visible seconds, plays the next episode once when it runs out. Cleared on Cancel/unmount/manual.
  useEffect(() => {
    if (plan !== "countdown" || nextN === null) return;
    const start = Date.now();
    setLeft(UP_NEXT_SEC);
    const id = setInterval(() => {
      const el = Date.now() - start;
      setLeft(secondsLeft(el));
      if (countdownDue(el) && !fired.current) { fired.current = true; clearInterval(id); play.current(nextN); }
    }, 250);
    return () => clearInterval(id);
  }, [plan, nextN]);

  // Announce once per card (not every second).
  const announced = useRef<number | null>(null);
  useEffect(() => {
    if (!v || announced.current === v.nextN) return;
    announced.current = v.nextN;
    AccessibilityInfo.announceForAccessibility?.(upNextAnnouncement(v));
  }, [v]);

  if (!v) return null;
  const art = artSource(v.poster);
  const press = (fn: () => void) => () => { fired.current = true; fn(); };
  return (
    <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.6)" }}>
      <View style={{ position: "absolute", top: 60, left: sp[4] }}><AiChip size="lg" /></View>
      <View
        accessibilityRole="summary"
        style={{ position: "absolute", left: sp[4], right: sp[4], bottom: 60, alignSelf: "center", maxWidth: appMaxWidth, backgroundColor: c.surface, borderColor: c.border, borderWidth: 1, borderRadius: 16, padding: 14, gap: sp[3] }}
      >
        <View style={{ flexDirection: "row", gap: sp[3], alignItems: "center" }}>
          {art ? <Image source={art} accessible={false} accessibilityIgnoresInvertColors style={{ width: 60, height: 90, borderRadius: 8 }} resizeMode="cover" /> : null}
          <View style={{ flex: 1, gap: sp[1] }}>
            <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityLabel={t("upnext_label")} style={[typeScale.meta, { color: c.textMuted, textTransform: "uppercase", letterSpacing: 0.5 }]}>{t("upnext_label")}</Text>
            <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityRole="header" accessibilityLabel={upNextHeadingA11y(v.nextN, v.title)} style={[typeScale.section, { color: c.text }]}>{upNextHeading(v.nextN, v.title)}</Text>
            {v.plan === "countdown" ? (
              <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityLiveRegion="none" style={[typeScale.text, { color: c.text }]}>{t("upnext_starts", { s: left })}</Text>
            ) : null}
          </View>
        </View>
        {v.plan === "countdown" ? (
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height: 6, borderRadius: 3, backgroundColor: c.border, overflow: "hidden" }}>
            <View style={{ height: 6, width: `${((UP_NEXT_SEC - left) / UP_NEXT_SEC) * 100}%`, backgroundColor: c.text }} />
          </View>
        ) : null}
        <View style={{ flexDirection: "row", gap: sp[2], flexWrap: "wrap" }}>
          <Btn testID="upnext-play" kind="primary" label={upNextPrimary(v.plan)} reduceMotion={reduceMotion} onPress={press(() => onPlayNext(v.nextN))} />
          <Btn testID="upnext-cancel" kind="secondary" label={t("upnext_cancel")} reduceMotion={reduceMotion} onPress={press(onClose)} />
        </View>
      </View>
    </View>
  );
}

function Btn({ label, kind, onPress, reduceMotion, testID }: { label: string; kind: "primary" | "secondary"; onPress: () => void; reduceMotion: boolean; testID: string }) {
  const [focused, setFocused] = useState(false);
  const primary = kind === "primary";
  const radius = primary ? r.pill : r.md;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={{ flexGrow: 1, flexBasis: 120 }}>
      {({ pressed }) => (
        <View style={{ transform: [{ scale: pressScale(pressed, reduceMotion) }] }}>
          <View style={{
            minHeight: 48, borderRadius: radius, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: sp[3],
            backgroundColor: primary ? (pressed ? c.primaryPressed : c.primary) : pressed ? c.surface : c.surface2,
            borderWidth: primary ? 0 : 1, borderColor: c.border,
          }}>
            {primary ? <GlassIcon name="play" size={16} color={c.onPrimary} filled /> : null}
            <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[primary ? typeScale.headline : typeScale.textLg, { color: primary ? c.onPrimary : c.text }]}>{label}</Text>
          </View>
          {focused ? <View pointerEvents="none" style={focusRingOverlay(radius)} /> : null}
        </View>
      )}
    </Pressable>
  );
}
