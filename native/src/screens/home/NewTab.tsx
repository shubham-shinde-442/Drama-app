// Home > New (W2-31 N-NEW, spec 2.5, board New.dc.html): "Coming soon" (one card per unreleased episode, with a
// Remind-me toggle) then "New releases" (released episodes, newest first, "New" tag by the 30-day rule).
// Decisions live in the pure helpers below (tested in __tests__/newTab.test.ts without a renderer).
import React, { useEffect, useRef, useState } from "react";
import { Image, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useApp } from "../../state/AppContext";
import { useReminderToggle } from "../../state/useReminder";
import { comingSoon, newReleases, type ReleaseItem, type SoonRow } from "../../core/home";
import { t } from "../../data/copy";
import { AiChip, Tag, ToggleButton, focusRingOverlay, posterCardWidth, posterName, pressScale, shelfColumns, type CornerTag } from "../../components/dc";
import { useGlassA11y } from "../../components/glass/a11y";
import { MAX_FONT_MULTIPLIER, type as typeScale } from "../../theme/glass";
import { appMaxWidth, c, r, sp } from "../../theme/tokens";
import type { CatalogV3 } from "../../core/types";
import type { HomeSubProps } from "./HomeTab";

// ---------- pure helpers ----------

export interface NewSections { soon: SoonRow[]; releases: ReleaseItem[]; empty: boolean }
/** Both sections from the full catalog; a section with no rows is hidden; both empty -> `empty` ("No series yet."). */
export function newSections(catalog: CatalogV3 | null | undefined, now: number): NewSections {
  const soon = comingSoon(catalog, now), releases = newReleases(catalog, now);
  return { soon, releases, empty: !soon.length && !releases.length };
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
/**
 * Short release date ("Dec 12", plus the year when it is not the year of `now`). A date-only value is a UTC day, so it is
 * formatted in UTC (never shifts a day); a date-time is shown in the device's zone. Invalid or missing -> null.
 */
export function formatReleaseDate(releaseDate: string | null | undefined, now: number, locale?: string): string | null {
  if (typeof releaseDate !== "string") return null;
  const at = Date.parse(releaseDate);
  if (!Number.isFinite(at)) return null;
  const timeZone = DATE_ONLY.test(releaseDate) ? "UTC" : undefined;
  const yearOf = (ms: number) => new Intl.DateTimeFormat("en", { year: "numeric", timeZone }).format(ms);
  const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", timeZone };
  if (yearOf(at) !== yearOf(now)) opts.year = "numeric";
  try { return new Intl.DateTimeFormat(locale, opts).format(at); } catch { return null; }
}
/** Date line of a coming-soon card: the formatted date, or "Date to be announced". */
export const soonDateText = (row: Pick<SoonRow, "releaseDate">, now: number, locale?: string): string =>
  formatReleaseDate(row.releaseDate, now, locale) ?? t("new_date_tba");
/** "EP 3 · The Key", or "EP 3" when the episode has no title. */
export const episodeShort = (n: number, title: string | null | undefined): string =>
  title ? t("ep_short", { n, title }) : t("ep_short_n", { n });
/** Corner tag of a release card: "New" only by the 30-day rule (isNew from the selector), else none. */
export const releaseTag = (item: Pick<ReleaseItem, "isNew">): CornerTag | null => (item.isNew ? "new" : null);
/** Spoken name of a release card: "EP 3 · The Key, ROOM 12" (+ ", New"). */
export const releaseName = (item: ReleaseItem): string =>
  posterName(`${episodeShort(item.n, item.title)}, ${item.seriesTitle}`, releaseTag(item));
/** Spoken text of a coming-soon card body: "ROOM 12, EP 4, Coming soon, <date | Date to be announced>". */
export const soonName = (row: SoonRow, now: number, locale?: string): string =>
  [row.seriesTitle, t("ep_short_n", { n: row.n }), t("new_coming_soon"), soonDateText(row, now, locale)].join(", ");
/** Stable React key for one episode. */
export const episodeKey = (x: { seriesId: string; n: number }): string => `${x.seriesId}:${x.n}`;
/** Cards per row and card width for the grid: the shelf rules (3 phone, 4 tablet, 2 at AX3); phone content capped at appMaxWidth. */
export function gridLayout(width: number, fontScale: number, phone: boolean): { cols: number; cardWidth: number } {
  const w = phone ? Math.min(width, appMaxWidth) : width;
  const cols = shelfColumns(w, fontScale);
  return { cols, cardWidth: posterCardWidth(w, cols) };
}

// ---------- components ----------

function SectionHeading({ label }: { label: string }) {
  return <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.section, { color: c.text }]}>{label}</Text>;
}

