import React, { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import appJson from "../../../app.json";
import { useApp } from "../../state/AppContext";
import type { DeviceState } from "../../core/device";
import { t } from "../../data/copy";
import { PAGE_GUTTER, focusRingOverlay } from "../../components/dc/logic";
import { GlassIcon } from "../../components/glass/GlassIcon";
import { LogoLockup } from "../../components/brand/Logo";
import { MAX_FONT_MULTIPLIER, type as typeScale } from "../../theme/glass";
import { appMaxWidth, c, hit, r, sp } from "../../theme/tokens";
import { languageName, speedText } from "../PlaybackSheet";
import { tabBarSpace, useScrollTop } from "../home/Categories";
import type { Dispatch, ScreenProps } from "../Root";

// Me tab (spec 2.18, W2-41). Decisions are the pure helpers below (tested in __tests__/me.test.ts).

/** App languages with strings today. The Language rows (Me, Settings, first run) show only when there is more than one (spec 3.3). */
export const APP_LANGUAGES: readonly string[] = ["en"];
export const showLanguageChoice = (langs: readonly string[] = APP_LANGUAGES): boolean => langs.length > 1;
/** Build version from app.json (expo.version); null when missing. */
export const APP_VERSION: string | null = (appJson as { expo?: { version?: string } }).expo?.version || null;

export const onOffText = (on: boolean): string => t(on ? "value_on" : "value_off");
export const remindersText = (count: number): string => (count > 0 ? t("me_reminders_count", { n: count }) : t("me_reminders_none"));
/**
 * Footer line: "Version 1.0.0 · Suggested for ages 16+". Missing version -> only the age part (spec 3.3), which needs its
 * own key `me_age` (not in copy yet) -> hidden (null) until it lands.
 */
export function footerText(version: string | null | undefined): string | null {
  if (version) return t("me_footer", { v: version });
  const age = t("me_age");
  return age === "me_age" ? null : age;
}

export type MeAction = { type: "push"; screen: "settings" | "about" | "terms" | "privacy" } | { type: "sheet"; sheet: "report" | "reset" };
export interface MeRow { id: string; label: string; value?: string; action: MeAction; destructive?: boolean }
/** The Preferences list: values match the saved settings. Captions / speed / language / reminders all open D-settings (Q9 DEFAULT). */
export function preferenceRows(state: DeviceState, langs: readonly string[] = APP_LANGUAGES): MeRow[] {
  const go: MeAction = { type: "push", screen: "settings" };
  const rows: MeRow[] = [
    { id: "captions", label: t("me_captions"), value: onOffText(state.settings.captions), action: go },
    { id: "speed", label: t("me_speed"), value: speedText(state.settings.speed), action: go },
  ];
  if (showLanguageChoice(langs)) rows.push({ id: "language", label: t("me_language"), value: languageName(state.settings.captionLang) ?? "", action: go });
  rows.push({ id: "reminders", label: t("me_reminders"), value: remindersText(state.reminders.length), action: go });
  return rows;
}
/** The About list. Terms and Privacy are two links in one row (spec 2.18 DEFAULT), so they are returned separately. */
export function aboutRows(): { aboutAi: MeRow; terms: MeRow; privacy: MeRow; report: MeRow; reset: MeRow } {
  return {
    aboutAi: { id: "about", label: t("me_about_ai"), action: { type: "push", screen: "about" } },
    terms: { id: "terms", label: t("me_terms"), action: { type: "push", screen: "terms" } },
    privacy: { id: "privacy", label: t("me_privacy"), action: { type: "push", screen: "privacy" } },
    report: { id: "report", label: t("me_report"), action: { type: "sheet", sheet: "report" } },
    reset: { id: "reset", label: t("me_reset"), action: { type: "sheet", sheet: "reset" }, destructive: true },
  };
}
/** Spoken name of a row: visible text + value ("Captions, On"). */
export const rowName = (row: Pick<MeRow, "label" | "value">): string => (row.value ? `${row.label}, ${row.value}` : row.label);
export function runMeAction(dispatch: Dispatch, a: MeAction): void {
  if (a.type === "push") dispatch({ type: "push", screen: { name: a.screen } });
  else dispatch({ type: "sheet", sheet: { kind: a.sheet } });
}

function Row({ row, onPress, last, compact }: { row: MeRow; onPress: () => void; last?: boolean; compact?: boolean }) {
  const [focused, setFocused] = useState(false);
  const isLink = row.action.type === "push";
  return (
    <Pressable testID={`me-${row.id}`} accessibilityRole={isLink ? "link" : "button"} accessibilityLabel={rowName(row)} onPress={onPress}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={compact ? { flexGrow: 1, flexBasis: 0 } : undefined}>
      {({ pressed }) => (
        <View style={{ minHeight: hit.row, paddingHorizontal: 14, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: sp[3], backgroundColor: pressed ? c.surface2 : "transparent", borderBottomWidth: last ? 0 : 1, borderBottomColor: c.divider }}>
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.textLg, { flex: 1, color: row.destructive ? c.accent : c.text }]}>{row.label}</Text>
          {row.value ? <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.meta, { color: c.textMuted }]}>{row.value}</Text> : null}
          {isLink ? <GlassIcon name="chevronRight" size={18} color={c.textMuted} /> : null}
          {focused ? <View pointerEvents="none" style={focusRingOverlay(0)} /> : null}
        </View>
      )}
    </Pressable>
  );
}
const card = { backgroundColor: c.surface, borderRadius: r.lg, overflow: "hidden" as const };

