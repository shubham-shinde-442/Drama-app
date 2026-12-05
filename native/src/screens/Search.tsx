import React, { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Image, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "../state/AppContext";
import { searchAll, normQuery, SEARCH_MAX, type EpisodeHit, type SearchResult } from "../core/search";
import { categories, type Card } from "../core/home";
import { addRecentSearch, clearRecentSearches, removeRecentSearch } from "../core/deviceActions";
import type { Badge, CatalogV3 } from "../core/types";
import copyJson from "../data/copy.json";
import { t } from "../data/copy";
import { posterSource } from "../data/media";
import { AiChip, PAGE_GUTTER, PosterCard, Tag, focusRingOverlay, posterCardWidth, shelfColumns, type CornerTag } from "../components/dc";
import { GlassIcon } from "../components/glass/GlassIcon";
import { MAX_FONT_MULTIPLIER, MIN_TOUCH, type as typeScale } from "../theme/glass";
import { appMaxWidth, c, font, r, sp } from "../theme/tokens";
import type { ScreenProps } from "./Root";

// ---------- pure helpers (tested in __tests__/searchScreen.test.ts) ----------
/** Spec 2.9 states: empty field (B-searchrecent), results (Search), no results (B-searchnone). */
export type SearchView = "empty" | "results" | "none";
export const searchView = (result: SearchResult): SearchView => (!result.q ? "empty" : result.total > 0 ? "results" : "none");
/** Screen-reader count status is debounced (spec 2.9 A11y). */
export const STATUS_DEBOUNCE_MS = 500;
/** Status line: "1 result for “key”" / "N results for “q”" / "No results for “q”"; "" on the empty field. Uses the typed text (trimmed, collapsed). */
export function statusText(result: SearchResult, typed: string): string {
  if (!result.q) return "";
  const q = cleanQuery(typed) || result.q;
  if (result.total === 0) return t("search_none", { q });
  return result.total === 1 ? t("search_count_one", { q }) : t("search_count_many", { n: result.total, q });
}
/** What gets stored in recent searches: the typed text, trimmed, whitespace collapsed, max SEARCH_MAX (case kept). */
export const cleanQuery = (q: unknown): string => (typeof q === "string" ? q.trim().replace(/\s+/g, " ").slice(0, SEARCH_MAX).trim() : "");

export type Part = { text: string; hit: boolean };
/** Split `text` at [start, end) into plain/hit parts (bad or empty range -> one plain part). */
export function highlightParts(text: string, match: readonly [number, number] | null | undefined): Part[] {
  const [a, b] = match ?? [0, 0];
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b <= a || b > text.length) return text ? [{ text, hit: false }] : [];
  return [{ text: text.slice(0, a), hit: false }, { text: text.slice(a, b), hit: true }, { text: text.slice(b), hit: false }].filter((p) => p.text);
}
/** "Episode 3 · The Key" from copy (ep_label_title), with the match inside the title marked. */
export function episodeLabelParts(hit: Pick<EpisodeHit, "n" | "title" | "match">): Part[] {
  const tpl = t("ep_label_title", { n: hit.n });
  const at = tpl.indexOf("{title}");
  if (at < 0) return [{ text: tpl, hit: false }];
  const pre = tpl.slice(0, at), post = tpl.slice(at + "{title}".length);
  return [...(pre ? [{ text: pre, hit: false }] : []), ...highlightParts(hit.title, hit.match), ...(post ? [{ text: post, hit: false }] : [])];
}
const hasKey = (k: string) => Object.prototype.hasOwnProperty.call(copyJson, k);
/** Meta under an episode result ("ROOM 12 · Thriller"). Key `search_ep_meta` is pending (Needs-manager); until then series title only. */
export const EP_META_KEY = "search_ep_meta";
export function episodeMeta(hit: Pick<EpisodeHit, "seriesTitle" | "genre">): string {
  if (hit.genre && hasKey(EP_META_KEY)) return t(EP_META_KEY, { series: hit.seriesTitle, genre: hit.genre });
  return hit.seriesTitle;
}
/** Episode result accessible name: "Episode 3 · The Key, ROOM 12 · Thriller[, New]". */
export function episodeName(hit: EpisodeHit): string {
  const parts = [t("ep_label_title", { n: hit.n, title: hit.title }), episodeMeta(hit)];
  if (hit.isNew) parts.push(t("tag_new"));
  return parts.join(", ");
}
/** One corner tag for a series card from its owner-set badges (hot first, then new). */
export function cardTag(badges: readonly Badge[] | null | undefined): CornerTag | null {
  const b = Array.isArray(badges) ? badges : [];
  return b.includes("hot") ? "hot" : b.includes("new") ? "new" : null;
}
/** Genre chips under "Browse genres": catalog genres (categories() merge rules). */
export const genreChips = (catalog: CatalogV3): string[] => categories(catalog).map((g) => g.genre);
/** A recent query that names a catalog genre opens B-genre (spec 1.3: recent "thriller"); anything else re-runs the search. */
export function recentTarget(q: string, genres: readonly string[]): { kind: "genre"; genre: string } | { kind: "query"; q: string } {
  const k = normQuery(q);
  const g = k ? genres.find((x) => normQuery(x) === k) : undefined;
  return g ? { kind: "genre", genre: g } : { kind: "query", q };
}

