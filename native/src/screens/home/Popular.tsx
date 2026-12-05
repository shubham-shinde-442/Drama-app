import React, { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ImageSourcePropType } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useApp } from "../../state/AppContext";
import { dismissTip, toggleMyList } from "../../core/deviceActions";
import { t } from "../../data/copy";
import { posterSource } from "../../data/media";
import { AiChip, Shelf, Skeleton, ToggleButton, PAGE_GUTTER, focusRingOverlay, pressScale, shelfColumns, type ShelfCard } from "../../components/dc";
import { GlassIcon } from "../../components/glass/GlassIcon";
import { useGlassA11y } from "../../components/glass/a11y";
import { MAX_FONT_MULTIPLIER, MIN_TOUCH, type as typeScale } from "../../theme/glass";
import { appMaxWidth, c, r, sp } from "../../theme/tokens";
import type { HomeSubProps } from "./HomeTab";
import { HERO_INTERVAL_MS, HERO_RESUME_MS, TIP_SWIPE, clampSlide, heroAutoAdvance, heroDotLabel, heroRegionLabel, nextSlide, popularView, slideAt, type CardTarget, type HeroView, type PopularCard } from "./popularLogic";

/** Catalog art path -> image source: bundled media first, else a remote http(s) URL, else none. */
const artSource = (p: string | null): ImageSourcePropType | null =>
  posterSource(p ?? undefined) ?? (typeof p === "string" && /^https?:\/\//.test(p) ? { uri: p } : null);

/** Screen reader on/off (hero auto-advance stops while it is on, spec 2.4). */
function useScreenReader(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    try { AccessibilityInfo.isScreenReaderEnabled?.().then((v) => { if (live) setOn(v); }).catch(() => {}); } catch { /* not available */ }
    const sub = AccessibilityInfo.addEventListener?.("screenReaderChanged", (v: boolean) => setOn(v));
    return () => { live = false; sub?.remove?.(); };
  }, []);
  return on;
}

/** Home > Popular (Main / B-homefirst / A-skeleton / Home-many): tip, hero carousel, Continue watching, owner shelves, New releases. */
export function Popular({ dispatch, nav, scrollTop }: HomeSubProps): React.ReactElement | null {
  const { fullCatalog, state, store, now, layout } = useApp();
  const { width, fontScale } = useWindowDimensions();
  const pageW = Math.min(width, layout === "phone" ? appMaxWidth : width);
  const cols = shelfColumns(pageW, fontScale);
  const firstRunOpen = nav.sheet?.kind === "firstrun";
  const view = useMemo(() => popularView(fullCatalog, state, now(), { firstRunSheetOpen: firstRunOpen, columns: cols }), [fullCatalog, state, now, firstRunOpen, cols]);
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => { if (scrollTop) scroller.current?.scrollTo({ y: 0, animated: false }); }, [scrollTop]);

  const go = (to: CardTarget) => {
    if (to.kind === "player") dispatch({ type: "open", seriesId: to.seriesId, n: to.n });
    else dispatch({ type: "push", screen: { name: "series", seriesId: to.seriesId } });
  };
  const cardsById = (cards: readonly PopularCard[]) => new Map(cards.map((x) => [x.id, x]));

  if (view.mode === "loading") {
    return (
      <View style={{ flex: 1, gap: sp[4], paddingTop: sp[3] }}>
        <View style={{ paddingHorizontal: PAGE_GUTTER }}><Skeleton kind="hero" announce /></View>
        <Skeleton kind="text" />
        <Skeleton kind="shelf" />
      </View>
    );
  }
  if (view.mode === "empty") {
    return (
      <View style={{ flex: 1, padding: PAGE_GUTTER, alignItems: "center", justifyContent: "center" }}>
        <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityLiveRegion="polite" style={[typeScale.textLg, { color: c.textMuted, textAlign: "center" }]}>{t("home_empty_series")}</Text>
      </View>
    );
  }

  return (
    <ScrollView ref={scroller} style={{ flex: 1 }} contentContainerStyle={{ paddingTop: sp[3], paddingBottom: sp[6], gap: sp[4], width: "100%", maxWidth: layout === "phone" ? appMaxWidth : undefined, alignSelf: "center" }}>
      {view.showTip ? <Tip onDismiss={() => store.update((s) => dismissTip(s, TIP_SWIPE))} /> : null}
      {view.hero.length ? (
        <Hero slides={view.hero} pageW={pageW - 2 * PAGE_GUTTER} myList={state.myList} onPlay={(s) => s.ctaN !== null && dispatch({ type: "open", seriesId: s.seriesId, n: s.ctaN })}
          onMyList={(id) => store.update((s) => toggleMyList(s, id))} />
      ) : null}
      {view.shelves.map((sh) => {
        const byId = cardsById(sh.cards);
        const see = sh.seeAll;
        return (
          <Shelf key={sh.id} title={sh.title} width={pageW}
            cards={sh.cards.map((x): ShelfCard => ({ id: x.id, title: x.title, poster: artSource(x.poster), tag: x.tag }))}
            onOpen={(card) => { const x = byId.get(card.id); if (x) go(x.target); }}
            seeAll={see ? { label: t("shelf_see_all"), onPress: () => (see.kind === "shelf" ? dispatch({ type: "push", screen: { name: "shelf", id: see.id } }) : dispatch({ type: "homeSub", sub: see.sub })) } : null} />
        );
      })}
    </ScrollView>
  );
}

