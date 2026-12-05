import React, { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AccessibilityInfo, ActivityIndicator, Animated, AppState as RNAppState, findNodeHandle, Image, PanResponder, Pressable, Share, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useEvent, useEventListener } from "expo";
import { Asset } from "expo-asset";
import { useVideoPlayer, VideoView } from "expo-video";
import { useApp } from "../state/AppContext";
import type { Episode } from "../core/types";
import { shouldSave } from "../core/progress";
import { markEnded, recordPlayed, setSetting, toggleLike, toggleMyList } from "../core/deviceActions";
import { seriesView } from "../core/device";
import { nextActionFor } from "../core/episodes";
import { AUTO_HIDE_MS, LOAD_TIMEOUT_MS, autoHideEnabled, controlsVisible, countdownSecs, isSwipeUp, readyPlan, shouldFailOnLoadTimeout, shouldPauseOnAppState, tapAction, upNextPlan, type UpNextPlan } from "../core/playerUi";
import { parseVtt, activeCueText } from "../core/vtt";
import { captionsMode, episodeCaptionsSource } from "../core/captions";
import { clamp, formatTime, seekFraction, seekTarget, seekValueText } from "../core/time";
import { t } from "../data/copy";
import { mediaModule, posterSource } from "../data/media";
import { useUiPrefs } from "./tabs/prefs";
import { EpisodesSheet } from "./EpisodesSheet";
import { ReportSheet } from "./ReportSheet";
import { GlassButton, GlassIcon, GlassSurface, GlassTag, GlassText, MIN_TOUCH, haptic, motion, motionDuration, radius as R, space, useGlassA11y, type GlassIconName } from "../components/glass";

interface Props {
  episode: Episode;
  isLast: boolean;
  /** true while the paywall is shown over the player (video must be paused) */
  suspended: boolean;
  onBack: () => void;
  onEnded: (n: number, manual: boolean) => void;
  /** Episodes sheet pick: Root decides play / paywall / soon (same path as opening from Home). */
  onPickEpisode?: (n: number) => void;
}

export function PlayerScreen(props: Props) {
  const [attempt, setAttempt] = useState(0);
  return <PlayerInner key={`${props.episode.n}-${attempt}`} {...props} onRetry={() => setAttempt((a) => a + 1)} />;
}

/** Playback time lives outside React state: only the components that read it (seek bar, captions, hidden-chrome line) re-render on a 0.25 s tick. */
function createTimeSource() {
  let v = 0;
  const subs = new Set<() => void>();
  return {
    get: () => v,
    set(x: number) { if (x === v) return; v = x; subs.forEach((f) => f()); },
    subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  };
}
type TimeSource = ReturnType<typeof createTimeSource>;
const useTime = (src: TimeSource) => useSyncExternalStore(src.subscribe, src.get, src.get);

