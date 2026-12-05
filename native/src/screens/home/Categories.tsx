import React, { useEffect, useMemo, useRef, useState } from "react";
import { Image, Pressable, ScrollView, Text, View, useWindowDimensions, type ImageSourcePropType } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "../../state/AppContext";
import { categories, categoriesView, SORTS, type CategoriesView, type SortKey } from "../../core/home";
import type { Badge } from "../../core/types";
import type { CatalogV3 } from "../../core/types";
import { t } from "../../data/copy";
import { posterSource } from "../../data/media";
import { PosterCard } from "../../components/dc";
import { CARD_GAP, PAGE_GUTTER, focusRingOverlay, posterCardWidth, shelfColumns, type CornerTag } from "../../components/dc/logic";
import { GlassIcon } from "../../components/glass/GlassIcon";
import { MAX_FONT_MULTIPLIER, MIN_TOUCH, type as typeScale } from "../../theme/glass";
import { appMaxWidth, c, r, sp } from "../../theme/tokens";
import type { HomeSubProps } from "./HomeTab";

// ---------- pure helpers (W2-32 N-CATS; shared with Ranking.tsx and Genre.tsx; tested in __tests__/categories.test.ts) ----------
/** Sort label keys (Categories sort group, B-genre sort button). */
export const SORT_KEYS: Record<SortKey, string> = { newest: "cat_sort_newest", az: "cat_sort_az" };
export const sortLabel = (s: SortKey): string => t(SORT_KEYS[s] ?? SORT_KEYS.newest);
/** Bundled art for a catalog path (data/media.ts); an http(s) URL passes through as a URI; anything else -> null (plain surface). */
export function artOf(path: string | null | undefined): ImageSourcePropType | string | null {
  if (!path) return null;
  return posterSource(path) ?? (/^https?:\/\//.test(path) ? path : null);
}
/** Owner badge -> the one corner tag a poster shows (Hot before New; "exclusive" has no tag). */
export function cornerTagOf(badges: readonly Badge[] | null | undefined): CornerTag | null {
  const b = Array.isArray(badges) ? badges : [];
  return b.includes("hot") ? "hot" : b.includes("new") ? "new" : null;
}
/** Bottom space so the last row clears the absolutely positioned tab bar (49 pt + home indicator). */
export const TAB_BAR_HEIGHT = 49;
export const tabBarSpace = (insetBottom: number): number => TAB_BAR_HEIGHT + Math.max(0, insetBottom || 0) + sp[6];

export interface Chip { id: string | null; label: string; selected: boolean }
/** "All" + one chip per catalog genre; exactly one selected (view.genre null = All). */
export const genreChips = (view: CategoriesView): Chip[] => [
  { id: null, label: t("cat_all"), selected: view.genre === null },
  ...view.genres.map((g) => ({ id: g, label: g, selected: view.genre === g })),
];
export const sortChips = (sort: SortKey): Chip[] => SORTS.map((s) => ({ id: s, label: sortLabel(s), selected: s === sort }));
/** Grid meta under a poster: "Thriller · 6 eps", or "6 episodes" for a series without a genre. */
export const gridMeta = (genre: string | null, n: number): string => (genre ? t("meta_eps_short", { genre, n }) : t("meta_episodes", { n }));
export const countText = (n: number): string => t("cat_count", { n });
/** "Browse by genre" tiles: genre, "N series", art = the first series' poster in that genre. */
export function genreTiles(catalog: CatalogV3 | null | undefined, view: CategoriesView): { genre: string; count: string; label: string; art: string | null }[] {
  const art = new Map(categories(catalog).map((cat) => [cat.genre, cat.items.find((i) => i.poster)?.poster ?? null]));
  return view.tiles.map((x) => ({ genre: x.genre, count: countText(x.count), label: `${x.genre}, ${countText(x.count)}`, art: art.get(x.genre) ?? null }));
}

// ---------- small shared pieces ----------
/** Toggle chip (genre / sort): 44 pt tall, selected = filled + check icon (state visible without colour) + selected state. */
export function ChipButton({ chip, onPress, small }: { chip: Chip; onPress: () => void; small?: boolean }) {
  const [focused, setFocused] = useState(false);
  const sel = chip.selected;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={chip.label} accessibilityState={{ selected: sel }} onPress={onPress}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>
      {({ pressed }) => (
        <View style={{
          minHeight: MIN_TOUCH, paddingHorizontal: small ? 14 : 16, borderRadius: r.pill, flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1,
          borderColor: sel ? c.text : c.border, backgroundColor: sel ? (small ? c.surface2 : pressed ? c.textMuted : c.text) : pressed ? c.surface2 : c.surface,
        }}>
          {sel ? <GlassIcon name="check" size={small ? 14 : 16} color={small ? c.text : c.bg} /> : null}
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[sel && !small ? typeScale.headline : typeScale.text, { color: sel && !small ? c.bg : c.text }]}>{chip.label}</Text>
          {focused ? <View pointerEvents="none" style={focusRingOverlay(r.pill)} /> : null}
        </View>
      )}
    </Pressable>
  );
}

