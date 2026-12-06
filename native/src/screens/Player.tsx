// Player (W2-36 N-PLAYER, spec 2.12 + section 4 tablet player; boards Player, C-playing, C-paused, C-buffering, C-error,
// G-tabplayer, C-speedcc, H-a11y). Decisions live in core/playerUi.ts (tested in __tests__/playerUi.test.ts).
// End of episode: UpNext / EndCard (screens/player/*, W2-37) get {seriesId, n, onPlayNext, onReplay, onClose}.
import React, { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AccessibilityInfo, ActivityIndicator, Animated, AppState as RNAppState, findNodeHandle, PanResponder, Pressable, StyleSheet, Text, View, useWindowDimensions, type LayoutChangeEvent } from "react-native";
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
import { endCard, seriesDetail } from "../core/detail";
import {
  AUTO_HIDE_MS, LOAD_TIMEOUT_MS, NATIVE_SHARE_URL, autoHideEnabled, captionText, chromeHeld, controlsVisible, endOfEpisode, isSwipeUp,
  playbackRate, playerState, railItems, readyPlan, shouldFailOnLoadTimeout, shouldPauseOnAppState, speedNumber, tapAction, videoBox,
  type EndBeat, type RailItem,
} from "../core/playerUi";
import { parseVtt, activeCueText } from "../core/vtt";
import { captionsMode, episodeCaptionsSource } from "../core/captions";
import { clamp, formatTime, seekFraction, seekTarget, seekValueText } from "../core/time";
import type { Sheet } from "../core/navStack";
import { t } from "../data/copy";
import { mediaModule } from "../data/media";
import { useUiPrefs } from "./tabs/prefs";
import { EpisodesSheet } from "./EpisodesSheet";
import { ReportSheet } from "./ReportSheet";
import { useBackSwipeBlock } from "./StackView";
import { UpNext } from "./player/UpNext";
import { EndCard } from "./player/EndCard";
import { AiChip } from "../components/dc";
import { GlassIcon, haptic, motion, motionDuration, useGlassA11y, type GlassIconName } from "../components/glass";
import { MAX_FONT_MULTIPLIER, type as typeScale } from "../theme/glass";
import { c, hit, r, sp } from "../theme/tokens";

interface Props {
  episode: Episode;
  isLast: boolean;
  /** true while the paywall is shown over the player (video must be paused) */
  suspended: boolean;
  onBack: () => void;
  onEnded: (n: number, manual: boolean) => void;
  /** Episodes sheet pick: Root decides play / paywall / soon (same path as opening from Home). */
  onPickEpisode?: (n: number) => void;
  /**
   * Shell navigation (Root adapter): opens the Episodes / Playback / Report sheets and pushes Series detail.
   * Optional until the adapter passes it; without it Episodes and Report fall back to the legacy in-player sheets and
   * the speed button and series link are not drawn.
   */
  dispatch?: (e: { type: "sheet"; sheet: Sheet | null } | { type: "push"; screen: { name: "series"; seriesId: string } }) => unknown;
  /** A shell sheet is open over the player (holds the chrome). */
  sheetOpen?: boolean;
}

export function PlayerScreen(props: Props) {
  const [attempt, setAttempt] = useState(0);
  return <PlayerInner key={`${props.episode.n}-${attempt}`} {...props} onRetry={() => setAttempt((a) => a + 1)} />;
}

/** Playback time lives outside React state: only the components that read it (seek bar, captions, progress line) re-render on a 0.25 s tick. */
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

const RAIL_ICON: Record<RailItem, GlassIconName> = { like: "heart", mylist: "bookmark", episodes: "list", share: "share", captions: "info", more: "alert" };
const TABLET_RAIL = 88; // room for the rail beside the 9:16 video