function SoonCard({ row, width, now }: { row: SoonRow; width: number; now: number }) {
  const remind = useReminderToggle(row.seriesId, row.n);
  const dated = formatReleaseDate(row.releaseDate, now) !== null;
  return (
    <View style={{ width, gap: 6 }}>
      <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} importantForAccessibility="no" accessibilityElementsHidden style={[typeScale.meta, { color: dated ? c.soon : c.textMuted }]}>{soonDateText(row, now)}</Text>
      <View accessible accessibilityLabel={soonName(row, now)} style={{ width: "100%", aspectRatio: 2 / 3, borderRadius: r.md, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, alignItems: "center", justifyContent: "center", gap: 4, padding: sp[1] }}>
        <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} numberOfLines={2} style={[typeScale.meta, { color: c.textMuted, textAlign: "center" }]}>{row.seriesTitle}</Text>
        <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.title, { color: c.text }]}>{t("ep_short_n", { n: row.n })}</Text>
        <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.meta, { color: c.textMuted }]}>{t("new_coming_soon")}</Text>
      </View>
      <ToggleButton
        label={remind.label}
        accessibilityLabel={remind.a11yLabel}
        pressed={remind.on}
        onToggle={() => { remind.toggle().catch((e) => console.error("newTab.remind:", e)); }}
      />
    </View>
  );
}

function ReleaseCard({ item, width, onPress }: { item: ReleaseItem; width: number; onPress: () => void }) {
  const { reduceMotion } = useGlassA11y();
  const [focused, setFocused] = useState(false);
  const tag = releaseTag(item);
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={releaseName(item)} onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={{ width }}>
      {({ pressed }) => (
        <View style={{ gap: 6 }}>
          <View style={{ transform: [{ scale: pressScale(pressed, reduceMotion) }] }}>
            <View style={{ width: "100%", aspectRatio: 2 / 3, borderRadius: r.md, overflow: "hidden", backgroundColor: pressed ? c.surface2 : c.surface }}>
              {item.poster ? <Image source={{ uri: item.poster }} accessible={false} resizeMode="cover" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: pressed ? 0.8 : 1 }} /> : null}
              {tag ? <View style={{ position: "absolute", top: 6, left: 6 }}><Tag kind={tag} /></View> : null}
              <View style={{ position: "absolute", left: 6, bottom: 6 }}><AiChip size="sm" /></View>
            </View>
            {focused ? <View pointerEvents="none" style={focusRingOverlay(r.md)} /> : null}
          </View>
          <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} numberOfLines={2} style={[typeScale.text, { color: c.text }]}>{episodeShort(item.n, item.title)}</Text>
          <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} numberOfLines={1} style={[typeScale.meta, { color: c.textMuted, marginTop: -4 }]}>{item.seriesTitle}</Text>
        </View>
      )}
    </Pressable>
  );
}

/** Home > New. Re-tapping Home (scrollTop bump) scrolls to the top (no animation under Reduce Motion). */
export function NewTab({ dispatch, scrollTop }: HomeSubProps): React.ReactElement | null {
  const { fullCatalog, now, layout } = useApp();
  const { reduceMotion } = useGlassA11y();
  const { width, fontScale } = useWindowDimensions();
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => { if (scrollTop) scroller.current?.scrollTo({ y: 0, animated: !reduceMotion }); }, [scrollTop]); // eslint-disable-line react-hooks/exhaustive-deps
  const at = now();
  const { soon, releases, empty } = newSections(fullCatalog, at);
  const { cardWidth } = gridLayout(width, fontScale, layout === "phone");
  const grid = { flexDirection: "row", flexWrap: "wrap", gap: 10 } as const;
  return (
    <ScrollView ref={scroller} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: sp[4], paddingBottom: sp[8], gap: sp[6], width: "100%", maxWidth: layout === "phone" ? appMaxWidth : undefined, alignSelf: "center" }}>
      {empty ? <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.textLg, { color: c.textMuted }]}>{t("home_empty_series")}</Text> : null}
      {soon.length ? (
        <View style={{ gap: sp[3] }}>
          <SectionHeading label={t("new_coming_soon")} />
          <View style={grid}>{soon.map((row) => <SoonCard key={episodeKey(row)} row={row} width={cardWidth} now={at} />)}</View>
        </View>
      ) : null}
      {releases.length ? (
        <View style={{ gap: sp[3] }}>
          <SectionHeading label={t("shelf_new_releases")} />
          <View style={grid}>{releases.map((item) => (
            <ReleaseCard key={episodeKey(item)} item={item} width={cardWidth} onPress={() => dispatch({ type: "open", seriesId: item.seriesId, n: item.n })} />
          ))}</View>
        </View>
      ) : null}
    </ScrollView>
  );
}