/** B-homefirst tip: one note with an icon-only Dismiss (44 pt). */
function Tip({ onDismiss }: { onDismiss: () => void }) {
  return (
    <View style={{ marginHorizontal: PAGE_GUTTER, paddingVertical: sp[3], paddingLeft: 14, paddingRight: sp[2], backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: r.md, flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.footnote, { color: c.textMuted, flex: 1 }]}>{t("home_tip_swipe")}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={t("home_tip_dismiss_aria")} onPress={onDismiss} hitSlop={4}
        style={({ pressed }) => ({ minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, alignItems: "center", justifyContent: "center", borderRadius: r.pill, backgroundColor: pressed ? c.surface2 : "transparent" })}>
        <GlassIcon name="close" size={18} color={c.text} />
      </Pressable>
    </View>
  );
}

/** Hero carousel: paged slides, dots, auto-advance every 6 s (never with Reduce Motion or a screen reader; pauses on touch/focus). */
function Hero({ slides, pageW, myList, onPlay, onMyList }: { slides: HeroView[]; pageW: number; myList: readonly string[]; onPlay: (s: HeroView) => void; onMyList: (seriesId: string) => void }) {
  const { reduceMotion, motionKnown } = useGlassA11y();
  const screenReader = useScreenReader();
  const total = slides.length;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const pager = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const resume = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cur = clampSlide(index, total);
  const auto = heroAutoAdvance({ total, reduceMotion, screenReader, paused, motionKnown });

  const show = (i: number, animated: boolean) => { setIndex(i); pager.current?.scrollTo({ x: i * pageW, animated: animated && !reduceMotion }); };
  const pause = () => { if (resume.current) clearTimeout(resume.current); resume.current = null; setPaused(true); };
  const resumeLater = () => { if (resume.current) clearTimeout(resume.current); resume.current = setTimeout(() => setPaused(false), HERO_RESUME_MS); };
  useEffect(() => () => { if (resume.current) clearTimeout(resume.current); }, []);
  useEffect(() => {
    if (!auto) return;
    const id = setTimeout(() => show(nextSlide(cur, total), true), HERO_INTERVAL_MS);
    return () => clearTimeout(id);
  }, [auto, cur, total, pageW]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={{ gap: 0 }}>
      <View style={{ marginHorizontal: PAGE_GUTTER, borderRadius: r.lg, overflow: "hidden", backgroundColor: c.surface }}>
        <ScrollView ref={pager} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEnabled={total > 1}
          onTouchStart={pause} onTouchEnd={resumeLater} onScrollBeginDrag={pause}
          onMomentumScrollEnd={(e) => { setIndex(slideAt(e.nativeEvent.contentOffset.x, pageW, total)); resumeLater(); }}>
          {slides.map((s, i) => (
            <Slide key={`${s.seriesId}:${s.n ?? i}`} slide={s} width={pageW} label={heroRegionLabel(i, total)} hidden={i !== cur}
              onList={myList.includes(s.seriesId)} onPlay={() => onPlay(s)} onMyList={() => onMyList(s.seriesId)} onFocusIn={pause} onFocusOut={resumeLater} />
          ))}
        </ScrollView>
      </View>
      {total > 1 ? (
        <View accessibilityLabel={t("hero_dots_aria")} style={{ flexDirection: "row", justifyContent: "center" }}>
          {slides.map((s, i) => (
            <Pressable key={`dot:${i}`} accessibilityRole="button" accessibilityLabel={heroDotLabel(i, s.n, i === cur, total)} accessibilityState={{ selected: i === cur }}
              onPress={() => { pause(); show(i, true); resumeLater(); }} onFocus={pause} onBlur={resumeLater}
              style={{ width: MIN_TOUCH, minHeight: 28, alignItems: "center", justifyContent: "center" }}>
              <View style={{ width: i === cur ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: i === cur ? c.text : c.border }} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Slide({ slide, width, label, hidden, onList, onPlay, onMyList, onFocusIn, onFocusOut }: {
  slide: HeroView; width: number; label: string; hidden: boolean; onList: boolean; onPlay: () => void; onMyList: () => void; onFocusIn: () => void; onFocusOut: () => void;
}) {
  const art = artSource(slide.art);
  const hide = hidden ? { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" as const } : {};
  return (
    <View {...hide} style={{ width, minHeight: Math.round((width * 300) / 361), justifyContent: "flex-end" }}>
      {art ? <Image source={art} accessible accessibilityRole="image" accessibilityLabel={label} resizeMode="cover" style={StyleSheet.absoluteFill} /> : null}
      <LinearGradient pointerEvents="none" colors={["rgba(0,0,0,0)", "rgba(0,0,0,0.85)"]} locations={[0.3, 0.78]} style={StyleSheet.absoluteFill} />
      <View style={{ position: "absolute", top: 10, left: 10 }}><AiChip size="lg" /></View>
      <View style={{ padding: 14, paddingTop: 48, gap: 6 }}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} numberOfLines={2} style={[typeScale.title, { color: c.onVideo }]}>{slide.title}</Text>
        {slide.tagline ? <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} numberOfLines={2} style={[typeScale.footnote, { color: c.onVideo }]}>{slide.tagline}</Text> : null}
        {slide.meta.length ? (
          <View accessible accessibilityLabel={slide.meta.join(", ")} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
            {slide.meta.map((m, i) => (
              <React.Fragment key={`${m}:${i}`}>
                {i > 0 ? <View style={{ width: 3, minHeight: 3, borderRadius: 2, backgroundColor: c.onVideo }} /> : null}
                <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.meta, { color: c.onVideo }]}>{m}</Text>
              </React.Fragment>
            ))}
          </View>
        ) : null}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: sp[2], marginTop: 4, alignItems: "center" }}>
          {slide.ctaLabel ? <PlayButton label={slide.ctaLabel} onPress={onPlay} onFocusIn={onFocusIn} onFocusOut={onFocusOut} /> : null}
          <ToggleButton label={t("mylist_toggle")} icon="bookmark" pressed={onList} onToggle={onMyList} />
        </View>
      </View>
    </View>
  );
}

function PlayButton({ label, onPress, onFocusIn, onFocusOut }: { label: string; onPress: () => void; onFocusIn: () => void; onFocusOut: () => void }) {
  const { reduceMotion } = useGlassA11y();
  const [focused, setFocused] = useState(false);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      onFocus={() => { setFocused(true); onFocusIn(); }} onBlur={() => { setFocused(false); onFocusOut(); }} style={{ flexGrow: 1, flexBasis: 160 }}>
      {({ pressed }) => (
        <View style={{ transform: [{ scale: pressScale(pressed, reduceMotion) }] }}>
          <View style={{ minHeight: MIN_TOUCH, borderRadius: r.pill, paddingHorizontal: sp[4], flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: pressed ? c.primaryPressed : c.primary }}>
            <GlassIcon name="play" size={18} color={c.onPrimary} />
            <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.textLg, { color: c.onPrimary }]}>{label}</Text>
          </View>
          {focused ? <View pointerEvents="none" style={focusRingOverlay(r.pill)} /> : null}
        </View>
      )}
    </Pressable>
  );
}