function PlayerInner({ episode, isLast, suspended, onBack, onEnded, onPickEpisode, dispatch, sheetOpen = false, onRetry }: Props & { onRetry: () => void }) {
  const { state, view, sid, store, now, announce, catalog, fullCatalog, layout } = useApp();
  const { reduceMotion } = useGlassA11y();
  const { prefs } = useUiPrefs();
  const blockBack = useBackSwipeBlock();
  const [epsOpen, setEpsOpen] = useState(false); // legacy fallback (no dispatch)
  const [reportOpen, setReportOpen] = useState(false); // legacy fallback (no dispatch)
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const tablet = layout === "tablet";
  const n = episode.n;
  const src = mediaModule(episode.video);
  const player = useVideoPlayer(src, (p) => {
    p.timeUpdateEventInterval = 0.25; p.loop = false;
    const st = store.get().settings; p.muted = st.muted; p.playbackRate = playbackRate(st.speed);
  });

  const timeSrc = useRef(createTimeSource()).current;
  const bufSrc = useRef(createTimeSource()).current;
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
  const [end, setEnd] = useState<EndBeat | null>(null);
  const [shown, setShown] = useState(true); // chrome revealed by the last interaction
  const [focused, setFocused] = useState(0); // controls holding hardware-keyboard / switch focus
  const [screenReader, setScreenReader] = useState(false);
  const [switchControl, setSwitchControl] = useState(false);
  const fade = useRef(new Animated.Value(1)).current;
  const backRef = useRef<any>(null);
  const retryRef = useRef<any>(null);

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

  // Stalled > 10 s (first load or a re-buffer) -> error with Try again (spec 2.12 C-buffering).
  useEffect(() => {
    if (!shouldFailOnLoadTimeout(status)) return;
    const id = setTimeout(() => { if (shouldFailOnLoadTimeout(player.status)) setFailed(true); }, LOAD_TIMEOUT_MS);
    return () => clearTimeout(id);
  }, [player, status]);

  useEventListener(player, "timeUpdate", ({ currentTime, bufferedPosition }) => {
    timeRef.current = currentTime;
    if (!scrubbing.current) timeSrc.set(currentTime);
    if (Number.isFinite(bufferedPosition)) bufSrc.set(bufferedPosition);
    save(false);
  });
  useEventListener(player, "playToEnd", () => {
    if (ended.current) return;
    ended.current = true;
    store.update((s) => markEnded(s, sid, n, durRef.current, now()));
    const ts = now();
    const beat = endOfEpisode(
      nextActionFor({ catalog, currentN: n, entitlements: store.entitlements(sid), now: ts }),
      endCard(fullCatalog, store.get(), ts, sid, n),
    );
    if (beat === "leave") onEnded(n, false); else setEnd(beat);
  });
  useEffect(() => { if (!isPlaying) save(true); }, [isPlaying, save]);

  // settings -> player, live (PlaybackSheet changes them through setSetting while the player stays mounted)
  useEffect(() => { player.muted = state.settings.muted; }, [player, state.settings.muted]);
  useEffect(() => { player.playbackRate = playbackRate(state.settings.speed); }, [player, state.settings.speed]);
  // paywall over the player: pause (AC-22)
  useEffect(() => { if (suspended) { try { player.pause(); } catch { /* released */ } save(true); } }, [suspended, player, save]);
  // leaving the app: save and pause (only "background", see core/playerUi.ts)
  useEffect(() => {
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
  // error state: focus moves to Try again (spec 2.12 C-error)
  useEffect(() => {
    if (!failed) return;
    const id = setTimeout(() => { const h = retryRef.current ? findNodeHandle(retryRef.current) : null; if (h) AccessibilityInfo.setAccessibilityFocus(h); }, 300);
    return () => clearTimeout(id);
  }, [failed]);

  // Assistive tech that needs the controls in place: never auto-hide.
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
  const autoHide = autoHideEnabled({ pref: prefs.autoHideControls, screenReader, switchControl });
  const held = chromeHeld({ autoHide, focused: focused > 0, sheetOpen: sheetOpen || epsOpen || reportOpen });
  useEffect(() => { setShown(true); }, [isPlaying]);
  const visible = controlsVisible({ isPlaying, idleMs: shown ? 0 : AUTO_HIDE_MS, held });
  useEffect(() => {
    if (!isPlaying || held || end || !shown) return;
    const id = setTimeout(() => setShown(false), AUTO_HIDE_MS);
    return () => clearTimeout(id);
  }, [isPlaying, held, end, shown, pokes]);
  // Opacity only: hidden chrome stays in the accessibility tree (spec 2.12 C-playing).
  useEffect(() => {
    Animated.timing(fade, { toValue: visible ? 1 : 0, duration: motionDuration(motion.base, reduceMotion), useNativeDriver: true }).start();
  }, [visible, reduceMotion, fade]);
  const focusProps = { onFocus: () => setFocused((k) => k + 1), onBlur: () => setFocused((k) => Math.max(0, k - 1)) };

  const ui = playerState({ failed, end, ready, loading: status === "loading", isPlaying, chromeVisible: visible });
  const ccMode = captionsMode(episode, state.settings.captions, ccFailed);
  const detail = useMemo(() => seriesDetail(fullCatalog, state, now(), sid), [fullCatalog, state, now, sid]);
  const openSheet = (sheet: Sheet) => { poke(); dispatch?.({ type: "sheet", sheet }); };

  const toggle = () => {
    if (isPlaying) player.pause();
    else if (ended.current) { ended.current = false; setEnd(null); player.replay(); }
    else player.play();
  };
  const seekToSec = useCallback((sec: number) => {
    const d = durRef.current; if (!d) return;
    const v = clamp(sec, 0, d); player.currentTime = v; timeRef.current = v; timeSrc.set(v);
    poke();
  }, [player, poke, timeSrc]);
  const liked = view.likes.includes(n);
  const onList = view.myList;
  const rail: Record<RailItem, { label: string; name?: string; on?: boolean; press: () => void }> = {
    like: { label: t("rail_like"), on: liked, press: () => { poke(); haptic("selection"); store.update((s) => toggleLike(s, sid, n, now())); AccessibilityInfo.announceForAccessibility(t(liked ? "player_rail_unliked" : "player_rail_liked", { n })); } },
    mylist: { label: t("rail_mylist"), on: onList, press: () => { poke(); haptic("selection"); store.update((s) => toggleMyList(s, sid)); AccessibilityInfo.announceForAccessibility(t(onList ? "player_rail_removed" : "player_rail_added")); } },
    episodes: { label: t("rail_episodes"), press: () => { haptic("light"); if (dispatch) openSheet({ kind: "episodes", seriesId: sid, currentN: n }); else { poke(); setEpsOpen(true); } } },
    share: { label: t("rail_share"), press: () => openSheet({ kind: "share", seriesId: sid, n }) }, // never drawn while NATIVE_SHARE_URL is null (Q8)
    captions: { label: t("rail_captions"), on: ccMode === "on", press: () => { poke(); if (ccMode === "unavailable") announce(t("player_captions_unavailable")); else store.update((s) => setSetting(s, "captions", !s.settings.captions)); } },
    more: { label: t("rail_more"), name: t("rail_more_aria"), press: () => { if (dispatch) openSheet({ kind: "report", seriesId: sid, n }); else { poke(); setReportOpen(true); } } },
  };
  const openEpisodesFromError = () => { if (dispatch) dispatch({ type: "sheet", sheet: { kind: "episodes", seriesId: sid, currentN: n } }); else onBack(); };

  // Swipe up = next episode (PanResponder). Accessible way: the Episodes sheet.
  const swipe = useRef<() => void>(() => {});
  swipe.current = () => { if (!isLast && !end) { save(true); onEnded(n, true); } };
  const swipePan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => g.dy < -12 && Math.abs(g.dy) > 2 * Math.abs(g.dx),
    onPanResponderRelease: (_, g) => { if (isSwipeUp({ dx: g.dx, dy: g.dy, vy: g.vy })) swipe.current(); },
  }), []);

  const sheets = (
    <>
      {epsOpen ? <EpisodesSheet visible currentN={n} onClose={() => setEpsOpen(false)} onPick={(k) => { setEpsOpen(false); setEnd(null); onPickEpisode?.(k); }} /> : null}
      {reportOpen ? <ReportSheet visible episodeN={n} onClose={() => setReportOpen(false)} /> : null}
    </>
  );

  if (ui === "error") {
    return (
      <View style={[styles.root, styles.center]} testID="player-error">
        <View accessible={false} accessibilityRole="alert" style={styles.errorBox}>
          <Text nativeID="player-error-title" allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityRole="header" style={[typeScale.title2, styles.textCenter]}>{t("error_video_title")}</Text>
          <View ref={retryRef} collapsable={false}>
            <Pressable testID="video-retry" accessibilityRole="button" accessibilityLabel={t("error_retry")} accessibilityHint={t("error_video_title")} onPress={onRetry} style={[styles.pill, styles.primary]}>
              <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.textLg, { color: c.onPrimary }]}>{t("error_retry")}</Text>
            </Pressable>
          </View>
          <Pressable testID="error-episodes" accessibilityRole="button" accessibilityLabel={t("error_back_to_episodes")} onPress={openEpisodesFromError} style={[styles.pill, styles.secondary]}>
            <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.textLg, { color: c.text }]}>{t("error_back_to_episodes")}</Text>
          </Pressable>
          <Pressable testID="error-report" accessibilityRole="link" accessibilityLabel={t("error_report")} onPress={() => { if (dispatch) dispatch({ type: "sheet", sheet: { kind: "report", seriesId: sid, n } }); else setReportOpen(true); }} style={styles.link}>
            <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.text, { color: c.accent, textDecorationLine: "underline" }]}>{t("error_report")}</Text>
          </Pressable>
        </View>
        {sheets}
      </View>
    );
  }

  const epTitle = episode.title ?? "";
  const visTitle = epTitle ? t("player_title", { n, title: epTitle }) : t("ep_label", { n });
  const spokenTitle = epTitle ? t("player_h1", { n, title: epTitle }) : t("ep_label", { n });
  const speed = state.settings.speed;
  const chromePointer = visible ? "box-none" : "none"; // hidden chrome stays in the a11y tree but cannot be hit by touch
  const chromeOn = !end; // the end beat replaces the chrome; the AI chip stays
  const topPad = Math.max(insets.top, sp[2]);
  const bottomPad = Math.max(insets.bottom, sp[3]);

  // --- shared pieces (render order = focus order, H-a11y: Back, Speed, Play/Pause, -10, +10, rail, series title, Seek) ---
  const topBar = (
    <Animated.View style={[styles.topBar, { paddingTop: topPad, opacity: fade }]} pointerEvents={chromePointer}>
      <View ref={backRef} collapsable={false}>
        <Pressable testID="back" accessibilityRole="button" accessibilityLabel={t("player_back_aria")} onPress={() => { save(true); onBack(); }} {...focusProps} style={styles.iconBtn}>
          <GlassIcon name="chevronLeft" size={24} />
        </Pressable>
      </View>
      <Text testID="player-title" allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} numberOfLines={2} accessibilityRole="header" accessibilityLabel={spokenTitle} style={[typeScale.title3, styles.title]}>{visTitle}</Text>
      {dispatch ? (
        <Pressable testID="speed" accessibilityRole="button" accessibilityLabel={t("player_speed_aria", { speed: speedNumber(speed) })} onPress={() => openSheet({ kind: "playback" })} {...focusProps} style={styles.speedBtn}>
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.tag, { color: c.onVideo, fontSize: 14 }]}>{t("speed_value", { speed: speedNumber(speed) })}</Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );
  const playLabel = t(isPlaying ? "player_pause" : "player_play");
  const centre = ui === "paused" && chromeOn ? (
    <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="box-none" testID="centre-controls">
      <View style={styles.centreRow} pointerEvents="box-none">
        <RoundButton testID="back10" label={t("player_back10_aria")} icon="chevronLeft" onPress={() => seekToSec(seekTarget(timeRef.current, -10, durRef.current))} focusProps={focusProps} />
        <RoundButton testID="play-centre" label={playLabel} icon={isPlaying ? "pause" : "play"} big onPress={() => { poke(); toggle(); }} focusProps={focusProps} />
        <RoundButton testID="fwd10" label={t("player_fwd10_aria")} icon="chevronRight" onPress={() => seekToSec(seekTarget(timeRef.current, 10, durRef.current))} focusProps={focusProps} />
      </View>
    </View>
  ) : null;
  const railView = chromeOn ? (
    <Animated.View accessibilityRole="toolbar" accessibilityLabel={t("rail_actions_aria")} style={[tablet ? styles.railTablet : [styles.rail, { bottom: bottomPad + 150 }], { opacity: fade }]} pointerEvents={chromePointer} testID="rail">
      {railItems({ shareUrl: NATIVE_SHARE_URL }).map((k) => {
        const it = rail[k];
        return <RailButton key={k} testID={`rail-${k}`} label={it.label} accessibleName={it.name} icon={RAIL_ICON[k]} on={it.on} onPress={it.press} focusProps={focusProps} />;
      })}
    </Animated.View>
  ) : null;
  const seriesLink = detail && dispatch ? (
    <Pressable testID="series-link" accessibilityRole="link" accessibilityLabel={detail.title} onPress={() => { save(true); dispatch({ type: "push", screen: { name: "series", seriesId: sid } }); }} {...focusProps} style={styles.seriesLink}>
      <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} numberOfLines={2} style={[typeScale.section, { color: c.onVideo, flexShrink: 1 }]}>{detail.title}</Text>
      <GlassIcon name="chevronRight" size={20} />
    </Pressable>
  ) : null;
  const meta = detail ? (
    <View style={styles.metaRow}>
      {detail.meta.genre ? <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.tag, styles.chip]}>{detail.meta.genre}</Text> : null}
      <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.meta, { color: c.onVideo }]}>{t("player_ep_of", { n, total: detail.total })}</Text>
    </View>
  ) : null;
  const seek = <SeekBar src={timeSrc} duration={duration} onSeek={seekToSec} onScrub={(on) => { scrubbing.current = on; blockBack(on); if (on) poke(); }} showTime={!tablet} />;
  const endBeat = end ? (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none" testID={`end-${end}`}>
      {end === "upnext" ? (
        <UpNext seriesId={sid} n={n}
          onPlayNext={() => { setEnd(null); onEnded(n, false); }}
          onReplay={(m: number) => { if (m === n) { ended.current = false; setEnd(null); player.replay(); } else { setEnd(null); onPickEpisode?.(m); } }}
          onClose={() => { setEnd(null); setShown(true); }} />
      ) : (
        <EndCard seriesId={sid} n={n}
          onPlayNext={(m: number) => { setEnd(null); onPickEpisode?.(m); }}
          onReplay={(m: number) => { if (m === n) { ended.current = false; setEnd(null); player.replay(); } else { setEnd(null); onPickEpisode?.(m); } }}
          onClose={() => onBack()} />
      )}
    </View>
  ) : null;

  const video = (
    <>
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit={tablet ? "contain" : width / height <= 0.75 ? "cover" : "contain"} nativeControls={false} accessible={false} importantForAccessibility="no" />
      <View style={StyleSheet.absoluteFill} {...swipePan.panHandlers}>
        {visible ? (
          <Pressable style={StyleSheet.absoluteFill} onPress={() => { if (tapAction(visible) === "toggle") { poke(); toggle(); } }} accessible={false} importantForAccessibility="no" testID="tap-area" />
        ) : (
          <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel={t("player_show_controls_aria")} onPress={poke} testID="show-controls" />
        )}
      </View>
      {ui === "buffering" ? <Buffering reduceMotion={reduceMotion} loaded={bufSrc} duration={duration} /> : null}
      {!visible && ui === "chrome-hidden" ? <ProgressLine src={timeSrc} duration={duration} label={t("player_progress_aria", { n })} /> : null}
      <Captions src={timeSrc} cues={cues} on={ccMode === "on"} size={state.settings.captionSize} bottom={end ? 220 : tablet ? 72 : visible ? bottomPad + 150 : bottomPad + sp[6]} />
    </>
  );

  if (tablet) {
    const TOP = topPad + hit.min + sp[4], BOTTOM = bottomPad + 72;
    const box = videoBox({ width, height, top: TOP, bottom: BOTTOM, side: TABLET_RAIL + sp[6] });
    return (
      <View style={styles.root} testID="player-root">
        {topBar}
        <View style={{ position: "absolute", top: TOP, left: (width - box.w) / 2, width: box.w, height: box.h, borderRadius: r.lg, overflow: "hidden", backgroundColor: c.bg }}>
          {video}
          <View style={styles.aiTablet} pointerEvents="none"><AiChip size="lg" /></View>
          {centre}
          {chromeOn ? <Animated.View style={[styles.seekTablet, { opacity: fade }]} pointerEvents={chromePointer}>{seek}</Animated.View> : null}
          {endBeat}
        </View>
        {railView ? <View style={{ position: "absolute", left: (width + box.w) / 2 + sp[4], top: TOP + box.h / 2 }} pointerEvents="box-none">{railView}</View> : null}
        {chromeOn ? (
          <Animated.View style={[styles.infoTablet, { top: TOP + box.h + sp[3], left: (width - box.w) / 2, width: box.w, opacity: fade }]} pointerEvents={chromePointer}>
            {seriesLink}
            {meta}
            <TimeText src={timeSrc} duration={duration} />
          </Animated.View>
        ) : null}
        {sheets}
      </View>
    );
  }

  return (
    <View style={styles.root} testID="player-root">
      {video}
      {topBar}
      {/* AI disclosure: ALWAYS visible in all 7 states (never fades) */}
      <View style={[styles.aiPhone, { top: topPad + hit.min + sp[1] }]} pointerEvents="none" testID="ai-badge"><AiChip size="lg" /></View>
      {centre}
      {railView}
      {chromeOn ? (
        <Animated.View style={[styles.dock, { paddingBottom: bottomPad, opacity: fade }]} pointerEvents={chromePointer}>
          {seriesLink}
          {meta}
          <View style={styles.dockRow}>
            {ui !== "paused" ? <RoundButton testID="play" label={playLabel} icon={isPlaying ? "pause" : "play"} onPress={() => { poke(); toggle(); }} focusProps={focusProps} /> : null}
            <View style={{ flex: 1 }}>{seek}</View>
          </View>
        </Animated.View>
      ) : null}
      {endBeat}
      {sheets}
    </View>
  );
}

