import React, { useMemo, useState } from "react";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "../../state/AppContext";
import { DAY_MS, genreList, NEW_WITHIN_DAYS, ownerShelves, SORTS, type GenreRow, type SortKey } from "../../core/home";
import { allSeries, releaseTime } from "../../core/catalog";
import { isPlayable } from "../../core/entitlements";
import type { NavEvent, NavState } from "../../core/navStack";
import type { CatalogV3 } from "../../core/types";
import { t } from "../../data/copy";
import { AiChip, Tag } from "../../components/dc";
import { PAGE_GUTTER, focusRingOverlay, tagText } from "../../components/dc/logic";
import { GlassIcon } from "../../components/glass/GlassIcon";
import { MAX_FONT_MULTIPLIER, MIN_TOUCH, type as typeScale } from "../../theme/glass";
import { appMaxWidth, c, r, sp } from "../../theme/tokens";
import type { ScreenProps } from "../Root";
import { artOf, sortLabel, useScrollTop } from "./Categories";

// ---------- pure helpers (tested in __tests__/categories.test.ts) ----------
type Params = { name: "genre"; genre: string } | { name: "shelf"; id: string };
export interface GenreModel {
  /** h1: the genre (canonical spelling) or the owner shelf title; null = unknown genre/shelf (empty state). */
  title: string | null;
  rows: (GenreRow & { meta: string; label: string })[];
  /** Genre lists sort (Newest / A–Z); an owner shelf keeps the owner's order, so it has no sort button. */
  sortable: boolean;
  sort: SortKey;
  /** Back button name: "Back to categories" (genre) or "Back to Home" (owner shelf "See all" comes from Popular). */
  backLabel: string;
}
/** Newest -> A–Z -> Newest. */
export const nextSort = (s: SortKey): SortKey => SORTS[(Math.max(0, SORTS.indexOf(s)) + 1) % SORTS.length];
export const sortButtonLabel = (s: SortKey): string => t("genre_sort_aria", { sort: sortLabel(s) });
const rowOf = (row: GenreRow) => {
  const meta = t("meta_episodes", { n: row.episodeCount });
  return { ...row, meta, label: [row.title, meta, row.newEpisode ? tagText("newEpisode") : null, row.tagline].filter(Boolean).join(", ") };
};
/** Shelf rows in owner order, with the same row data as genreList (tagline, episode count, "New episode" 30-day rule). */
function shelfRows(catalog: CatalogV3 | null | undefined, id: string, now: number): { title: string; rows: GenreRow[] } | null {
  const sh = ownerShelves(catalog).find((x) => x.id === id);
  if (!sh) return null;
  const byId = new Map(allSeries(catalog).map((s) => [s.id, s]));
  const rows = sh.items.map((card) => {
    const s = byId.get(card.seriesId)!;
    const newEpisode = s.episodes.some((e) => {
      const at = releaseTime(e.releaseDate);
      return isPlayable(e) && Number.isFinite(at) && at <= now && now - at < NEW_WITHIN_DAYS * DAY_MS;
    });
    return { ...card, tagline: s.tagline || null, episodeCount: s.episodes.length, newEpisode };
  });
  return { title: sh.title, rows };
}
/** B-genre for a genre (`genreList`) or an owner shelf ("See all", spec 2.8 DEFAULT). Unknown -> title null, no rows. */
export function genreModel(catalog: CatalogV3 | null | undefined, params: Params, now: number, sort: SortKey = "newest"): GenreModel {
  if (params.name === "shelf") {
    const sh = shelfRows(catalog, params.id, now);
    return { title: sh ? sh.title : null, rows: sh ? sh.rows.map(rowOf) : [], sortable: false, sort, backLabel: t("series_back_aria") };
  }
  const g = genreList(catalog, params.genre, now, { sort });
  return { title: g.genre, rows: g.items.map(rowOf), sortable: g.genre !== null, sort: g.sort, backLabel: t("genre_back_aria") };
}
/**
 * "Browse all categories": Home tab root with the Categories sub-tab. Re-tapping the active Home tab pops its stack to the root
 * (navStack "tab"), so from another tab it takes two taps (switch, then pop).
 */
export function browseAllEvents(nav: Pick<NavState, "tab">): NavEvent[] {
  const tab: NavEvent = { type: "tab", tab: "home" };
  return [...(nav.tab === "home" ? [tab] : [tab, tab]), { type: "homeSub", sub: "categories" }];
}