// ---------- screen ----------
const HIT_STYLE = { fontFamily: font.bodyBold, textDecorationLine: "underline" as const, color: c.text };
const THUMB = 56;

function SectionLabel({ label, action }: { label: string; action?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: MIN_TOUCH }}>
      <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityRole="header" accessibilityLabel={label} style={[typeScale.meta, { color: c.textMuted, fontFamily: font.bodyBold, textTransform: "uppercase", letterSpacing: 0.6 }]}>{label}</Text>
      {action}
    </View>
  );
}

function EpisodeRow({ hit, onPress }: { hit: EpisodeHit; onPress: () => void }) {
  const [focused, setFocused] = useState(false);
  const src = posterSource(hit.poster ?? undefined);
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={episodeName(hit)} onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>
      {({ pressed }) => (
        <View style={{ minHeight: MIN_TOUCH, flexDirection: "row", alignItems: "center", gap: sp[3], paddingVertical: sp[2], borderRadius: r.md, backgroundColor: pressed ? c.surface2 : "transparent" }}>
          <View style={{ width: THUMB, aspectRatio: 2 / 3, borderRadius: r.sm, overflow: "hidden", backgroundColor: c.disabledBg }}>
            {src ? <Image source={src} accessible={false} resizeMode="cover" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} /> : null}
            <View style={{ position: "absolute", left: 3, bottom: 3 }}><AiChip size="sm" /></View>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.textLg, { color: c.text }]}>
              {episodeLabelParts(hit).map((p, i) => (p.hit ? <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} key={i} style={HIT_STYLE}>{p.text}</Text> : p.text))}
            </Text>
            <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.meta, { color: c.textMuted }]}>{episodeMeta(hit)}</Text>
          </View>
          {hit.isNew ? <Tag kind="new" /> : null}
          {focused ? <View pointerEvents="none" style={focusRingOverlay(r.md)} /> : null}
        </View>
      )}
    </Pressable>
  );
}

function Chip({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => ({ minHeight: MIN_TOUCH, paddingHorizontal: sp[4], justifyContent: "center", borderRadius: r.pill, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.surface2 : c.surface })}>
      <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.text, { color: c.text }]}>{label}</Text>
    </Pressable>
  );
}