type FocusProps = { onFocus: () => void; onBlur: () => void };

/** Captions read the time source themselves. Size from settings.captionSize, independent of system text size (multiplier 1). */
const Captions = memo(function Captions({ src, cues, on, size, bottom }: { src: TimeSource; cues: ReturnType<typeof parseVtt>; on: boolean; size: unknown; bottom: number }) {
  const time = useTime(src);
  const caption = on ? activeCueText(cues, time) : "";
  if (!caption) return null;
  return (
    <View style={[styles.capWrap, { bottom }]} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Text testID="caption" allowFontScaling maxFontSizeMultiplier={1} style={[typeScale.textLg, captionText(size), styles.cap]}>{caption}</Text>
    </View>
  );
});

/** Thin progress line while the chrome is hidden (spec: progressbar "Episode 2 progress"). */
const ProgressLine = memo(function ProgressLine({ src, duration, label }: { src: TimeSource; duration: number; label: string }) {
  const time = useTime(src);
  const pct = duration ? clamp(time / duration, 0, 1) * 100 : 0;
  return (
    <View pointerEvents="none" style={styles.line} accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }} testID="progress-line">
      <View style={{ height: 3, width: `${pct}%`, backgroundColor: c.progressFill }} />
    </View>
  );
});

/** Buffering: status "Loading video" (visually hidden text), spinner (static ring with Reduce Motion), "Loaded" bar. */
function Buffering({ reduceMotion, loaded, duration }: { reduceMotion: boolean; loaded: TimeSource; duration: number }) {
  const buf = useTime(loaded);
  const pct = duration ? clamp(buf / duration, 0, 1) * 100 : 0;
  return (
    <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none" testID="player-loading">
      <View accessible accessibilityRole="text" accessibilityLiveRegion="polite" accessibilityLabel={t("player_loading_video")}>
        {reduceMotion ? <View style={styles.staticRing} /> : <ActivityIndicator size="large" color={c.onVideo} />}
      </View>
      <View style={styles.line} accessible accessibilityRole="progressbar" accessibilityLabel={t("player_loaded_aria")} accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}>
        <View style={{ height: 3, width: `${pct}%`, backgroundColor: c.progressFill }} />
      </View>
    </View>
  );
}

