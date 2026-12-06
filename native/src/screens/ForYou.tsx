import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, AppState as RNAppState, Image, PanResponder, Pressable, StyleSheet, Text, View, type AccessibilityActionEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useEvent, useEventListener } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import type { ScreenProps } from "./Root";
import { useApp } from "../state/AppContext";
import { markEnded, recordPlayed, toggleLike, toggleMyList } from "../core/deviceActions";
import { t } from "../data/copy";
import { mediaModule, posterSource } from "../data/media";
import { AiChip } from "../components/dc";
import { GlassIcon } from "../components/glass/GlassIcon";
import { MAX_FONT_MULTIPLIER, type as typeScale, type GlassIconName } from "../theme/glass";
import { c, r, sp } from "../theme/tokens";
import {
  APP_URL, a11yActions, actionDirection, claimsVerticalPan, clampIndex, forYouItems, itemView, likeAnnouncement, listAnnouncement,
  muteLabel, saveDue, shouldPlay, showShare, stepIndex, swipeDirection, type EpisodeItemView,
} from "./forYouLogic";

const TAB_BAR = 49;

/**
 * For You tab root (spec 2.10, W2-34). Full-screen vertical feed, ONE expo-video player for the whole screen: moving to
 * another item swaps its source (useVideoPlayer -> replaceAsync on the same instance). Leaving the tab unmounts this
 * screen, which pauses and releases the player. Swipe = instant cut (also the Reduce Motion rule).
 */