function LinkText({ label, onPress }: { label: string; onPress: () => void }) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      style={{ alignSelf: "flex-start", minHeight: MIN_TOUCH, justifyContent: "center" }}>
      {({ pressed }) => (
        <View>
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.headline, { color: pressed ? "#ff9cc0" : c.accent }]}>{label}</Text>
          {focused ? <View pointerEvents="none" style={focusRingOverlay(r.sm)} /> : null}
        </View>
      )}
    </Pressable>
  );
}

/** B-genre board (spec 2.8): one genre's series (Root "genre"), or one owner shelf's series (Root "shelf", Popular "See all"). */
export function Genre({ params, dispatch, nav, scrollTop }: ScreenProps<"genre" | "shelf">) {
  const { fullCatalog, layout, now } = useApp();
  const insets = useSafeAreaInsets();
  const [sort, setSort] = useState<SortKey>("newest");
  const model = useMemo(() => genreModel(fullCatalog, params, now(), sort), [fullCatalog, params, sort, now]);
  const ref = useScrollTop(scrollTop);
  const browseAll = () => { for (const e of browseAllEvents(nav)) dispatch(e); };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView ref={ref} contentContainerStyle={{ paddingTop: insets.top + sp[2], paddingHorizontal: PAGE_GUTTER, paddingBottom: insets.bottom + sp[6], gap: sp[3], width: "100%", maxWidth: layout === "phone" ? appMaxWidth : undefined, alignSelf: "center" }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: sp[2] }}>
          <Pressable accessibilityRole="button" accessibilityLabel={model.backLabel} onPress={() => dispatch({ type: "back" })}
            style={({ pressed }) => ({ width: MIN_TOUCH, minHeight: MIN_TOUCH, alignItems: "center", justifyContent: "center", borderRadius: r.pill, backgroundColor: pressed ? c.surface2 : "transparent" })}>
            <GlassIcon name="chevronLeft" size={24} color={c.text} />
          </Pressable>
          {model.title ? <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityRole="header" style={[typeScale.title2, { flex: 1, color: c.text }]}>{model.title}</Text> : <View style={{ flex: 1 }} />}
          {model.sortable ? (
            <Pressable accessibilityRole="button" accessibilityLabel={sortButtonLabel(model.sort)} onPress={() => setSort(nextSort(model.sort))}
              style={({ pressed }) => ({ minHeight: MIN_TOUCH, paddingHorizontal: sp[3], flexDirection: "row", alignItems: "center", gap: 6, borderRadius: r.pill, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.surface2 : c.surface })}>
              <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.text, { color: c.text }]}>{sortLabel(model.sort)}</Text>
            </Pressable>
          ) : null}
        </View>
        {!model.rows.length ? <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.text, { color: c.textMuted }]}>{t("home_empty_series")}</Text> : null}
        {model.rows.map((row) => {
          const src = artOf(row.poster);
          return (
            <Pressable key={row.seriesId} accessibilityRole="link" accessibilityLabel={row.label} onPress={() => dispatch({ type: "push", screen: { name: "series", seriesId: row.seriesId } })}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "stretch", gap: sp[3], padding: 10, borderRadius: r.lg, backgroundColor: pressed ? c.surface2 : c.surface })}>
              <View style={{ width: 72, aspectRatio: 2 / 3, borderRadius: r.md, overflow: "hidden", backgroundColor: c.disabledBg }}>
                {src ? <Image source={typeof src === "string" ? { uri: src } : src} accessible={false} resizeMode="cover" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} /> : null}
                <View style={{ position: "absolute", left: 4, bottom: 4 }}><AiChip size="sm" /></View>
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} numberOfLines={2} style={[typeScale.headline, { color: c.text }]}>{row.title}</Text>
                <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.meta, { color: c.textMuted }]}>{row.meta}</Text>
                {row.tagline ? <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} numberOfLines={3} style={[typeScale.meta, { color: c.textMuted }]}>{row.tagline}</Text> : null}
                {row.newEpisode ? <View style={{ marginTop: "auto" }}><Tag kind="newEpisode" /></View> : null}
              </View>
            </Pressable>
          );
        })}
        <LinkText label={t("browse_all_categories")} onPress={browseAll} />
      </ScrollView>
    </View>
  );
}