function PlayerInner({ episode, isLast, suspended, onBack, onEnded, onPickEpisode, onRetry }: Props & { onRetry: () => void }) {
  const { state, view, sid, store, now, announce, catalog } = useApp();
  const { reduceMotion } = useGlassA11y();
  const { prefs } = useUiPrefs();
  const [epsOpen, setEpsOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const cover = width / height <= 0.75; // D-2: cover on phone-shaped viewports, contain otherwise
  const n = episode.n;
  const src = mediaModule(episode.video);
  const player = useVideoPlayer(src, (p) => { p.timeUpdateEventInterval = 0.25; p.loop = false; p.muted = store.get().settings.muted; });

  const timeSrc = useRef(createTimeSource()).current;
  const [duration, setDuration] = useState(0);
  const [failed, setFailed] = useState(src === null);
  const [ready, setReady] = useState(false);
  const [cues, setCues] = useState<ReturnType<typeof parseVtt>>([]);
  const [ccFailed, setCcFailed] = useState(false);
  const loaded = useRef(false);
  const timeRef = useRef(0);
  const durRef = useRef(0);
  const lastSaved = useRef(0);
  const ended = useRef(false);
  const scrubbing = useRef(false);
  const suspendedRef = useRef(suspended); suspendedRef.current = suspended;
  const [upNext, setUpNext] = useState<UpNextPlan | null>(null);
  const [shown, setShown] = useState(true); // chrome revealed by the last interaction
  const [screenReader, setScreenReader] = useState(false);
  const [switchControl, setSwitchControl] = useState(false);
  const [dockH, setDockH] = useState(150);
  const fade = useRef(new Animated.Value(1)).current;
  const backRef = useRef<any>(null);

  const { isPlaying } = useEvent(player, "playingChange", { isPlaying: player.playing });
  // Seeded with the CURRENT status: the player may already be readyToPlay before the listener attaches (NS-2).
  const { status } = useEvent(player, "statusChange", { status: player.status });

  const save = useCallback((force: boolean) => {
    if (!loaded.current || ended.current || !(timeRef.current > 0)) return;
    const ts = now();
    if (!shouldSave({ lastSavedAt: lastSaved.current, now: ts, force })) return;
    lastSaved.current = ts;
    const tt = timeRef.current, d = durRef.current;
    store.update((s) => recordPlayed(s, sid, n, tt, d, ts));
  }, [n, sid, now, store]);

  useEffect(() => {
    if (status === "readyToPlay" && !loaded.current) {
      loaded.current = true;
      const d = player.duration;
      durRef.current = d; setDuration(d);
      const plan = readyPlan({ saved: seriesView(store.get(), sid).progress[n], duration: d, suspended: suspendedRef.current });
      if (plan.resumeAt > 0) { player.currentTime = plan.resumeAt; timeRef.current = plan.resumeAt; timeSrc.set(plan.resumeAt); }
      setReady(true);
      if (plan.autoplay) player.play();
    } else if (status === "error") {
      setFailed(true);
    }
  }, [status, player, store, sid, n, timeSrc]);

  // Stall / timeout (AC-54): still loading after 10 s -> error screen with Try again.
  useEffect(() => {
    const id = setTimeout(() => { if (!loaded.current && shouldFailOnLoadTimeout(player.status)) setFailed(true); }, LOAD_TIMEOUT_MS);
    return () => clearTimeout(id);
  }, [player]);

  useEventListener(player, "timeUpdate", ({ currentTime }) => {
    timeRef.current = currentTime;
    if (!scrubbing.current) timeSrc.set(currentTime);
    save(false);
  });
  useEventListener(player, "playToEnd", () => {
    if (ended.current) return;
    ended.current = true;
    store.update((s) => markEnded(s, sid, n, durRef.current, now()));
    // End-of-episode beat: a 3 s card first when the next episode will play or hit the paywall.
    const plan = upNextPlan(nextActionFor({ catalog, currentN: n, entitlements: store.entitlements(sid), now: now() }), catalog, reduceMotion, prefs.autoAdvance);
    if (plan) setUpNext(plan); else onEnded(n, false);
  });
  useEffect(() => { if (!isPlaying) save(true); }, [isPlaying, save]);

  // settings -> player
  useEffect(() => { player.muted = state.settings.muted; }, [player, state.settings.muted]);
  // paywall over the player: pause (AC-22)
  useEffect(() => { if (suspended) { try { player.pause(); } catch { /* released */ } save(true); } }, [suspended, player, save]);
  // leaving the app: save and pause
  useEffect(() => {
    // Only "background" pauses. iOS also reports "inactive" for the dev menu, Control Center and system banners; pausing on it
    // is the likely cause of the Pause -> Play flip seen at 0:23 in the E2E run (see core/playerUi.ts, NOT confirmed on device).
    const sub = RNAppState.addEventListener("change", (st) => {
      if (st !== "active") save(true);
      if (shouldPauseOnAppState(st)) { try { player.pause(); } catch { /* released */ } }
    });
    return () => { sub.remove(); save(true); };
  }, [player, save]);

  // captions: loaded from the bundled .vtt
  useEffect(() => {
    const path = episodeCaptionsSource(episode);
    const mod = mediaModule(path ?? undefined);
    if (!path || mod === null) return;
    let alive = true;
    (async () => {
      try {
        const asset = Asset.fromModule(mod);
        await asset.downloadAsync();
        const txt = await (await fetch(asset.localUri ?? asset.uri)).text();
        const parsed = txt.length > 262144 ? [] : parseVtt(txt);
        if (alive) { setCues(parsed); setCcFailed(parsed.length === 0); }
      } catch { if (alive) setCcFailed(true); }
    })();
    return () => { alive = false; };
  }, [episode]);

  // move screen-reader focus to Back on entry (AC-9/42)
  useEffect(() => {
    const id = setTimeout(() => { const h = backRef.current ? findNodeHandle(backRef.current) : null; if (h) AccessibilityInfo.setAccessibilityFocus(h); }, 500);
    return () => clearTimeout(id);
  }, []);

  // Assistive tech that needs the controls in place (an alpha-0 control is dropped from the accessibility tree): never auto-hide.
  useEffect(() => {
    AccessibilityInfo.isScreenReaderEnabled().then(setScreenReader).catch(() => {});
    // React Native exposes no Switch Control flag (verified in its AccessibilityInfo types); call it only if a future version adds it.
    const ai = AccessibilityInfo as any;
    try { ai.isSwitchControlEnabled?.()?.then?.(setSwitchControl)?.catch?.(() => {}); } catch { /* not available */ }
    const a = AccessibilityInfo.addEventListener("screenReaderChanged", setScreenReader);
    return () => { a.remove(); };
  }, []);

  const [pokes, setPokes] = useState(0);
  const poke = useCallback(() => { setShown(true); setPokes((k) => k + 1); }, []);
  const hideOn = autoHideEnabled({ pref: prefs.autoHideControls, screenReader, switchControl });
  useEffect(() => { setShown(true); }, [isPlaying]);
  const visible = !upNext && controlsVisible({ isPlaying, idleMs: shown ? 0 : AUTO_HIDE_MS, held: !hideOn });
  // Auto-hide: 3.5 s after the last interaction, only while playing and only when allowed.
  useEffect(() => {
    if (!isPlaying || !hideOn || upNext || !shown) return;
    const id = setTimeout(() => setShown(false), AUTO_HIDE_MS);
    return () => clearTimeout(id);
  }, [isPlaying, hideOn, upNext, shown, pokes]);
  useEffect(() => {
    Animated.timing(fade, { toValue: visible || upNext ? 1 : 0, duration: motionDuration(motion.base, reduceMotion), useNativeDriver: true }).start();
  }, [visible, upNext, reduceMotion, fade]);

  const ccMode = captionsMode(episode, state.settings.captions, ccFailed);
  const toggle = () => {
    if (isPlaying) player.pause();
    else if (ended.current) { ended.current = false; setUpNext(null); player.replay(); }
    else player.play();
  };
  const seekToSec = useCallback((sec: number) => {
    const d = durRef.current; if (!d) return;
    const v = clamp(sec, 0, d); player.currentTime = v; timeRef.current = v; timeSrc.set(v);
    poke();
  }, [player, poke, timeSrc]);
  const liked = view.likes.includes(n);
  const onList = view.myList;
  const onLike = () => { poke(); haptic("selection"); store.update((s) => toggleLike(s, sid, n, now())); AccessibilityInfo.announceForAccessibility(t(liked ? "player_rail_unliked" : "player_rail_liked", { n })); };
  const onMyList = () => { poke(); haptic("selection"); store.update((s) => toggleMyList(s, sid)); AccessibilityInfo.announceForAccessibility(t(onList ? "player_rail_removed" : "player_rail_added")); };
  // Plain text only: no URL, no tracking parameters.
  const onShare = () => { poke(); haptic("light"); Share.share({ message: t("player_rail_share_message") }).catch(() => {}); };
  const onEpisodes = () => { poke(); haptic("light"); setEpsOpen(true); };
  const goNext = useCallback(() => { save(true); onEnded(n, true); }, [save, onEnded, n]);

  // Swipe up = next episode (react-native core PanResponder; gesture-handler needs a root view we do not own). The Next button stays the accessible way.
  const swipe = useRef<() => void>(() => {});
  swipe.current = () => { if (!isLast && !upNext) goNext(); };
  const swipePan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => g.dy < -12 && Math.abs(g.dy) > 2 * Math.abs(g.dx),
    onPanResponderRelease: (_, g) => { if (isSwipeUp({ dx: g.dx, dy: g.dy, vy: g.vy })) swipe.current(); },
  }), []);

  if (failed) {
    return (
      <View style={[styles.root, styles.center]}>
        <GlassSurface tint="dark" elevation={3} radius={R.xl} style={{ width: "100%", maxWidth: 360 }} contentStyle={{ padding: space[6], gap: space[4] }}>
          <GlassText variant="title2" accessibilityRole="header" style={{ textAlign: "center" }}>{t("error_video_title")}</GlassText>
          <GlassText muted style={{ textAlign: "center" }}>{t("error_video_body_native")}</GlassText>
          <GlassButton testID="video-retry" label={t("error_retry")} icon="play" onPress={onRetry} />
          <GlassButton label={t("error_back_to_episodes")} variant="secondary" onPress={onBack} />
        </GlassSurface>
      </View>
    );
  }

  const ctlBottom = Math.max(insets.bottom, space[3]);
  const chromePointer = visible ? "box-none" : "none"; // hidden chrome stays in the accessibility tree but cannot be hit by touch
  const epSpoken = t("player_h1", { n, title: episode.title ?? "" });
  const capBottom = upNext ? ctlBottom + 200 : visible ? ctlBottom + dockH + space[3] : ctlBottom + space[6];
  return (
    <View style={styles.root} testID="player-root">
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit={cover ? "cover" : "contain"} nativeControls={false} accessible={false} importantForAccessibility="no" />
      <View style={StyleSheet.absoluteFill} {...swipePan.panHandlers}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => { if (tapAction(visible) === "reveal") poke(); else { poke(); toggle(); } }} accessible={false} importantForAccessibility="no" testID="tap-area" />
      </View>

      {!ready ? (
        <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none" accessible accessibilityLabel={t("player_loading_video_native")} testID="player-loading">
          <ActivityIndicator color="#ffffff" />
        </View>
      ) : null}

      <HiddenLine src={timeSrc} duration={duration} fade={fade} />

      {/* top bar: glass back button (fades with the chrome) */}
      <Animated.View style={[styles.top, { paddingTop: insets.top, opacity: fade }]} pointerEvents={chromePointer}>
        <View ref={backRef} collapsable={false}>
          <Pressable testID="back" accessibilityRole="button" accessibilityLabel={t("player_back_aria")} onPress={() => { save(true); onBack(); }} style={{ minHeight: MIN_TOUCH, minWidth: MIN_TOUCH }}>
            <GlassSurface tint="dark" radius={R.pill} elevation={1} contentStyle={styles.backIn}>
              <GlassIcon name="chevronLeft" size={18} />
              <GlassText variant="subhead" style={{ fontWeight: "700" }}>{t("player_back")}</GlassText>
            </GlassSurface>
          </Pressable>
        </View>
      </Animated.View>

      {/* AI disclosure: ALWAYS visible (never fades), one line on the right so it stays above the burned-in label (video y ~12-15 %, left side) */}
      <View style={[styles.aiWrap, { top: insets.top + 2 }]} pointerEvents="none" accessible accessibilityLabel={`${t("ai_badge")}. ${epSpoken}`}>
        <GlassSurface tint="dark" radius={R.md} elevation={0} blur={false} contentStyle={{ paddingHorizontal: space[3], paddingVertical: space[1] + 2 }}>
          <GlassText variant="caption" testID="ai-badge" style={{ fontWeight: "800", letterSpacing: 1 }}>{t("ai_badge")}</GlassText>
        </GlassSurface>
      </View>

      <Captions src={timeSrc} cues={cues} on={ccMode === "on"} bottom={capBottom} />

      {/* right rail: above the dock, hides with it, stays in the accessibility tree */}
      {!upNext ? (
        <Animated.View style={[styles.rail, { bottom: ctlBottom + dockH + space[3], opacity: fade }]} pointerEvents={chromePointer} testID="rail">
          <RailButton testID="rail-like" label={t("player_rail_like")} icon="heart" on={liked} onPress={onLike} />
          <RailButton testID="rail-mylist" label={t("player_rail_mylist")} icon="bookmark" on={onList} onPress={onMyList} />
          <RailButton testID="rail-share" label={t("player_rail_share")} icon="share" onPress={onShare} />
          <RailButton testID="rail-episodes" label={t("player_rail_episodes")} icon="list" onPress={onEpisodes} />
          <RailButton testID="rail-report" label={t("report_btn")} accessibleName={t("report_open")} icon="alert" onPress={() => { poke(); setReportOpen(true); }} />
        </Animated.View>
      ) : null}
      {epsOpen ? <EpisodesSheet visible currentN={n} onClose={() => setEpsOpen(false)} onPick={(k) => { setEpsOpen(false); setUpNext(null); onPickEpisode?.(k); }} /> : null}

      {reportOpen ? <ReportSheet visible episodeN={n} onClose={() => setReportOpen(false)} /> : null}

      {upNext ? (
        <UpNextCard
          plan={upNext} bottom={ctlBottom} paused={epsOpen || reportOpen || suspended}
          onGo={() => onEnded(n, false)}
          onCancel={() => { setUpNext(null); setShown(true); announce(t("player_up_next_cancelled", { n })); }}
        />
      ) : (
        <Animated.View style={[styles.bottom, { paddingBottom: ctlBottom, opacity: fade }]} pointerEvents={chromePointer}>
          <GlassSurface tint="dark" radius={R.xl} elevation={2} onLayout={(e: LayoutChangeEvent) => setDockH(e.nativeEvent.layout.height)} contentStyle={{ padding: space[3], gap: space[2] }}>
            <GlassText variant="footnote" muted accessible accessibilityRole="header" accessibilityLabel={epSpoken}>{t("ep_label_title", { n, title: episode.title ?? "" })}</GlassText>
            <SeekBar src={timeSrc} duration={duration} onSeek={seekToSec} onScrub={(on) => { scrubbing.current = on; }} />
            <View style={styles.row}>
              <DockButton testID="play" label={t(isPlaying ? "player_pause" : "player_play")} icon={isPlaying ? "pause" : "play"} onPress={() => { poke(); toggle(); }} />
              <DockButton testID="mute" label={t(state.settings.muted ? "player_unmute" : "player_mute")} oneLine onPress={() => { poke(); store.update((s) => setSetting(s, "muted", !s.settings.muted)); }} />
              <DockButton testID="cc" label="CC" accessibleName={t("player_captions_name")} selected={ccMode === "on"} disabled={ccMode === "unavailable"}
                onPress={() => { poke(); if (ccMode === "unavailable") announce(t("player_captions_unavailable")); else store.update((s) => setSetting(s, "captions", !s.settings.captions)); }} />
              {!isLast ? <DockButton testID="next" label={t("player_next")} accessibleName={t("player_next_aria")} icon="chevronRight" iconAfter onPress={goNext} /> : null}
            </View>
          </GlassSurface>
        </Animated.View>
      )}
    </View>
  );
}