export function ForYou({ nav, dispatch, scrollTop }: ScreenProps<"root">): React.ReactElement | null {
  const { fullCatalog, state, store, now } = useApp();
  const insets = useSafeAreaInsets();
  // Frozen per mount / catalog: a progress save must not swap the item being watched.
  const items = useMemo(() => forYouItems(fullCatalog, store.get(), now()), [fullCatalog, store, now]);
  const [index, setIndex] = useState(0);
  const i = clampIndex(index, items.length);
  const item = items[i] ?? null;
  const view = itemView(fullCatalog, state, now(), item);
  const ep = view && view.kind === "episode" ? view : null;

  const [muted, setMuted] = useState(true); // muted autoplay (Q7), the viewer taps to unmute
  const [appActive, setAppActive] = useState(RNAppState.currentState === "active");
  const src = ep ? mediaModule(ep.video ?? undefined) : null;
  const player = useVideoPlayer(src, (p) => { p.timeUpdateEventInterval = 0.25; p.loop = false; p.muted = true; });
  const { status } = useEvent(player, "statusChange", { status: player.status });

  // Progress: same rule as screens/Player.tsx (recordPlayed every 5 s, forced on pause / leave, markEnded at the end).
  const cur = useRef<{ seriesId: string; n: number } | null>(null);
  cur.current = ep ? { seriesId: ep.seriesId, n: ep.n } : null;
  const timeRef = useRef(0);
  const durRef = useRef(0);
  const lastSaved = useRef(0);
  const save = useCallback((force: boolean, target?: { seriesId: string; n: number } | null) => {
    const at = target === undefined ? cur.current : target;
    if (!at || !(timeRef.current > 0)) return;
    const ts = now();
    if (!saveDue(lastSaved.current, ts, force)) return;
    lastSaved.current = ts;
    const tt = timeRef.current, d = durRef.current;
    store.update((s) => recordPlayed(s, at.seriesId, at.n, tt, d, ts));
  }, [now, store]);
  useEventListener(player, "timeUpdate", ({ currentTime }) => {
    timeRef.current = currentTime;
    try { if (player.duration > 0) durRef.current = player.duration; } catch { /* released */ }
    save(false);
  });
  useEventListener(player, "playToEnd", () => {
    const at = cur.current;
    if (!at) return;
    store.update((s) => markEnded(s, at.seriesId, at.n, durRef.current || null, now()));
    timeRef.current = 0;
  });

  // Item change or leaving the tab: force-save the item that was showing (captured here), then reset per-item counters.
  const key = item ? `${item.kind}:${item.seriesId}:${item.n}` : "";
  useEffect(() => {
    const at = cur.current;
    return () => { save(true, at); timeRef.current = 0; durRef.current = 0; lastSaved.current = 0; };
  }, [key, save]);

  const playing = shouldPlay({ sheetOpen: nav.sheet !== null, appActive, isEnd: !ep });
  useEffect(() => {
    try {
      if (playing && status === "readyToPlay") player.play();
      else if (!playing) { player.pause(); }
    } catch { /* released */ }
  }, [playing, status, player, key]);
  useEffect(() => { try { player.muted = muted; } catch { /* released */ } }, [muted, player]);
  useEffect(() => {
    const sub = RNAppState.addEventListener("change", (st) => { setAppActive(st === "active"); if (st !== "active") save(true); });
    return () => sub.remove();
  }, [save]);
  // Re-tapping the For You tab goes back to the first item (spec 1.1 scroll to top).
  const firstScroll = useRef(scrollTop);
  useEffect(() => { if (scrollTop !== firstScroll.current) setIndex(0); }, [scrollTop]);

  const move = useCallback((dir: "next" | "prev") => {
    setIndex((x) => stepIndex(x, dir, items.length));
  }, [items.length]);
  const moveRef = useRef(move); moveRef.current = move;
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => claimsVerticalPan(g),
    onPanResponderTerminationRequest: () => false, // once vertical, an edge-swipe zone must not take it over
    onPanResponderRelease: (_, g) => { const d = swipeDirection(g); if (d) moveRef.current(d); },
  }), []);
  const onA11yAction = (e: AccessibilityActionEvent) => { const d = actionDirection(e.nativeEvent.actionName); if (d) move(d); };

  if (!item || !view) return <View style={styles.root} testID="foryou-empty" />;

  const onLike = () => {
    if (!ep) return;
    store.update((s) => toggleLike(s, ep.seriesId, ep.n, now()));
    AccessibilityInfo.announceForAccessibility(likeAnnouncement(!ep.liked, ep.n));
  };
  const onList = () => {
    if (!ep) return;
    store.update((s) => toggleMyList(s, ep.seriesId));
    AccessibilityInfo.announceForAccessibility(listAnnouncement(!ep.onList));
  };
  const open = (n: number) => { save(true); dispatch({ type: "open", seriesId: item.seriesId, n }); };
  const bottom = insets.bottom + TAB_BAR + sp[4];

  return (
    <View style={styles.root} testID="foryou-root" {...pan.panHandlers}>
      {ep ? <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} accessible={false} importantForAccessibility="no" /> : null}
      {ep && status !== "readyToPlay" && posterSource(ep.poster ?? undefined) ? (
        <Image source={posterSource(ep.poster ?? undefined)!} resizeMode="cover" style={StyleSheet.absoluteFill} accessible={false} />
      ) : null}
      {/* Gesture + screen-reader area: swipe up/down, or the "Next video" / "Previous video" custom actions. */}
      <View
        style={StyleSheet.absoluteFill}
        accessible
        accessibilityLabel={ep ? ep.label : view.title}
        accessibilityActions={a11yActions()}
        onAccessibilityAction={onA11yAction}
        testID="foryou-feed"
      />

      <View pointerEvents="box-none" style={[styles.top, { paddingTop: insets.top + sp[2] }]}>
        <AiChip size="lg" />
        <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.section, styles.onVideo]}>{t("foryou_title")}</Text>
        {ep ? (
          <Pressable accessibilityRole="button" accessibilityLabel={muteLabel(muted)} onPress={() => setMuted((m) => !m)} style={styles.chipBtn} testID="foryou-mute">
            <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.tag, styles.onVideo]}>{muteLabel(muted)}</Text>
          </Pressable>
        ) : <View style={{ minWidth: 44 }} />}
      </View>

      {ep ? (
        <EpisodeChrome ep={ep} bottom={bottom} onLike={onLike} onList={onList}
          onEpisodes={() => { save(true); dispatch({ type: "sheet", sheet: { kind: "episodes", seriesId: ep.seriesId, currentN: ep.n } }); }}
          onSeries={() => { save(true); dispatch({ type: "push", screen: { name: "series", seriesId: ep.seriesId } }); }}
          onPill={() => open(ep.pill.n)} />
      ) : view.kind === "end" ? (
        <View pointerEvents="box-none" style={[styles.end, { paddingBottom: bottom }]}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.title, styles.onVideo]}>{view.heading}</Text>
          <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.textLg, styles.onVideo]}>{view.body}</Text>
          <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.meta, { color: c.textMuted }]}>{view.ai}</Text>
          {view.again ? <Pill label={view.again.label} onPress={() => open(view.again!.n)} /> : null}
        </View>
      ) : null}
    </View>
  );
}