/** Me tab root: guest card, Preferences, About (+ Report, Reset), footer. No account, wallet or money rows. */
export function Me({ dispatch, scrollTop }: ScreenProps<"root">): React.ReactElement {
  const { state, layout } = useApp();
  const insets = useSafeAreaInsets();
  const ref = useScrollTop(scrollTop);
  const prefs = preferenceRows(state);
  const about = aboutRows();
  const run = (row: MeRow) => () => runMeAction(dispatch, row.action);
  const footer = footerText(APP_VERSION);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView ref={ref} testID="me-scroll" contentContainerStyle={{ paddingTop: insets.top + sp[2], paddingHorizontal: PAGE_GUTTER, paddingBottom: tabBarSpace(insets.bottom), gap: sp[3], width: "100%", maxWidth: layout === "phone" ? appMaxWidth : undefined, alignSelf: "center" }}>
        <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityRole="header" style={[typeScale.title, { color: c.text, minHeight: 44 }]}>{t("me_title")}</Text>
        <View style={[card, { flexDirection: "row", alignItems: "center", gap: sp[3], padding: sp[3] }]}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ minWidth: 48, minHeight: 48, borderRadius: r.pill, backgroundColor: c.surface2, borderWidth: 1, borderColor: c.border, alignItems: "center", justifyContent: "center" }}>
            <GlassIcon name="profile" size={24} color={c.textMuted} />
          </View>
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.headline, { flex: 1, color: c.text }]}>{t("me_guest")}</Text>
        </View>
        <View accessibilityRole="list" accessibilityLabel={t("me_prefs_aria")} style={card}>
          {prefs.map((row, i) => <Row key={row.id} row={row} onPress={run(row)} last={i === prefs.length - 1} />)}
        </View>
        <View accessibilityRole="list" accessibilityLabel={t("me_about_aria")} style={card}>
          <Row row={about.aboutAi} onPress={run(about.aboutAi)} />
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            <Row row={about.terms} onPress={run(about.terms)} compact />
            <Row row={about.privacy} onPress={run(about.privacy)} compact />
          </View>
          <Row row={about.report} onPress={run(about.report)} />
          <Row row={about.reset} onPress={run(about.reset)} last />
        </View>
        <View style={{ alignItems: "center", gap: 6, paddingTop: sp[1] }}>
          <LogoLockup size={24} />
          {footer ? <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.meta, { color: c.textMuted, textAlign: "center" }]}>{footer}</Text> : null}
        </View>
      </ScrollView>
    </View>
  );
}
