import React, { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "../state/AppContext";
import { useReminderToggle } from "../state/useReminder";
import { seriesDetail, episodeTiles, type Cta, type EpisodeTile, type NextArrives, type SeriesDetail as Detail } from "../core/detail";
import { toggleMyList } from "../core/deviceActions";
import type { Sheet } from "../core/navStack";
import { t } from "../data/copy";
import { posterSource } from "../data/media";
import { AiChip, TileGrid, ToggleButton, focusRingOverlay, type TileData } from "../components/dc";
import { GlassButton, GlassIcon, MAX_FONT_MULTIPLIER, MIN_TOUCH, space, type as ty } from "../components/glass";
import { appMaxWidth, c, r, tagColors } from "../theme/tokens";
import { canShareNative } from "./ShareSheet";

// ---------- pure helpers (tested in __tests__/detailScreen.test.ts) ----------

/** "Thriller · 6 episodes · Free" / "Thriller · Coming soon"; without a genre the leading separator is dropped. */
export function detailMetaText(d: Pick<Detail, "meta" | "total" | "comingSoonOnly">): string {
  const genre = d.meta.genre ?? "";
  const s = d.comingSoonOnly ? t("detail_meta_soon", { genre }) : t("detail_meta", { genre, n: d.total });
  return genre ? s : s.replace(/^\s*·\s*/, "");
}

/** Primary button text by the Home button rule, or null when there is nothing to play. */
export function ctaText(cta: Cta): string | null {
  if (!cta) return null;
  return t(cta.kind === "continue" ? "home_cta_continue" : cta.kind === "again" ? "home_cta_again_n" : "home_cta_watch_n", { n: cta.n });
}

/** "3 of 6 out" next to the Episodes heading; null for a coming-soon-only series (board B-detailsoon has no count). */
export const outText = (d: Pick<Detail, "released" | "total" | "comingSoonOnly">): string | null =>
  d.comingSoonOnly ? null : t("detail_out", { released: d.released, total: d.total });

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
/**
 * Release date for the next-episode card: catalog "YYYY-MM-DD" (local calendar day, no UTC shift) or an ISO date-time,
 * formatted as a localized day + month. Missing or unreadable -> "Date to be announced".
 */
export function releaseDateText(releaseDate: string | null | undefined, locale?: string): string {
  if (typeof releaseDate !== "string" || !releaseDate.trim()) return t("new_date_tba");
  const m = DAY.exec(releaseDate.trim());
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(releaseDate);
  if (!Number.isFinite(d.getTime())) return t("new_date_tba");
  try {
    return d.toLocaleDateString(locale, { month: "long", day: "numeric" });
  } catch {
    return d.toDateString();
  }
}

/** Next-episode card: "Episode 4 arrives" + date line; null when every episode is out. */
export function nextCard(next: NextArrives | null, locale?: string): { title: string; date: string } | null {
  return next ? { title: t("detail_next_arrives", { n: next.n }), date: releaseDateText(next.releaseDate, locale) } : null;
}

/** core/detail tiles -> kit tiles ("available" is the kit default state; names come from the kit's tileName). */
export const kitTiles = (tiles: readonly EpisodeTile[]): TileData[] =>
  tiles.map((x) => ({ n: x.n, title: x.title ?? undefined, status: x.status === "available" ? null : x.status }));

/** Tile press: coming-soon tiles show the toast_soon toast (spec 2.11 DEFAULT), others open the episode. */
export const tileAction = (tile: TileData): { type: "soon" } | { type: "open"; n: number } =>
  tile.status === "soon" ? { type: "soon" } : { type: "open", n: tile.n };

/** Which control is primary: Play/Continue (cta), Remind me (coming-soon-only with a next episode), or none. */
export function primaryAction(d: Pick<Detail, "cta" | "comingSoonOnly" | "nextArrives">): "play" | "remind" | "none" {
  if (d.cta && !d.comingSoonOnly) return "play";
  return d.comingSoonOnly && d.nextArrives ? "remind" : "none";
}

// ---------- screen ----------

export type SeriesDetailProps = {
  onBack: () => void;
  onOpen: (n: number) => void;
  /** Opens a sheet (share / report) for this series. Share and Report show only when the adapter passes it. */
  onSheet?: (sheet: Sheet) => void;
};

/** Series detail (spec 2.11, boards Series-detail and B-detailsoon). Data from core/detail over the full catalog. */
export function SeriesDetail({ onBack, onOpen, onSheet }: SeriesDetailProps) {
  const { fullCatalog, state, store, sid, now, announce } = useApp();
  const insets = useSafeAreaInsets();
  const d = seriesDetail(fullCatalog, state, now(), sid);
  const next = d?.nextArrives ?? null;
  const remind = useReminderToggle(sid, next ? next.n : 0);
  if (!d) return <View testID="series-detail" style={styles.root} />;

  const tiles = kitTiles(episodeTiles(fullCatalog, state, now(), sid));
  const art = posterSource(d.art ?? undefined);
  const cta = ctaText(d.cta);
  const primary = primaryAction(d);
  const card = nextCard(next);
  const out = outText(d);
  const inList = state.myList.includes(d.seriesId);
  const onTile = (tile: TileData) => {
    const a = tileAction(tile);
    if (a.type === "soon") announce(t("toast_soon"));
    else onOpen(a.n);
  };
  const remindButton = (
    <ToggleButton testID="detail-remind" label={remind.label} accessibilityLabel={remind.a11yLabel} pressed={remind.on} icon="clock" onToggle={() => { void remind.toggle(); }} />
  );

  return (
    <View testID="series-detail" style={styles.root}>
      <ScrollView contentContainerStyle={{ alignItems: "center", paddingBottom: insets.bottom + space[6] }}>
        <View style={styles.col}>
          <View>
            {art ? (
              <Image source={art} style={styles.art} resizeMode="cover" accessible={false} importantForAccessibility="no" />
            ) : (
              <View testID="detail-art-placeholder" style={[styles.art, styles.placeholder]}>
                <AiChip size="sm" />
              </View>
            )}
            <View style={[styles.topBar, { top: insets.top + space[2] }]}>
              <IconButton icon="chevronLeft" label={t("player_back_aria")} onPress={onBack} testID="detail-back" />
              {onSheet && canShareNative() ? <IconButton icon="share" label={t("share_series_aria")} onPress={() => onSheet({ kind: "share", seriesId: d.seriesId })} testID="detail-share" /> : null}
            </View>
          </View>

          <View style={styles.block}>
            <View style={styles.aiLabel}>
              <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[ty.tag, { color: tagColors.ai.text }]}>{d.aiLabel ?? t("ai_badge_series")}</Text>
            </View>
            <Text accessibilityRole="header" allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[ty.title, { color: c.text }]}>{d.title}</Text>
            <Text testID="detail-meta" allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[ty.meta, { color: c.textMuted }]}>{detailMetaText(d)}</Text>
          </View>

          {card && primary === "remind" ? <NextCard title={card.title} date={card.date} /> : null}

          <View style={styles.actions}>
            {primary === "play" && cta && d.cta ? <GlassButton testID="series-cta" label={cta} icon="play" onPress={() => onOpen(d.cta!.n)} /> : null}
            {primary === "remind" ? remindButton : null}
            <ToggleButton testID="detail-mylist" label={t("mylist_toggle")} pressed={inList} icon={inList ? "check" : "bookmark"} onToggle={() => store.update((s) => toggleMyList(s, d.seriesId))} />
          </View>

          {d.tagline ? <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[styles.pad, ty.textLg, { color: c.text }]}>{d.tagline}</Text> : null}
          {d.synopsis ? <Text testID="detail-synopsis" allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[styles.pad, ty.text, { color: c.textMuted }]}>{d.synopsis}</Text> : null}

          <View style={styles.heading}>
            <Text accessibilityRole="header" allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[ty.section, { color: c.text }]}>{t("detail_episodes")}</Text>
            {out ? <Text testID="detail-out" allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[ty.meta, { color: c.textMuted }]}>{out}</Text> : null}
          </View>
          <View style={styles.pad}><TileGrid tiles={tiles} onTile={onTile} accessibilityLabel={t("detail_episodes")} /></View>

          {card && primary !== "remind" ? <NextCard title={card.title} date={card.date}>{remindButton}</NextCard> : null}

          {onSheet ? (
            <LinkButton label={t("report_a_problem")} onPress={() => onSheet({ kind: "report", seriesId: d.seriesId })} testID="detail-report" />
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

function NextCard({ title, date, children }: { title: string; date: string; children?: React.ReactNode }) {
  return (
    <View testID="detail-next" style={styles.card}>
      <View style={{ flexShrink: 1, flexGrow: 1, minWidth: 120 }}>
        <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[ty.headline, { color: c.text }]}>{title}</Text>
        <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[ty.meta, { color: c.soon }]}>{date}</Text>
      </View>
      {children}
    </View>
  );
}