/** Search (spec 2.9): field + Cancel; empty field = recent + genres; results = episodes + series; no results = status + Browse categories. */
export function Search({ dispatch }: ScreenProps<"search">): React.ReactElement {
  const { fullCatalog, state, store, now, layout } = useApp();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const result = useMemo(() => searchAll(fullCatalog, query, now()), [fullCatalog, query, now]);
  const view = searchView(result);
  const status = statusText(result, query);
  const genres = useMemo(() => genreChips(fullCatalog), [fullCatalog]);
  const recent = state.recentSearches;

  // Count status for screen readers, debounced 500 ms (not on every keystroke).
  useEffect(() => {
    if (!status) return;
    const id = setTimeout(() => AccessibilityInfo.announceForAccessibility(status), STATUS_DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [status]);

  const save = () => { const q = cleanQuery(query); if (q) store.update((s) => addRecentSearch(s, q)); };
  const openEpisode = (h: EpisodeHit) => { save(); dispatch({ type: "open", seriesId: h.seriesId, n: h.n }); };
  const openSeries = (card: Card) => { save(); dispatch({ type: "push", screen: { name: "series", seriesId: card.seriesId } }); };
  const openGenre = (genre: string) => dispatch({ type: "push", screen: { name: "genre", genre } });
  const pickRecent = (q: string) => {
    const target = recentTarget(q, genres);
    store.update((s) => addRecentSearch(s, q));
    if (target.kind === "genre") openGenre(target.genre);
    else setQuery(target.q);
  };
  const clearField = () => { setQuery(""); inputRef.current?.focus(); };
  const browseCategories = () => { dispatch({ type: "back" }); dispatch({ type: "homeSub", sub: "categories" }); };

  const { width, fontScale } = useWindowDimensions();
  const pageW = layout === "phone" ? Math.min(width, appMaxWidth) : width;
  const cardW = posterCardWidth(pageW, shelfColumns(pageW, fontScale), PAGE_GUTTER, sp[3]);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingTop: insets.top + sp[2], paddingHorizontal: sp[4], paddingBottom: sp[2], flexDirection: "row", alignItems: "center", gap: sp[2], width: "100%", maxWidth: layout === "phone" ? appMaxWidth : undefined, alignSelf: "center" }}>
        <View style={{ flex: 1, minHeight: MIN_TOUCH, borderRadius: r.pill, paddingLeft: sp[4], flexDirection: "row", alignItems: "center", gap: sp[2], backgroundColor: c.surface }}>
          <GlassIcon name="search" size={20} color={c.textMuted} />
          <TextInput
            ref={inputRef}
            autoFocus
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={save}
            accessibilityLabel={t("search_label")}
            placeholder={t("search_placeholder")}
            placeholderTextColor={c.textMuted}
            maxLength={SEARCH_MAX}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}
            style={[typeScale.text, { flex: 1, color: c.text, minHeight: MIN_TOUCH, paddingVertical: 0 }]}
          />
          {query ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t("search_clear_aria")} onPress={clearField} hitSlop={4}
              style={({ pressed }) => ({ width: MIN_TOUCH, minHeight: MIN_TOUCH, alignItems: "center", justifyContent: "center", borderRadius: r.pill, backgroundColor: pressed ? c.surface2 : "transparent" })}>
              <GlassIcon name="close" size={18} color={c.textMuted} />
            </Pressable>
          ) : null}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t("search_cancel")} onPress={() => dispatch({ type: "back" })}
          style={({ pressed }) => ({ minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, paddingHorizontal: sp[2], justifyContent: "center", borderRadius: r.md, backgroundColor: pressed ? c.surface2 : "transparent" })}>
          <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.textLg, { color: c.accent }]}>{t("search_cancel")}</Text>
        </Pressable>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: sp[4], paddingBottom: insets.bottom + sp[10] * 2, gap: sp[4], width: "100%", maxWidth: layout === "phone" ? appMaxWidth : undefined, alignSelf: "center" }}>
        {view === "empty" ? (
          <>
            {recent.length ? (
              <View>
                <SectionLabel label={t("search_recent")} action={
                  <Pressable accessibilityRole="button" accessibilityLabel={t("search_recent_clear")} onPress={() => store.update(clearRecentSearches)}
                    style={({ pressed }) => ({ minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, paddingHorizontal: sp[2], alignItems: "center", justifyContent: "center", borderRadius: r.md, backgroundColor: pressed ? c.surface2 : "transparent" })}>
                    <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.text, { color: c.accent }]}>{t("search_recent_clear")}</Text>
                  </Pressable>
                } />
                {recent.map((q) => (
                  <View key={q} style={{ flexDirection: "row", alignItems: "center" }}>
                    <Pressable accessibilityRole="button" accessibilityLabel={q} onPress={() => pickRecent(q)}
                      style={({ pressed }) => ({ flex: 1, minHeight: MIN_TOUCH, flexDirection: "row", alignItems: "center", gap: sp[3], borderRadius: r.md, backgroundColor: pressed ? c.surface2 : "transparent" })}>
                      <GlassIcon name="search" size={18} color={c.textMuted} />
                      <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.textLg, { color: c.text, flexShrink: 1 }]}>{q}</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" accessibilityLabel={t("search_recent_remove_aria", { q })} onPress={() => store.update((s) => removeRecentSearch(s, q))}
                      style={({ pressed }) => ({ width: MIN_TOUCH, minHeight: MIN_TOUCH, alignItems: "center", justifyContent: "center", borderRadius: r.pill, backgroundColor: pressed ? c.surface2 : "transparent" })}>
                      <GlassIcon name="close" size={18} color={c.textMuted} />
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}
            {genres.length ? (
              <View>
                <SectionLabel label={t("search_browse_genres")} />
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: sp[2] }}>
                  {genres.map((g) => <Chip key={g} label={g} onPress={() => openGenre(g)} />)}
                </View>
              </View>
            ) : null}
          </>
        ) : view === "none" ? (
          <View style={{ gap: sp[3], paddingTop: sp[6] }}>
            <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityRole="header" style={[typeScale.section, { color: c.text }]}>{status}</Text>
            <Pressable accessibilityRole="link" accessibilityLabel={t("browse_categories")} onPress={browseCategories}
              style={({ pressed }) => ({ alignSelf: "flex-start", minHeight: MIN_TOUCH, justifyContent: "center", borderRadius: r.md, backgroundColor: pressed ? c.surface2 : "transparent" })}>
              <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.textLg, { color: c.accent, textDecorationLine: "underline" }]}>{t("browse_categories")}</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.text, { color: c.textMuted }]}>{status}</Text>
            {result.episodes.length ? (
              <View>
                <SectionLabel label={t("search_episodes")} />
                {result.episodes.map((h) => <EpisodeRow key={`${h.seriesId}:${h.n}`} hit={h} onPress={() => openEpisode(h)} />)}
              </View>
            ) : null}
            {result.series.length ? (
              <View>
                <SectionLabel label={t("search_series")} />
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: sp[3] }}>
                  {result.series.map((card) => (
                    <PosterCard key={card.seriesId} title={card.title} poster={posterSource(card.poster ?? undefined)} tag={cardTag(card.badges)} width={cardW} onPress={() => openSeries(card)} />
                  ))}
                </View>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}