/** Rail item: 48 pt circle + 12 pt label (wraps at large text). Toggles state selection by filled icon + state (not colour only). */
const RailButton = memo(function RailButton({ label, accessibleName, icon, on, onPress, testID, focusProps }: { label: string; accessibleName?: string; icon: GlassIconName; on?: boolean; onPress: () => void; testID: string; focusProps: FocusProps }) {
  const toggle = on !== undefined;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibleName ?? label} accessibilityState={toggle ? { selected: on } : undefined} onPress={onPress} {...focusProps}
      style={({ pressed }) => [styles.railBtn, pressed && { opacity: 0.75 }]}>
      <View style={[styles.railCircle, on && icon !== "heart" && { backgroundColor: c.text }]}>
        <GlassIcon name={icon} size={24} filled={!!on} color={on ? (icon === "heart" ? c.primary : c.bg) : c.onVideo} />
      </View>
      <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.tag, styles.textCenter, { color: c.onVideo }]}>{label}</Text>
    </Pressable>
  );
});

/** Round icon button (Play/Pause, -10, +10): >= 44 pt, name = the action. */
function RoundButton({ label, icon, big, onPress, testID, focusProps }: { label: string; icon: GlassIconName; big?: boolean; onPress: () => void; testID: string; focusProps: FocusProps }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} {...focusProps}
      style={({ pressed }) => [big ? styles.roundBig : styles.round, pressed && { backgroundColor: c.surface2 }]}>
      <GlassIcon name={icon} size={big ? 32 : 24} color={c.onVideo} />
    </Pressable>
  );
}