/** Captions read the time source themselves, so a tick re-renders only this view. Scrim per GLASS.md contrast contract (white on 72% black = 9:1). */
const Captions = memo(function Captions({ src, cues, on, bottom }: { src: TimeSource; cues: ReturnType<typeof parseVtt>; on: boolean; bottom: number }) {
  const time = useTime(src);
  const caption = on ? activeCueText(cues, time) : "";
  if (!caption) return null;
  return (
    <View style={[styles.capWrap, { bottom }]} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <GlassText style={styles.cap} testID="caption" color="#ffffff">{caption}</GlassText>
    </View>
  );
});

/** Thin progress line shown while the chrome is hidden. */
const HiddenLine = memo(function HiddenLine({ src, duration, fade }: { src: TimeSource; duration: number; fade: Animated.Value }) {
  const time = useTime(src);
  const pct = duration ? clamp(time / duration, 0, 1) * 100 : 0;
  return (
    <Animated.View pointerEvents="none" style={[styles.line, { bottom: 0, opacity: fade.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]} accessible={false} importantForAccessibility="no">
      <View style={{ height: 3, width: `${pct}%`, backgroundColor: "rgba(255,255,255,0.9)" }} />
    </Animated.View>
  );
});

/** Rail tile: icon over a visible caption (wraps at large text). Name starts with the caption; selected = filled icon + state (not colour only). Tint-only glass (blur budget). */
const RailButton = memo(function RailButton({ label, accessibleName, icon, on, onPress, testID }: { label: string; accessibleName?: string; icon: GlassIconName; on?: boolean; onPress: () => void; testID: string }) {
  const toggle = on !== undefined;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibleName ?? label} accessibilityState={toggle ? { selected: on } : undefined} onPress={onPress}
      style={({ pressed }) => [{ minWidth: 60, maxWidth: 96, minHeight: 48, opacity: pressed ? 0.75 : 1 }]}>
      <GlassSurface tint="dark" radius={R.lg} elevation={1} blur={false} contentStyle={{ minHeight: 56, minWidth: 60, paddingHorizontal: space[2], paddingVertical: space[2], alignItems: "center", justifyContent: "center", gap: 2 }}>
        <GlassIcon name={icon} size={24} filled={!!on} color={on && icon === "heart" ? "#ffb5b8" : "#ffffff"} />
        <GlassText variant="caption" style={{ fontWeight: "700", textAlign: "center" }}>{label}</GlassText>
      </GlassSurface>
    </Pressable>
  );
});