function EpisodeChrome({ ep, bottom, onLike, onList, onEpisodes, onSeries, onPill }: {
  ep: EpisodeItemView; bottom: number; onLike: () => void; onList: () => void; onEpisodes: () => void; onSeries: () => void; onPill: () => void;
}) {
  const poster = posterSource(ep.seriesPoster ?? undefined);
  return (
    <>
      <View pointerEvents="none" style={styles.scrimBottom} />
      <View pointerEvents="box-none" style={[styles.rail, { bottom: bottom + 200 }]} accessibilityRole="toolbar" accessibilityLabel={t("rail_actions_aria")}>
        <RailButton icon="heart" label={t("rail_like")} on={ep.liked} onPress={onLike} toggle />
        <RailButton icon="bookmark" label={t("rail_mylist")} on={ep.onList} onPress={onList} toggle />
        <RailButton icon="list" label={t("rail_episodes")} onPress={onEpisodes} />
        {showShare(APP_URL) ? <RailButton icon="share" label={t("rail_share")} onPress={() => {}} /> : null}
      </View>
      <View pointerEvents="box-none" style={[styles.info, { bottom }]}>
        <Pressable accessibilityRole="link" accessibilityLabel={[ep.title, ...ep.meta].join(", ")} onPress={onSeries} style={styles.card} testID="foryou-series">
          {poster ? <Image source={poster} resizeMode="cover" style={styles.thumb} accessible={false} /> : null}
          <View style={{ flexShrink: 1, gap: 2 }}>
            <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} numberOfLines={2} style={[typeScale.headline, styles.onVideo]}>{ep.title}</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
              {ep.meta.map((m, k) => (
                <React.Fragment key={`${m}:${k}`}>
                  {k > 0 ? <View style={{ width: 3, minHeight: 3, borderRadius: 2, backgroundColor: c.onVideo }} /> : null}
                  <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.meta, styles.onVideo]}>{m}</Text>
                </React.Fragment>
              ))}
            </View>
          </View>
        </Pressable>
        {ep.tagline ? <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} numberOfLines={3} style={[typeScale.footnote, styles.onVideo]}>{ep.tagline}</Text> : null}
        <Pill label={ep.pill.label} onPress={onPill} />
      </View>
    </>
  );
}

function RailButton({ icon, label, on, onPress, toggle }: { icon: GlassIconName; label: string; on?: boolean; onPress: () => void; toggle?: boolean }) {
  return (
    <Pressable
      accessibilityRole={toggle ? "togglebutton" : "button"}
      accessibilityLabel={label}
      accessibilityState={toggle ? { checked: !!on } : undefined}
      onPress={onPress}
      style={styles.railBtn}
    >
      {({ pressed }) => (
        <>
          <View style={[styles.railIcon, pressed ? { backgroundColor: "rgba(0,0,0,0.85)" } : null]}>
            <GlassIcon name={icon} size={22} color={on ? c.primary : c.onVideo} filled={!!on} />
          </View>
          <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.tag, styles.onVideo, { textAlign: "center" }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

function Pill({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} testID="foryou-pill">
      {({ pressed }) => (
        <View style={[styles.pill, { backgroundColor: pressed ? c.primaryPressed : c.primary }]}>
          <GlassIcon name="play" size={18} color={c.onPrimary} filled />
          <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.textLg, { color: c.onPrimary }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.black },
  onVideo: { color: c.onVideo },
  top: { position: "absolute", left: 0, right: 0, top: 0, paddingHorizontal: sp[4], paddingBottom: sp[3], flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: sp[2], backgroundColor: c.scrimTop },
  chipBtn: { minHeight: 44, minWidth: 44, paddingHorizontal: sp[3], borderRadius: r.pill, backgroundColor: c.scrimChip, alignItems: "center", justifyContent: "center" },
  scrimBottom: { position: "absolute", left: 0, right: 0, bottom: 0, minHeight: 320, backgroundColor: c.scrimBottom },
  rail: { position: "absolute", right: sp[2], alignItems: "center", gap: 14 },
  railBtn: { minWidth: 56, minHeight: 56, alignItems: "center", gap: 3 },
  railIcon: { width: 44, minHeight: 44, borderRadius: r.pill, backgroundColor: c.scrimChip, alignItems: "center", justifyContent: "center" },
  info: { position: "absolute", left: sp[4], right: sp[4], gap: 10 },
  card: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44, marginRight: 64 },
  thumb: { width: 36, aspectRatio: 2 / 3, borderRadius: r.sm, borderWidth: 1, borderColor: c.onVideoRing },
  pill: { minHeight: 48, borderRadius: r.lg, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: sp[2], paddingHorizontal: sp[4], flexWrap: "wrap" },
  end: { position: "absolute", left: sp[4], right: sp[4], bottom: 0, top: 0, justifyContent: "center", gap: sp[3] },
});
