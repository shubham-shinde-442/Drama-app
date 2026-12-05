import React, { useMemo } from "react";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "../../state/AppContext";
import { rankingRows, type RankRow } from "../../core/home";
import { allSeries } from "../../core/catalog";
import { isPlayable } from "../../core/entitlements";
import type { CatalogV3 } from "../../core/types";
import { t } from "../../data/copy";
import { AiChip } from "../../components/dc";
import { PAGE_GUTTER } from "../../components/dc/logic";
import { GlassIcon } from "../../components/glass/GlassIcon";
import { MAX_FONT_MULTIPLIER, MIN_TOUCH, type as typeScale } from "../../theme/glass";
import { appMaxWidth, c, hit, r, sp } from "../../theme/tokens";
import type { HomeSubProps } from "./HomeTab";
import { artOf, tabBarSpace, useScrollTop } from "./Categories";

// ---------- pure helpers (tested in __tests__/categories.test.ts) ----------
export interface RankEpisodeRow { seriesId: string; n: number; label: string; poster: string | null }
export interface RankingModel { rows: (RankRow & { label: string })[]; episodes: { heading: string; rows: RankEpisodeRow[] } | null }
/** Accessible name of a chart row: "Rank 1, ROOM 12, Thriller". */
export const rankRowLabel = (row: RankRow): string => [t("ranking_rank_aria", { n: row.rank }), row.title, row.genre].filter(Boolean).join(", ");
/** "Episode 1 · Too Late" (or "Episode 1" without a title). */
export const episodeLabel = (n: number, title: string | null | undefined): string =>
  (typeof title === "string" && title.trim() ? t("ep_label_title", { n, title }) : t("ep_label", { n }));
/**
 * Ranking tab: chart rows only from the owner's `ranking[]` (no period control, no scores, spec 2.6 / Q4), then the RELEASED
 * episodes of the #1 series in episode-number order (never popularity). No ranking -> no rows, no episode list.
 */
export function rankingModel(catalog: CatalogV3 | null | undefined): RankingModel {
  const rows = rankingRows(catalog).map((row) => ({ ...row, label: rankRowLabel(row) }));
  const top = rows[0] ? allSeries(catalog).find((s) => s.id === rows[0].seriesId) : undefined;
  if (!top) return { rows, episodes: null };
  const eps = top.episodes.filter(isPlayable).slice().sort((a, b) => a.n - b.n)
    .map((e) => ({ seriesId: top.id, n: e.n, label: episodeLabel(e.n, e.title), poster: e.poster || rows[0].poster }));
  return { rows, episodes: eps.length ? { heading: t("ranking_episodes_in_order", { series: top.title }), rows: eps } : null };
}

/** Home > Ranking (Ranking board, spec 2.6). Only reachable when homeTabs offers it (ranking[] non-empty). */
export function Ranking({ dispatch, scrollTop }: HomeSubProps) {
  const { fullCatalog, layout } = useApp();
  const insets = useSafeAreaInsets();
  const model = useMemo(() => rankingModel(fullCatalog), [fullCatalog]);
  const ref = useScrollTop(scrollTop);
  return (
    <ScrollView ref={ref} contentContainerStyle={{ paddingHorizontal: PAGE_GUTTER, paddingTop: sp[3], paddingBottom: tabBarSpace(insets.bottom), gap: sp[3], width: "100%", maxWidth: layout === "phone" ? appMaxWidth : undefined, alignSelf: "center" }}>
      <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityRole="header" style={[typeScale.section, { color: c.text }]}>{t("ranking_title")}</Text>
      {model.rows.map((row) => {
        const src = artOf(row.poster);
        return (
          <Pressable key={row.seriesId} accessibilityRole="link" accessibilityLabel={row.label} onPress={() => dispatch({ type: "push", screen: { name: "series", seriesId: row.seriesId } })}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "flex-start", gap: sp[3], padding: 10, borderRadius: r.lg, backgroundColor: pressed ? c.surface2 : c.surface })}>
            <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.display, { color: c.accent, minWidth: 30, textAlign: "center", paddingTop: 4 }]}>{String(row.rank)}</Text>
            <View style={{ width: 72, aspectRatio: 2 / 3, borderRadius: r.md, overflow: "hidden", backgroundColor: c.disabledBg }}>
              {src ? <Image source={typeof src === "string" ? { uri: src } : src} accessible={false} resizeMode="cover" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} /> : null}
              <View style={{ position: "absolute", left: 4, bottom: 4 }}><AiChip size="sm" /></View>
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
              <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} numberOfLines={2} style={[typeScale.headline, { color: c.text }]}>{row.title}</Text>
              {row.genre ? (
                <View style={{ alignSelf: "flex-start", borderWidth: 1, borderColor: c.border, borderRadius: r.pill, paddingHorizontal: 8, paddingVertical: 2 }}>
                  <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.tag, { color: c.text }]}>{row.genre}</Text>
                </View>
              ) : null}
              {row.tagline ? <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.meta, { color: c.textMuted }]}>{row.tagline}</Text> : null}
            </View>
          </Pressable>
        );
      })}
      {model.episodes ? (
        <>
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityRole="header" style={[typeScale.headline, { color: c.text, marginTop: sp[2] }]}>{model.episodes.heading}</Text>
          <View style={{ gap: sp[2] }}>
            {model.episodes.rows.map((ep) => {
              const src = artOf(ep.poster);
              return (
                <Pressable key={ep.n} accessibilityRole="link" accessibilityLabel={ep.label} onPress={() => dispatch({ type: "open", seriesId: ep.seriesId, n: ep.n })}
                  style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: sp[3], minHeight: hit.row, minWidth: MIN_TOUCH, borderRadius: r.md, backgroundColor: pressed ? c.surface2 : "transparent" })}>
                  <View style={{ width: 40, aspectRatio: 40 / 56, borderRadius: r.sm, overflow: "hidden", backgroundColor: c.disabledBg }}>
                    {src ? <Image source={typeof src === "string" ? { uri: src } : src} accessible={false} resizeMode="cover" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} /> : null}
                  </View>
                  <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.text, { flex: 1, color: c.text }]}>{ep.label}</Text>
                  <GlassIcon name="chevronRight" size={20} color={c.textMuted} />
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}