/** Dock button on glass: >= 44 pt, label always visible, accessible name starts with the visible text (or is the static CC name). */
const DockButton = memo(function DockButton({ label, accessibleName, icon, iconAfter, selected, disabled, oneLine, onPress, testID }: {
  label: string; accessibleName?: string; icon?: "play" | "pause" | "chevronRight"; iconAfter?: boolean; selected?: boolean; disabled?: boolean; oneLine?: boolean; onPress: () => void; testID: string;
}) {
  const fg = selected ? "#0d0b12" : "#ffffff";
  const ic = icon ? <GlassIcon name={icon} size={18} color={fg} /> : null;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibleName ?? label} accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      onPress={onPress} style={({ pressed }) => [styles.btn, selected && styles.btnOn, pressed && { opacity: 0.7 }, disabled && { opacity: 0.5 }]}>
      {!iconAfter ? ic : null}
      <GlassText variant="subhead" color={fg} numberOfLines={oneLine ? 1 : undefined} adjustsFontSizeToFit={oneLine} minimumFontScale={0.8} style={{ fontWeight: "700", flexShrink: 1 }}>{label}</GlassText>
      {iconAfter ? ic : null}
    </Pressable>
  );
});

/**
 * 3 s glass card: next episode, progress ring, cancel. Reduce Motion: static text, no ring animation, still advances.
 * The timer belongs to this card only: it stops while the Episodes sheet or the paywall is open (`paused`), when the card is
 * dismissed, and when the episode changes (the player remounts), so it can never fire a stale advance (NS-3).
 * `plan.auto === false` (Settings: autoplay off): no timer at all, the viewer chooses.
 */
