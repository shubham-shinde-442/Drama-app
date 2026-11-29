import React, { useState } from "react";
import { View } from "react-native";
import { useApp } from "../state/AppContext";
import { filterSeries, genresOf, showGenreChips, showSearch, shelvesFor, showShelves } from "../core/browse";
import { t } from "../data/copy";
import { GlassButton, GlassCard, GlassChip, GlassInput, GlassListRow, GlassText, space } from "../components/glass";

/** Search field + genre chips + results. Renders NOTHING while the catalog has a single series (search would only find that one series). */
export function SearchBrowse({ onOpenSeries }: { onOpenSeries: () => void }) {
  const { catalog } = useApp();
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState<string | null>(null);
  if (!showSearch(catalog)) return null;
  const results = filterSeries(catalog, query, genre);
  const active = query.trim() !== "" || genre !== null;
  return (
    <View testID="browse" style={{ gap: space[3] }}>
      <GlassInput label={t("browse_search_label")} placeholder={t("browse_search_placeholder")} value={query} onChangeText={setQuery} returnKeyType="search" autoCorrect={false} autoCapitalize="none" />
      {showGenreChips(catalog) ? (
        <View accessibilityLabel={t("browse_genres_heading")} style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2] }}>
          <GlassChip label={t("browse_genre_all")} selected={genre === null} onPress={() => setGenre(null)} />
          {genresOf(catalog).map((g) => <GlassChip key={g} label={g} selected={genre === g} onPress={() => setGenre(genre === g ? null : g)} />)}
        </View>
      ) : null}
      {active ? (
        <View style={{ gap: space[2] }}>
          <GlassText variant="title3" accessibilityRole="header" style={{ fontWeight: "700" }}>{t("browse_results_heading")}</GlassText>
          {results.length === 0 ? (
            <View accessibilityLiveRegion="polite" style={{ gap: space[2] }}>
              <GlassText variant="headline">{t("browse_empty_title")}</GlassText>
              <GlassText variant="body" muted>{query.trim() ? t("browse_empty_body", { query: query.trim() }) : t("browse_empty_body_filter")}</GlassText>
              <GlassButton variant="secondary" label={t("browse_clear")} onPress={() => { setQuery(""); setGenre(null); }} />
            </View>
          ) : (
            <GlassCard tint="dark" blur={false} padding={space[1]}>
              {results.map((s, i) => (
                <GlassListRow key={s.id ?? i} title={s.title ?? ""} subtitle={s.tagline} onPress={onOpenSeries} />
              ))}
            </GlassCard>
          )}
        </View>
      ) : null}
    </View>
  );
}

/** Extra shelves below the hero; nothing when there is only one shelf. */
export function Shelves({ onOpenSeries }: { onOpenSeries: () => void }) {
  const { catalog } = useApp();
  if (!showShelves(catalog)) return null;
  return (
    <View testID="shelves" style={{ gap: space[3] }}>
      {shelvesFor(catalog).map((sh) => (
        <View key={sh.key} style={{ gap: space[2] }}>
          <GlassText variant="title3" accessibilityRole="header" style={{ fontWeight: "700" }}>{sh.name ?? t("home_shelf_default")}</GlassText>
          <GlassCard tint="dark" blur={false} padding={space[1]}>
            {sh.series.map((s, i) => <GlassListRow key={s.id ?? i} title={s.title ?? ""} subtitle={s.tagline} onPress={onOpenSeries} />)}
          </GlassCard>
        </View>
      ))}
    </View>
  );
}
