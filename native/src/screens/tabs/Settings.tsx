import React from "react";
import { Text, View } from "react-native";
import { useApp } from "../../state/AppContext";
import { useReminderToggle } from "../../state/useReminder";
import { CAPTION_SIZES, type CaptionSize, type DeviceState } from "../../core/device";
import { setSetting } from "../../core/deviceActions";
import { allSeries } from "../../core/catalog";
import type { CatalogV3 } from "../../core/types";
import { t } from "../../data/copy";
import { ListRow, RadioGroup, SwitchRow, ToggleButton, type RadioOption } from "../../components/dc";
import { MAX_FONT_MULTIPLIER, type as typeScale } from "../../theme/glass";
import { c, font, r, sp } from "../../theme/tokens";
import { captionOptions, captionValue, speedText } from "../PlaybackSheet";
import { MePage } from "../Simple";
import { APP_LANGUAGES, showLanguageChoice } from "./Me";
import type { Dispatch } from "../Root";

// D-settings (spec 2.19 + Q9 Reminders section, W2-41). Plain tint cards only (a11yAudit: no blur on this static screen).
// Haptics and auto-hide controls are UI prefs with no row here (kept hidden, prefs.ts).

export const CAPTION_SIZE_KEYS: Record<CaptionSize, string> = { small: "size_small", medium: "size_medium", large: "size_large" };
export const captionSizeOptions = (): RadioOption[] => CAPTION_SIZES.map((v) => ({ value: v, label: t(CAPTION_SIZE_KEYS[v]) }));
/** Preview font size per caption size (independent of system text size, spec 2.19). */
export const CAPTION_PREVIEW_PX: Record<CaptionSize, number> = { small: 14, medium: 17, large: 21 };
/** The preview caption ("Eight years. Why hide, Jonah?"), or null while its copy key is missing (never a literal). */
export const captionPreview = (): string | null => {
  const s = t("settings_caption_preview");
  return s === "settings_caption_preview" ? null : s;
};
/** Visible value of the Caption language row: "Off" or the language name. */
export function captionLangText(settings: DeviceState["settings"]): string {
  const v = captionValue(settings);
  return captionOptions().find((o) => o.value === v)?.label ?? t("captions_off");
}
/** Picking a caption size (unknown values change nothing). Pure. */
export const applyCaptionSize = (s: DeviceState, v: string): DeviceState =>
  ((CAPTION_SIZES as readonly string[]).includes(v) ? setSetting(s, "captionSize", v as CaptionSize) : s);

export interface ReminderRow { key: string; seriesId: string; n: number; seriesTitle: string; episode: string }
/** One row per saved reminder, in saved order; reminders of series no longer in the catalog still show (by id) so they can be removed. */
export function reminderRows(state: DeviceState, catalog: CatalogV3 | null | undefined): ReminderRow[] {
  const titles = new Map(allSeries(catalog).map((s) => [s.id, s.title]));
  return state.reminders.map((rm) => ({
    key: `${rm.seriesId}:${rm.n}`, seriesId: rm.seriesId, n: rm.n,
    seriesTitle: titles.get(rm.seriesId) || rm.seriesId, episode: t("ep_short_n", { n: rm.n }),
  }));
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: sp[2] }}>
      <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityRole="header" style={[typeScale.tag, { color: c.textMuted, textTransform: "uppercase", marginTop: sp[2] }]}>{title}</Text>
      <View style={{ backgroundColor: c.surface, borderRadius: r.lg, overflow: "hidden", paddingVertical: 4 }}>{children}</View>
    </View>
  );
}
function Label({ children }: { children: string }) {
  return <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.text, { color: c.textMuted, paddingHorizontal: 16, paddingTop: sp[2] }]}>{children}</Text>;
}

/** One reminder: title + "EP n", and the same "Reminder set" toggle as the New tab; tapping it removes the reminder (the OS sync cancels it). */
function ReminderItem({ row }: { row: ReminderRow }) {
  const remind = useReminderToggle(row.seriesId, row.n);
  return (
    <View style={{ minHeight: 56, flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: sp[3], paddingHorizontal: 16, paddingVertical: sp[2] }}>
      <View style={{ flex: 1, minWidth: 140, gap: 2 }}>
        <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.textLg, { color: c.text }]}>{row.seriesTitle}</Text>
        <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.meta, { color: c.textMuted }]}>{row.episode}</Text>
      </View>
      <ToggleButton label={remind.label} accessibilityLabel={`${row.seriesTitle}, ${remind.a11yLabel}`} pressed={remind.on} onToggle={() => { void remind.toggle(); }} />
    </View>
  );
}

/**
 * Props kept for Root's adapter ({onBack}). `dispatch` is optional: the Caption language and Default speed rows open the
 * Playback sheet (C-speedcc) and are drawn only when the adapter passes it (Needs-manager: adapter change).
 */
export function Settings({ onBack, dispatch }: { onBack: () => void; dispatch?: Dispatch }) {
  const { state, store, fullCatalog } = useApp();
  const s = state.settings;
  const openPlayback = dispatch ? () => { dispatch({ type: "sheet", sheet: { kind: "playback" } }); } : null;
  const preview = captionPreview();
  const reminders = reminderRows(state, fullCatalog);
  return (
    <MePage title={t("settings_title")} onBack={onBack} testID="settings-scroll">
      <Section title={t("settings_captions_h")}>
        <SwitchRow testID="setting-captions" label={t("settings_show_captions")} value={s.captions} onValueChange={(v) => store.update((x) => setSetting(x, "captions", v))} />
        <Label>{t("settings_caption_size")}</Label>
        <RadioGroup accessibilityLabel={t("settings_caption_size")} options={captionSizeOptions()} value={s.captionSize} onChange={(v) => store.update((x) => applyCaptionSize(x, v))} />
        {preview ? (
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ margin: sp[3], padding: sp[3], borderRadius: r.md, backgroundColor: c.black, alignItems: "center" }}>
            <Text maxFontSizeMultiplier={1} style={{ fontFamily: font.bodySemi, fontSize: CAPTION_PREVIEW_PX[s.captionSize], color: c.onVideo, backgroundColor: c.scrimChip, paddingHorizontal: 6, textAlign: "center" }}>{preview}</Text>
          </View>
        ) : null}
        {openPlayback ? <ListRow label={t("settings_caption_lang")} meta={captionLangText(s)} onPress={openPlayback} /> : null}
      </Section>
      <Section title={t("settings_lang_h")}>
        {showLanguageChoice(APP_LANGUAGES) && openPlayback ? <ListRow label={t("settings_app_lang")} onPress={openPlayback} /> : null}
        <SwitchRow testID="setting-autoplay" label={t("settings_autoplay")} value={s.autoplayNext} onValueChange={(v) => store.update((x) => setSetting(x, "autoplayNext", v))} />
        {openPlayback ? <ListRow label={t("settings_default_speed")} meta={speedText(s.speed)} onPress={openPlayback} /> : null}
        <View accessible accessibilityLabel={`${t("settings_rm_title")}, ${t("settings_rm_line")}`} style={{ paddingHorizontal: 16, paddingVertical: sp[3], gap: 2 }}>
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.textLg, { color: c.text }]}>{t("settings_rm_title")}</Text>
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.meta, { color: c.textMuted }]}>{t("settings_rm_line")}</Text>
        </View>
      </Section>
      <Section title={t("me_reminders")}>
        {reminders.length ? reminders.map((row) => <ReminderItem key={row.key} row={row} />) : <Label>{t("me_reminders_none")}</Label>}
      </Section>
    </MePage>
  );
}