function UpNextCard({ plan, bottom, paused, onGo, onCancel }: { plan: UpNextPlan; bottom: number; paused: boolean; onGo: () => void; onCancel: () => void }) {
  const [secs, setSecs] = useState(countdownSecs(0));
  const prog = useRef(new Animated.Value(0)).current;
  const go = useRef(onGo); go.current = onGo;
  const fired = useRef(false);
  useEffect(() => { AccessibilityInfo.announceForAccessibility(t("player_up_next_announce", { title: plan.title })); }, [plan]);
  useEffect(() => {
    if (!plan.auto || paused) return;
    const start = Date.now();
    prog.setValue(0);
    const done = setTimeout(() => { if (!fired.current) { fired.current = true; go.current(); } }, plan.ms);
    let tick: ReturnType<typeof setInterval> | undefined;
    if (plan.animate) {
      Animated.timing(prog, { toValue: 1, duration: plan.ms, easing: (x) => x, useNativeDriver: false }).start();
      tick = setInterval(() => setSecs(countdownSecs(Date.now() - start)), 250);
    }
    return () => { clearTimeout(done); if (tick) clearInterval(tick); prog.stopAnimation(); };
  }, [plan, prog, paused]);
  const size = 56, stroke = 5, rad = (size - stroke) / 2, circ = 2 * Math.PI * rad;
  const src = posterSource(plan.poster);
  const title = t("player_up_next", { title: plan.title });
  return (
    <View style={[styles.bottom, { paddingBottom: bottom }]} pointerEvents="box-none" testID="up-next">
      <GlassSurface tint="dark" radius={R.xl} elevation={3} contentStyle={{ padding: space[4], gap: space[3] }}>
        <View style={{ flexDirection: "row", gap: space[3], alignItems: "center" }}>
          {src ? <Image source={src} accessible={false} style={{ width: 48, height: 72, borderRadius: R.sm }} /> : null}
          <View style={{ flex: 1, gap: 2 }} accessible accessibilityRole="header" accessibilityLabel={`${title}. ${t("player_up_next_ep", { n: plan.n })}${plan.locked ? ". " + t("paywall_locked_word") : ""}`}>
            <GlassText variant="headline">{title}</GlassText>
            <GlassText variant="caption" muted>{t("player_up_next_ep", { n: plan.n })}</GlassText>
            {plan.locked ? <GlassTag kind="locked" /> : null}
          </View>
          {plan.animate ? (
            <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }} accessible={false} importantForAccessibility="no">
              <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
                <Circle cx={size / 2} cy={size / 2} r={rad} stroke="rgba(255,255,255,0.28)" strokeWidth={stroke} fill="none" />
                <AnimatedCircle cx={size / 2} cy={size / 2} r={rad} stroke="#ffffff" strokeWidth={stroke} fill="none" strokeLinecap="round"
                  strokeDasharray={`${circ}`} strokeDashoffset={prog.interpolate({ inputRange: [0, 1], outputRange: [circ, 0] })}
                  rotation={-90} originX={size / 2} originY={size / 2} />
              </Svg>
              <GlassText variant="headline">{secs}</GlassText>
            </View>
          ) : null}
        </View>
        {plan.auto && !plan.animate ? <GlassText variant="caption" muted>{t("player_up_next_in_still")}</GlassText> : null}
        <View style={{ flexDirection: "row", gap: space[2] }}>
          <GlassButton testID="up-next-cancel" label={t("player_up_next_cancel")} accessibilityHint={t("player_up_next_cancel_hint")} variant="secondary" onPress={onCancel} style={{ flex: 1 }} />
          <GlassButton testID="up-next-go" label={t(plan.locked ? "player_up_next_unlock" : "player_up_next_play")} onPress={() => { if (!fired.current) { fired.current = true; onGo(); } }} style={{ flex: 1 }} />
        </View>
      </GlassSurface>
    </View>
  );
}
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * Seek bar. The bar View is the only touch target (children have pointerEvents none), so locationX is always relative to the bar
 * and grabbing the thumb no longer jumps the position (NS-1). A tap seeks on release; a drag scrubs live.
 */