function IconButton({ icon, label, onPress, testID }: { icon: "chevronLeft" | "share"; label: string; onPress: () => void; testID: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} hitSlop={4}>
      {({ pressed }) => (
        <View style={[styles.iconBtn, { backgroundColor: pressed ? c.black : c.scrimChip }]}>
          <GlassIcon name={icon} size={22} color={c.onVideo} />
          {focused ? <View pointerEvents="none" style={focusRingOverlay(r.pill)} /> : null}
        </View>
      )}
    </Pressable>
  );
}

function LinkButton({ label, onPress, testID }: { label: string; onPress: () => void; testID: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="link" accessibilityLabel={label} onPress={onPress} style={styles.link}>
      {({ pressed }) => (
        <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[ty.text, { color: pressed ? c.primaryPressed : c.accent, textDecorationLine: "underline" }]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.bg },
  col: { width: "100%", maxWidth: appMaxWidth, gap: space[4] },
  art: { width: "100%", aspectRatio: 3 / 4, backgroundColor: c.surface },
  placeholder: { justifyContent: "flex-end", padding: space[3] },
  topBar: { position: "absolute", left: space[4], right: space[4], flexDirection: "row", justifyContent: "space-between" },
  iconBtn: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: r.pill, alignItems: "center", justifyContent: "center" },
  aiLabel: { alignSelf: "flex-start", backgroundColor: tagColors.ai.bg, borderColor: tagColors.ai.border, borderWidth: 1, borderRadius: r.sm, paddingHorizontal: 8, paddingVertical: 2 },
  block: { gap: space[3], paddingHorizontal: space[4] },
  pad: { paddingHorizontal: space[4] },
  actions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space[3], paddingHorizontal: space[4] },
  heading: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", gap: space[2], paddingHorizontal: space[4] },
  card: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: space[3], marginHorizontal: space[4], padding: space[4], borderRadius: r.lg, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderStyle: "dashed" },
  link: { minHeight: MIN_TOUCH, justifyContent: "center", alignSelf: "flex-start", paddingHorizontal: space[4] },
});
