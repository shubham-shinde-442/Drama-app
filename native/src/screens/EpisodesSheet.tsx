import React, { useState } from "react";
import { Image, Text, View } from "react-native";
import { useApp } from "../state/AppContext";
import { episodeSheet, seriesDetail, type EpisodeRange, type EpisodeSheet as SheetData, type EpisodeTile } from "../core/detail";
import { t } from "../data/copy";
import { posterSource } from "../data/media";
import { AiChip, DcSheet, SegmentTabs, TileGrid, type TileData, type TabItem } from "../components/dc";
import { GlassIcon } from "../components/glass/GlassIcon";
import { MAX_FONT_MULTIPLIER, type as typeScale } from "../theme/glass";
import { c, r } from "../theme/tokens";

// Episodes sheet (spec 2.13, Episodes-sheet + C-eprange; W2-38). Decisions are the pure helpers below (tested in
// __tests__/episodesSheet.test.ts); the data comes from core/detail.ts episodeSheet. Props are the contract of the
// Root EpisodesSheetAdapter and the Player: switching episodes is the caller's (onPick), soon tiles toast here.

/** Kit tile data: "available" has no kit status (plain tile); titles only for released episodes. */
export const toTileData = (tile: EpisodeTile): TileData => ({
  n: tile.n,
  title: tile.title ?? undefined,
  status: tile.status === "available" ? null : tile.status,
});

/** What a tile tap does: playing -> just close (already on it), soon -> toast "coming soon" (sheet stays), else pick it. */
export type TileAction = "close" | "toast" | "pick";
export const tileAction = (tile: Pick<TileData, "status">): TileAction =>
  tile.status === "playing" ? "close" : tile.status === "soon" ? "toast" : "pick";

/** Range index to show: the chosen one when valid, else the sheet's selected range (the one holding the current episode). */
export const rangeIndex = (sheet: SheetData, chosen: number | null): number =>
  chosen !== null && chosen >= 0 && chosen < sheet.ranges.length ? chosen : sheet.selected ?? 0;

/** Tiles on screen: all of them (≤ 25 episodes), else the ones inside the shown range. */
export function visibleTiles(sheet: SheetData, index: number): TileData[] {
  const rg: EpisodeRange | undefined = sheet.ranges[index];
  const tiles = rg ? sheet.tiles.filter((x) => x.n >= rg.from && x.n <= rg.to) : sheet.tiles;
  return tiles.map(toTileData);
}

/** Copy text for `key`, or `fallback` while the key is not in copy.json yet (t() returns the key itself then). */
const copyOr = (key: string, vars: Record<string, string | number>, fallback: string): string => {
  const s = t(key, vars);
  return s === key ? fallback : s;
};
/** Range tab text "1–25" (copy key sheet_range_tab; "Episodes 1–25" until it lands). */
export const rangeTabLabel = (rg: EpisodeRange): string => copyOr("sheet_range_tab", { from: rg.from, to: rg.to }, t("sheet_episodes_range", { from: rg.from, to: rg.to }));
export const rangeTabs = (sheet: SheetData): TabItem[] => sheet.ranges.map((rg, i) => ({ id: String(i), label: rangeTabLabel(rg) }));

/**
 * Header texts. meta: "Thriller · 3 of 6 episodes out", or "60 episodes · 52 out" for long series (range tabs) and series without a genre.
 * heading: "Episodes 1–6", or the shown range "Episodes 26–50" (also names the tile grid); null when there are no episodes.
 */
export function sheetTexts(sheet: SheetData, genre: string | null, index = 0): { meta: string; heading: string | null } {
  const v = { total: sheet.total, released: sheet.released };
  const meta = genre && !sheet.ranges.length ? t("sheet_episodes_meta", { genre, ...v }) : t("sheet_meta_long", v);
  const rg = sheet.ranges[index] ?? { from: 1, to: sheet.total };
  return { meta, heading: sheet.total > 0 ? t("sheet_episodes_range", { from: rg.from, to: rg.to }) : null };
}

/** Legend (shape + word, never colour alone): watched = check, playing = pink + play mark, coming soon = dashed. */
function Legend() {
  const sw = { minWidth: 18, minHeight: 18, borderRadius: r.sm, alignItems: "center" as const, justifyContent: "center" as const };
  const items: [string, React.ReactNode][] = [
    ["legend_watched", <View style={[sw, { backgroundColor: c.surface2, borderWidth: 1, borderColor: c.border }]}><GlassIcon name="check" size={12} color={c.textMuted} /></View>],
    ["legend_playing", <View style={[sw, { backgroundColor: c.primary }]}><GlassIcon name="play" size={10} color={c.onPrimary} filled /></View>],
    ["legend_soon", <View style={[sw, { borderWidth: 1.5, borderStyle: "dashed", borderColor: c.border }]} />],
  ];
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}>
      {items.map(([key, mark]) => (
        <View key={key} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View accessible={false} importantForAccessibility="no-hide-descendants">{mark}</View>
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.meta, { color: c.textMuted }]}>{t(key)}</Text>
        </View>
      ))}
    </View>
  );
}

/** All episodes of the scoped series as a tile grid (range tabs above 25 episodes). currentN 0 = nothing playing. */
export function EpisodesSheet({ visible, currentN, onClose, onPick }: { visible: boolean; currentN: number; onClose: () => void; onPick: (n: number) => void }) {
  const { fullCatalog, state, sid, now, announce } = useApp();
  const [chosen, setChosen] = useState<number | null>(null);
  const at = now();
  const sheet = episodeSheet(fullCatalog, state, at, sid, currentN > 0 ? currentN : null);
  const detail = seriesDetail(fullCatalog, state, at, sid);
  if (!sheet || !detail) return <DcSheet visible={visible} onClose={onClose} title={t("episodes_title")}>{null}</DcSheet>;
  const index = rangeIndex(sheet, chosen);
  const { meta, heading } = sheetTexts(sheet, detail.meta.genre, index);
  const poster = posterSource(detail.art ?? undefined);
  const onTile = (tile: TileData) => {
    const a = tileAction(tile);
    if (a === "close") onClose();
    else if (a === "toast") announce(t("toast_soon"));
    else onPick(tile.n);
  };
  return (
    <DcSheet visible={visible} onClose={onClose} title={detail.title} maxHeightRatio={0.8}>
      <View testID="episodes-sheet" style={{ gap: 16, paddingBottom: 16 }}>
        <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <View accessible={false} style={{ width: 48, height: 72, borderRadius: r.sm, overflow: "hidden", backgroundColor: c.surface2, justifyContent: "flex-end", padding: 3 }}>
            {poster ? <Image source={poster} accessible={false} resizeMode="cover" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} /> : null}
            <AiChip size="sm" />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.text, { color: c.text }]}>{meta}</Text>
            <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.meta, { color: c.textMuted }]}>{t("ai_badge_series")}</Text>
          </View>
        </View>
        {sheet.ranges.length ? (
          <SegmentTabs items={rangeTabs(sheet)} current={String(index)} onSelect={(id) => setChosen(Number(id))} accessibilityLabel={t("sheet_ranges_aria")} />
        ) : null}
        {heading ? <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.headline, { color: c.text }]} accessibilityRole="header">{heading}</Text> : null}
        <TileGrid tiles={visibleTiles(sheet, index)} onTile={onTile} accessibilityLabel={heading ?? t("episodes_title")} />
        <Legend />
      </View>
    </DcSheet>
  );
}
