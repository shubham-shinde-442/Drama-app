import React from "react";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "../state/AppContext";
import { seriesDetailView } from "../core/seriesDetail";
import { formatTime } from "../core/time";
import { t } from "../data/copy";
import { posterSource } from "../data/media";
import { GlassButton, GlassCard, GlassChip, GlassIcon, GlassListRow, GlassText, MIN_TOUCH, space } from "../components/glass";
import { appMaxWidth, c } from "../theme/tokens";

/** Series page: poster, title, tagline, genre, AI label, episode list, one primary button. All decisions come from core/seriesDetail.ts. */
export function SeriesDetail({ onBack, onOpen }: { onBack: () => void; onOpen: (n: number) => void }) {
  const { catalog, state, now } = useApp();
  const insets = useSafeAreaInsets();
  const v = seriesDetailView(catalog, state, now());
  const poster = posterSource(v.poster);
  const ctaLabel = !v.cta ? "" : v.cta.kind === "continue" ? t("home_cta_continue", { n: v.cta.n }) : v.cta.kind === "again" ? t("home_cta_again_n", { n: v.cta.n }) : t("home_cta_watch_n", { n: v.cta.n });
  return (
    <View testID="series-detail" style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ alignItems: "center", paddingTop: insets.top + space[2], paddingBottom: insets.bottom + space[6] }}>
        <View style={styles.col}>
          <Pressable accessibilityRole="button" accessibilityLabel={t("series_back_aria")} onPress={onBack} style={styles.back}>
            <GlassIcon name="chevronLeft" size={24} color="#ffffff" />
            <GlassText variant="headline">{t("player_back")}</GlassText>
          </Pressable>
          {poster ? <Image source={poster} style={styles.poster} resizeMode="cover" accessible={false} importantForAccessibility="no" /> : null}
          <View style={{ gap: space[3] }}>
            <GlassChip label={v.aiLabel ?? t("ai_badge_series")} icon="info" />
            <GlassText variant="largeTitle" accessibilityRole="header" style={{ fontWeight: "800" }}>{v.title}</GlassText>
            {v.genres.length ? <GlassText variant="subhead" muted>{v.genres.join(" · ")}</GlassText> : null}
            {v.tagline ? <GlassText variant="body" muted>{v.tagline}</GlassText> : null}
            {v.cta ? <GlassButton testID="series-cta" label={ctaLabel} icon="play" onPress={() => onOpen(v.cta!.n)} /> : null}
          </View>
          <GlassText variant="title2" accessibilityRole="header" style={{ fontWeight: "700" }}>{t("series_episodes_heading")}</GlassText>
          {v.rows.length === 0 ? <GlassText variant="body" muted>{t("home_empty")}</GlassText> : (
            <GlassCard tint="dark" blur={false} padding={space[1]}>
              {v.rows.map((r) => (
                <View key={r.n} testID={`series-ep-${r.n}`}>
                  <GlassListRow
                    icon={r.icon}
                    title={r.tag === "soon" ? `${t("ep_label", { n: r.n })} · ${t("ep_title_soon")}` : t("ep_label_title", { n: r.n, title: r.title })}
                    subtitle={r.durationSec ? formatTime(r.durationSec) : undefined}
                    tag={r.tagKind}
                    onPress={() => onOpen(r.n)}
                  />
                </View>
              ))}
            </GlassCard>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  col: { width: "100%", maxWidth: appMaxWidth, paddingHorizontal: space[4], gap: space[4] },
  back: { flexDirection: "row", alignItems: "center", gap: space[1], minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, alignSelf: "flex-start" },
  poster: { width: "100%", aspectRatio: 9 / 12, borderRadius: 20, backgroundColor: c.surface },
});