function SeekBar({ src, duration, onSeek, onScrub }: { src: TimeSource; duration: number; onSeek: (sec: number) => void; onScrub: (on: boolean) => void }) {
  const time = useTime(src);
  const w = useRef(1);
  const dur = useRef(duration); dur.current = duration;
  const moved = useRef(false);
  const at = (x: number) => seekFraction(x, 0, w.current) * dur.current;
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { moved.current = false; onScrub(true); },
    onPanResponderMove: (e, g) => { if (!moved.current && Math.abs(g.dx) < 3) return; moved.current = true; onSeek(at(e.nativeEvent.locationX)); },
    onPanResponderRelease: (e) => { if (!moved.current) onSeek(at(e.nativeEvent.locationX)); onScrub(false); },
    onPanResponderTerminate: () => onScrub(false),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [onSeek, onScrub]);
  const pct = duration ? clamp(time / duration, 0, 1) * 100 : 0;
  return (
    <View>
      <View
        testID="seekbar"
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={t("player_seek_aria")}
        accessibilityValue={{ min: 0, max: Math.round(duration), now: Math.round(time), text: seekValueText(time, duration) }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(ev) => onSeek(seekTarget(time, ev.nativeEvent.actionName === "increment" ? 5 : -5, duration))}
        onLayout={(e: LayoutChangeEvent) => { w.current = Math.max(1, e.nativeEvent.layout.width); }}
        style={styles.barHit}
        {...pan.panHandlers}
      >
        <View style={styles.track} pointerEvents="none"><View style={[styles.fill, { width: `${pct}%` }]} /></View>
        <View style={[styles.thumb, { left: `${pct}%` }]} pointerEvents="none" />
      </View>
      <GlassText variant="caption" style={{ textAlign: "right" }} accessible={false} importantForAccessibility="no">{formatTime(time)} / {formatTime(duration)}</GlassText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  center: { alignItems: "center", justifyContent: "center", padding: space[6] },
  top: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: space[4], flexDirection: "row", justifyContent: "flex-start", alignItems: "flex-start" },
  aiWrap: { position: "absolute", right: space[4], maxWidth: "50%" },
  backIn: { flexDirection: "row", alignItems: "center", gap: space[1], paddingHorizontal: space[3], minHeight: MIN_TOUCH },
  bottom: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: space[3] },
  line: { position: "absolute", left: 0, right: 0, backgroundColor: "rgba(255,255,255,0.25)" },
  row: { flexDirection: "row", flexWrap: "wrap", gap: space[2] },
  btn: { flexGrow: 1, flexBasis: 72, minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, borderRadius: R.pill, paddingHorizontal: space[3], paddingVertical: space[1], flexDirection: "row", gap: space[1], alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.14)", borderWidth: 1, borderColor: "rgba(255,255,255,0.28)" },
  btnOn: { backgroundColor: "#ffffff", borderColor: "#ffffff" },
  capWrap: { position: "absolute", left: 72, right: 72, alignItems: "center" }, // 72 pt side margins keep captions clear of the right rail
  rail: { position: "absolute", right: space[3], gap: space[2], alignItems: "center" },
  cap: { backgroundColor: "rgba(0,0,0,0.72)", fontSize: 18, lineHeight: 24, fontWeight: "600", textAlign: "center", maxWidth: "100%", paddingHorizontal: 10, paddingVertical: 4, borderRadius: R.sm, overflow: "hidden" },
  barHit: { height: 48, justifyContent: "center" },
  track: { height: 6, backgroundColor: "rgba(255,255,255,0.45)", borderRadius: 3, overflow: "hidden" },
  fill: { height: 6, backgroundColor: "#ffffff" },
  thumb: { position: "absolute", width: 18, height: 18, borderRadius: 9, marginLeft: -9, backgroundColor: "#ffffff", top: 15 },
});