function TimeText({ src, duration }: { src: TimeSource; duration: number }) {
  const time = useTime(src);
  return <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessible={false} importantForAccessibility="no" style={[typeScale.text, { color: c.onVideo, marginLeft: "auto" }]}>{formatTime(time)} / {formatTime(duration)}</Text>;
}

/**
 * Seek bar. The bar View is the only touch target (children have pointerEvents none), so locationX is always relative to the bar
 * and grabbing the thumb does not jump the position (NS-1). A tap seeks on release; a drag scrubs live (edge-swipe back blocked meanwhile).
 */
function SeekBar({ src, duration, onSeek, onScrub, showTime }: { src: TimeSource; duration: number; onSeek: (sec: number) => void; onScrub: (on: boolean) => void; showTime: boolean }) {
  const time = useTime(src);
  const w = useRef(1);
  const dur = useRef(duration); dur.current = duration;
  const moved = useRef(false);
  const at = (x: number) => seekFraction(x, 0, w.current) * dur.current;
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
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
      {showTime ? <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.meta, { color: c.onVideo, textAlign: "right" }]} accessible={false} importantForAccessibility="no">{formatTime(time)} / {formatTime(duration)}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.black },
  center: { alignItems: "center", justifyContent: "center", padding: sp[6] },
  textCenter: { textAlign: "center" },
  topBar: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: sp[4], flexDirection: "row", alignItems: "center", gap: sp[2], backgroundColor: c.scrimTop },
  title: { flex: 1, color: c.onVideo },
  iconBtn: { minWidth: hit.min, minHeight: hit.min, alignItems: "center", justifyContent: "center" },
  speedBtn: { minHeight: hit.min, minWidth: 56, paddingHorizontal: sp[3], borderRadius: r.pill, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, alignItems: "center", justifyContent: "center" },
  aiPhone: { position: "absolute", left: sp[4] },
  aiTablet: { position: "absolute", top: sp[3], left: sp[3] },
  centreRow: { flexDirection: "row", alignItems: "center", gap: sp[6] },
  round: { minWidth: 56, minHeight: 56, borderRadius: r.pill, backgroundColor: c.scrimChip, alignItems: "center", justifyContent: "center" },
  roundBig: { minWidth: 72, minHeight: 72, borderRadius: r.pill, backgroundColor: c.scrimChip, alignItems: "center", justifyContent: "center" },
  rail: { position: "absolute", right: sp[3], gap: sp[3], alignItems: "center" },
  railTablet: { gap: sp[3], alignItems: "center", transform: [{ translateY: -180 }] },
  railBtn: { minWidth: 64, minHeight: 60, alignItems: "center", gap: 3 },
  railCircle: { minWidth: 48, minHeight: 48, borderRadius: r.pill, backgroundColor: c.surface, alignItems: "center", justifyContent: "center" },
  dock: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: sp[4], paddingTop: sp[6], gap: sp[2], backgroundColor: c.scrimBottom },
  dockRow: { flexDirection: "row", alignItems: "center", gap: sp[3] },
  seriesLink: { minHeight: hit.min, flexDirection: "row", alignItems: "center", gap: 2, alignSelf: "flex-start" },
  metaRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: sp[2] },
  chip: { color: c.onVideo, paddingHorizontal: 9, paddingVertical: 3, borderRadius: r.pill, borderWidth: 1, borderColor: c.border },
  infoTablet: { position: "absolute", flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: sp[3] },
  seekTablet: { position: "absolute", left: sp[4], right: sp[4], bottom: sp[2] },
  errorBox: { width: "100%", maxWidth: 360, gap: sp[4], padding: sp[6], borderRadius: r.xl, backgroundColor: c.surface },
  pill: { minHeight: hit.btnLg, borderRadius: r.pill, alignItems: "center", justifyContent: "center", paddingHorizontal: sp[4] },
  primary: { backgroundColor: c.primary },
  secondary: { backgroundColor: c.surface2, borderWidth: 1, borderColor: c.border },
  link: { minHeight: hit.min, alignItems: "center", justifyContent: "center" },
  line: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: "rgba(255,255,255,0.25)" },
  staticRing: { width: 40, minHeight: 40, borderRadius: r.pill, borderWidth: 4, borderColor: c.onVideo },
  capWrap: { position: "absolute", left: 72, right: 72, alignItems: "center" }, // 72 pt side margins keep captions clear of the right rail
  cap: { color: c.onVideo, backgroundColor: c.scrimChip, textAlign: "center", maxWidth: "100%", paddingHorizontal: 10, paddingVertical: 4, borderRadius: r.sm, overflow: "hidden" },
  barHit: { height: 48, justifyContent: "center" },
  track: { height: 6, backgroundColor: "rgba(255,255,255,0.45)", borderRadius: 3, overflow: "hidden" },
  fill: { height: 6, backgroundColor: c.progressFill },
  thumb: { position: "absolute", width: 18, height: 18, borderRadius: 9, marginLeft: -9, backgroundColor: c.progressFill, top: 15 },
});