/** Scrolls `ref` to the top whenever `scrollTop` bumps (tab re-tap, spec 1.1). */
export function useScrollTop(scrollTop: number) {
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const first = useRef(scrollTop);
  useEffect(() => { if (scrollTop !== first.current) ref.current?.scrollTo({ y: 0, animated: false }); }, [scrollTop]);
  return ref;
}

/** Home > Categories (Categories board, spec 2.7): genre chips filter in place, sort, count, 3-up grid, Browse by genre tiles. */
export function Categories({ dispatch, scrollTop }: HomeSubProps) {
  const { fullCatalog, layout } = useApp();
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const [genre, setGenre] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey>("newest");
  const view = useMemo(() => categoriesView(fullCatalog, { genre, sort }), [fullCatalog, genre, sort]);
  const tiles = useMemo(() => genreTiles(fullCatalog, view), [fullCatalog, view]);
  const ref = useScrollTop(scrollTop);
  const contentW = layout === "phone" ? Math.min(win.width, appMaxWidth) : win.width;
  const cols = shelfColumns(contentW, win.fontScale);
  const cardW = posterCardWidth(contentW, cols);
  const tileCols = cols === 4 ? 4 : 2;
  const tileW = posterCardWidth(contentW, tileCols);
  const openSeries = (seriesId: string) => dispatch({ type: "push", screen: { name: "series", seriesId } });

  if (!view.genres.length && !view.count) {
    return <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.text, { color: c.textMuted, padding: PAGE_GUTTER }]}>{t("home_empty_series")}</Text>;
  }
  return (
    <ScrollView ref={ref} contentContainerStyle={{ paddingHorizontal: PAGE_GUTTER, paddingTop: sp[3], paddingBottom: tabBarSpace(insets.bottom), gap: sp[3], width: "100%", maxWidth: layout === "phone" ? appMaxWidth : undefined, alignSelf: "center" }}>
      <View role="group" accessibilityLabel={t("cat_genre_aria")} style={{ flexDirection: "row", flexWrap: "wrap", gap: sp[2] }}>
        {genreChips(view).map((ch) => <ChipButton key={ch.id ?? "all"} chip={ch} onPress={() => setGenre(ch.id)} />)}
      </View>
      <View role="group" accessibilityLabel={t("cat_sort")} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: sp[2] }}>
        <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} importantForAccessibility="no" accessibilityElementsHidden style={[typeScale.meta, { color: c.textMuted, marginRight: sp[1] }]}>{t("cat_sort")}</Text>
        {sortChips(view.sort).map((ch) => <ChipButton key={ch.id!} small chip={ch} onPress={() => setSort(ch.id as SortKey)} />)}
      </View>
      <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityLiveRegion="polite" style={[typeScale.text, { color: c.textMuted }]}>{countText(view.count)}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: CARD_GAP }}>
        {view.items.map((it) => (
          <View key={it.seriesId} style={{ width: cardW, gap: 2 }}>
            <PosterCard title={it.title} poster={artOf(it.poster)} tag={cornerTagOf(it.badges)} width={cardW} onPress={() => openSeries(it.seriesId)} />
            <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} numberOfLines={2} style={[typeScale.meta, { color: c.textMuted }]}>{gridMeta(it.genre, it.episodeCount)}</Text>
          </View>
        ))}
      </View>
      {tiles.length ? (
        <>
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityRole="header" style={[typeScale.section, { color: c.text, marginTop: sp[3] }]}>{t("cat_browse_by_genre")}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: CARD_GAP }}>
            {tiles.map((tile) => {
              const src = artOf(tile.art);
              return (
                <Pressable key={tile.genre} accessibilityRole="link" accessibilityLabel={tile.label} onPress={() => dispatch({ type: "push", screen: { name: "genre", genre: tile.genre } })}
                  style={({ pressed }) => ({ width: tileW, minHeight: 96, borderRadius: r.lg, overflow: "hidden", justifyContent: "flex-end", backgroundColor: pressed ? c.surface2 : c.surface })}>
                  {src ? <Image source={typeof src === "string" ? { uri: src } : src} accessible={false} resizeMode="cover" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} /> : null}
                  <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: c.scrimTop }} />
                  <View style={{ paddingHorizontal: sp[3], paddingVertical: 10 }}>
                    <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.headline, { color: c.onVideo }]}>{tile.genre}</Text>
                    <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.meta, { color: c.onVideo }]}>{tile.count}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}
