import React, { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, findNodeHandle, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "../state/AppContext";
import { homeButtonTarget, homeRow, showDemoFooter } from "../core/homeView";
import { formatTime } from "../core/time";
import { t, tm } from "../data/copy";
import { monetizationOf } from "../core/entitlements";
import { posterSource } from "../data/media";
import { LogoLockup } from "../components/brand/Logo";
import { GlassButton, GlassCard, GlassChip, GlassIcon, GlassListRow, GlassSurface, GlassText, MIN_TOUCH, haptic, radius as R, space, useGlassA11y } from "../components/glass";
import { appMaxWidth, c } from "../theme/tokens";
import { continueWatching, formatTimeLeft } from "./tabs/logic";
import { TAB_BAR_CLEARANCE } from "./tabs/Scaffold";
import { SearchBrowse, Shelves } from "./Browse";

const HEADER_H = 56;

export function Home({ restoreN, onOpen, onLegal, onOpenProfile, onOpenSeries }: {
  restoreN: number | null;
  onOpen: (n: number, from: "home") => void;
  onLegal: (n: "terms" | "privacy") => void;
  onOpenProfile?: () => void;
  onOpenSeries?: () => void;
}) {
  const { catalog, state, now, announce } = useApp();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { reduceTransparency, reduceMotion } = useGlassA11y();
  const [scrolled, setScrolled] = useState(false); // header BlurView is mounted only once the hero has scrolled away (blur budget)
  const rows = useRef<Record<number, any>>({});
  const cta = useRef<any>(null);
  const scrollY = useRef(new Animated.Value(0)).current;
  const series = catalog.series;
  const freeLine = tm("home_free_line", monetizationOf(catalog)); // free mode only; base copy is empty
  const tgt = homeButtonTarget(catalog, state, now());
  const cont = continueWatching(catalog, state, now());
  const posterPath = series.poster ?? catalog.episodes.find((e) => e.poster)?.poster;
  const hero = posterSource(posterPath);
  const heroH = Math.min(Math.round(Math.min(width, appMaxWidth) * 1.3), 560);

  // AC-13/42: after returning, move screen-reader focus to the episode row (or the primary button).
  useEffect(() => {
    const id = setTimeout(() => {
      const node = (restoreN !== null ? rows.current[restoreN] : null) ?? cta.current;
      const h = node ? findNodeHandle(node) : null;
      if (h) AccessibilityInfo.setAccessibilityFocus(h);
    }, 400);
    return () => clearTimeout(id);
  }, [restoreN]);

  const ctaLabel = !tgt ? "" : tgt.kind === "continue" ? t("home_cta_continue", { n: tgt.n }) : tgt.kind === "again" ? t("home_cta_again_n", { n: tgt.n }) : t("home_cta_watch_n", { n: tgt.n });
  const headerBg = useMemo(() => scrollY.interpolate({ inputRange: [24, 96], outputRange: [0, 1], extrapolate: "clamp" }), [scrollY]);
  const heroShift = useMemo(() => scrollY.interpolate({ inputRange: [-200, 0, heroH], outputRange: [-100, 0, heroH * 0.25], extrapolate: "clamp" }), [scrollY, heroH]);

  return (
    <View style={styles.root}>
      <Animated.ScrollView
        testID="home-scroll"
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true, listener: (e: any) => setScrolled(e.nativeEvent.contentOffset.y > 24) })}
        contentContainerStyle={{ alignItems: "center", paddingBottom: TAB_BAR_CLEARANCE + insets.bottom }}
      >
        <View style={styles.col}>
          <View style={[styles.hero, { minHeight: heroH }]}>
            {hero ? (
              <Animated.Image source={hero} style={[styles.heroImg, reduceMotion ? null : { transform: [{ translateY: heroShift }] }]} resizeMode="cover" accessible={false} importantForAccessibility="no" />
            ) : null}
            <LinearGradient pointerEvents="none" colors={["rgba(13,11,18,0.55)", "rgba(13,11,18,0)", "rgba(13,11,18,0.35)", c.bg]} locations={[0, 0.3, 0.7, 1]} style={StyleSheet.absoluteFill} />
            <View style={[styles.heroBottom, { paddingTop: insets.top + HEADER_H }]}>
              <GlassChip label={series.aiLabel ?? t("ai_badge_series")} icon="info" />
              <GlassCard tint="dark" elevation={2} radius={R.xl} padding={space[5]} outerStyle={undefined} contentStyle={{ gap: space[3] }}>
                <GlassText variant="largeTitle" accessibilityRole="header" style={{ fontWeight: "800" }}>{series.title}</GlassText>
                {series.tagline ? <GlassText variant="body" muted>{series.tagline}</GlassText> : null}
                {freeLine ? <GlassText variant="subhead" testID="free-line">{freeLine}</GlassText> : null}
                {tgt ? (
                  <View ref={cta} collapsable={false}>
                    <GlassButton testID="cta" label={ctaLabel} icon="play" onPress={() => onOpen(tgt.n, "home")} />
                  </View>
                ) : null}
                {onOpenSeries ? <GlassButton testID="series-link" variant="secondary" label={t("series_details_button")} accessibilityHint={t("series_details_aria")} onPress={onOpenSeries} /> : null}
              </GlassCard>
            </View>
          </View>

          <View style={styles.pad}>
            {onOpenSeries ? <SearchBrowse onOpenSeries={onOpenSeries} /> : null}
            {onOpenSeries ? <Shelves onOpenSeries={onOpenSeries} /> : null}
            {cont ? (
              <View style={{ gap: space[2] }}>
                <GlassText variant="title3" accessibilityRole="header" style={{ fontWeight: "700" }}>{t("home_continue_heading")}</GlassText>
                <GlassCard
                  tint="dark"
                  blur={false}
                  accessibilityLabel={[t("ep_label_title", { n: cont.episode.n, title: cont.episode.title ?? "" }), formatTimeLeft(cont.leftSec)].filter(Boolean).join(", ")}
                  onPress={() => onOpen(cont.episode.n, "home")}
                  contentStyle={{ gap: space[3] }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: space[3] }}>
                    <GlassIcon name="play" size={24} color="#ffffff" />
                    <View style={{ flex: 1 }}>
                      <GlassText variant="headline">{t("ep_label_title", { n: cont.episode.n, title: cont.episode.title ?? "" })}</GlassText>
                      {cont.leftSec !== null ? <GlassText variant="footnote" muted>{formatTimeLeft(cont.leftSec)}</GlassText> : <GlassText variant="footnote" muted>{formatTime(cont.positionSec)}</GlassText>}
                    </View>
                  </View>
                  <View style={styles.track} accessible={false} importantForAccessibility="no-hide-descendants">
                    <View style={[styles.fill, { width: `${Math.round(cont.fraction * 100)}%` }]} />
                  </View>
                </GlassCard>
              </View>
            ) : null}

            <GlassText variant="title2" accessibilityRole="header" style={{ fontWeight: "700", marginTop: space[3] }}>{t("home_episodes_heading")}</GlassText>
            {catalog.episodes.length === 0 ? <GlassText variant="body" muted>{t("home_empty")}</GlassText> : (
              <GlassCard tint="dark" blur={false} padding={space[1]}>
                {catalog.episodes.map((e) => {
                  const row = homeRow(catalog, e, state, now());
                  const label = t("ep_label", { n: e.n });
                  const title = row.soon ? `${label} · ${t("ep_title_soon")}` : t("ep_label_title", { n: e.n, title: `${e.title ?? ""}${e.placeholder ? " " + t("ep_sample_video") : ""}` });
                  return (
                    <View key={e.n} testID={`ep-${e.n}`} ref={(el) => { rows.current[e.n] = el as unknown as View | null; }} collapsable={false}>
                      <GlassListRow
                        icon={row.icon}
                        title={title}
                        subtitle={e.durationSec ? formatTime(e.durationSec) : undefined}
                        tag={row.tag}
                        onPress={() => (row.soon ? announce(t("toast_soon")) : onOpen(e.n, "home"))}
                      />
                    </View>
                  );
                })}
              </GlassCard>
            )}

            <View style={styles.footer}>
              <GlassText variant="caption" muted>{t("ai_footer")}</GlassText>
              <GlassText variant="caption" muted>{t("age_note")}</GlassText>
              {showDemoFooter(catalog) ? <GlassText variant="caption" muted>{t("demo_notice_footer")}</GlassText> : null}
              <View style={styles.links} accessibilityLabel={t("footer_links_aria")}>
                <FooterLink label={t("home_footer_terms")} onPress={() => onLegal("terms")} />
                <FooterLink label={t("home_footer_privacy")} onPress={() => onLegal("privacy")} />
              </View>
            </View>
          </View>
        </View>
      </Animated.ScrollView>

      {/* Header: logo + profile. Blur fades in once the hero scrolls away. */}
      <View pointerEvents="box-none" style={[styles.header, { paddingTop: insets.top, height: insets.top + HEADER_H }]}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: headerBg }]}>
          {reduceTransparency ? <View style={[StyleSheet.absoluteFill, { backgroundColor: "#221e2b" }]} /> : !scrolled ? null : (
            <>
              <BlurView intensity={75} tint="dark" style={StyleSheet.absoluteFill} />
              <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.62)" }]} />
            </>
          )}
          <View style={styles.headerRule} />
        </Animated.View>
        <View style={styles.headerRow}>
          <LogoLockup size={32} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("home_profile_aria")}
            onPress={() => { haptic("selection"); onOpenProfile?.(); }}
            style={styles.avatarHit}
          >
            <GlassSurface tint="dark" radius={R.pill} elevation={1} blur={false} contentStyle={styles.avatar}>
              <GlassIcon name="profile" size={22} color="#ffffff" />
            </GlassSurface>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function FooterLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress} style={{ minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, justifyContent: "center", paddingRight: space[5] }}>
      <GlassText variant="subhead" style={{ textDecorationLine: "underline", fontWeight: "600" }}>{label}</GlassText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.bg },
  col: { width: "100%", maxWidth: appMaxWidth },
  hero: { backgroundColor: c.surface, justifyContent: "flex-end", overflow: "hidden" },
  heroImg: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
  heroBottom: { flex: 1, justifyContent: "flex-end", padding: space[4], gap: space[3] },
  pad: { padding: space[4], gap: space[3] },
  track: { height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.25)", overflow: "hidden" },
  fill: { height: 6, borderRadius: 3, backgroundColor: "#ffffff" },
  footer: { marginTop: space[6], gap: space[2] },
  links: { flexDirection: "row", flexWrap: "wrap", marginTop: space[1] },
  header: { position: "absolute", top: 0, left: 0, right: 0 },
  headerRule: { position: "absolute", left: 0, right: 0, bottom: 0, height: StyleSheet.hairlineWidth, backgroundColor: "rgba(255,255,255,0.28)" },
  headerRow: { height: HEADER_H, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space[4] },
  avatarHit: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: "center", justifyContent: "center" },
  avatar: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: "center", justifyContent: "center" },
});
