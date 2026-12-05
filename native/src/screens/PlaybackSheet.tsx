import React from "react";
import { Text, View } from "react-native";
import { useApp } from "../state/AppContext";
import { SPEEDS, type DeviceSettings, type DeviceState } from "../core/device";
import { setSetting } from "../core/deviceActions";
import { t } from "../data/copy";
import { DcSheet, RadioGroup, type RadioOption } from "../components/dc";
import { MAX_FONT_MULTIPLIER, type as typeScale } from "../theme/glass";
import { c } from "../theme/tokens";
import type { SheetProps } from "./Root";

// C-speedcc (spec 2.16, W2-38). Decisions are the pure helpers below (tested in __tests__/episodesSheet.test.ts).

/** Caption languages that have captions today (every episode ships one English .vtt). Spec 3.3: draw a language only when it exists. */
export const CAPTION_LANGUAGES: readonly string[] = ["en"];
/** The "Off" choice of the Captions group. */
export const CAPTIONS_OFF = "off";

/** Copy text for `key`, or `fallback` while the key is not in copy.json yet (t() returns the key itself then). */
const copyOr = (key: string, vars: Record<string, string | number>, fallback: string): string => {
  const s = t(key, vars);
  return s === key ? fallback : s;
};
/** "1.0", "0.75", "1.25", "1.5" (the boards print whole speeds with one decimal). */
export const speedNumber = (v: number): string => (Number.isInteger(v) ? v.toFixed(1) : String(v));
/** Visible speed text "1.0x" (copy key speed_value "{speed}x"; plain number until the key lands). */
export const speedText = (v: number): string => copyOr("speed_value", { speed: speedNumber(v) }, speedNumber(v));
/** Language name "English" (copy key lang_<code>), or null while the key is missing. */
export const languageName = (code: string): string | null => copyOr(`lang_${code}`, {}, "") || null;
/** Caption languages that can be drawn: captions exist AND the name is in copy (same rule as web playback.js), so "[LANGUAGE 2]" never shows. */
export const captionLanguages = (langs: readonly string[] = CAPTION_LANGUAGES): string[] => langs.filter((l) => languageName(l) !== null);

export const speedOptions = (): RadioOption[] => SPEEDS.map((v) => ({ value: String(v), label: speedText(v) }));
/** "Off" + one option per caption language that exists. */
export const captionOptions = (langs: readonly string[] = captionLanguages()): RadioOption[] =>
  [{ value: CAPTIONS_OFF, label: t("captions_off") }, ...langs.map((l) => ({ value: l, label: languageName(l) ?? l }))];

/** Checked caption option: "off" when captions are off; else the saved language, or the first available one when it has no captions. */
export function captionValue(settings: Pick<DeviceSettings, "captions" | "captionLang">, langs: readonly string[] = captionLanguages()): string | null {
  if (!settings.captions) return CAPTIONS_OFF;
  return langs.includes(settings.captionLang) ? settings.captionLang : langs[0] ?? CAPTIONS_OFF;
}
/** Picking a caption option: "off" turns captions off (language kept); a language turns captions on and saves it. Pure. */
export function applyCaptionChoice(s: DeviceState, value: string): DeviceState {
  if (value === CAPTIONS_OFF) return setSetting(s, "captions", false);
  return setSetting(setSetting(s, "captions", true), "captionLang", value);
}
/** Picking a speed ("0.75" … "1.5"): saved as the default; unknown values change nothing. Pure. */
export function applySpeedChoice(s: DeviceState, value: string): DeviceState {
  const v = SPEEDS.find((x) => String(x) === value);
  return v === undefined ? s : setSetting(s, "speed", v);
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 4 }}>
      <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityRole="header" style={[typeScale.tag, { color: c.textMuted, textTransform: "uppercase" }]}>{title}</Text>
      {children}
    </View>
  );
}

/** Speed and caption language. Choices apply at once and are saved as the default (settings.speed / captions / captionLang). */
export function PlaybackSheet({ dispatch }: SheetProps<"playback">): React.ReactElement {
  const { state, store } = useApp();
  const close = () => { dispatch({ type: "sheet", sheet: null }); };
  return (
    <DcSheet visible onClose={close} title={t("playback_title")}>
      <View testID="playback-sheet" style={{ gap: 16, paddingBottom: 16 }}>
        <Group title={t("playback_speed")}>
          <RadioGroup accessibilityLabel={t("playback_speed")} options={speedOptions()} value={String(state.settings.speed)}
            onChange={(v) => store.update((s) => applySpeedChoice(s, v))} />
        </Group>
        <Group title={t("playback_captions")}>
          <RadioGroup accessibilityLabel={t("playback_captions")} options={captionOptions()} value={captionValue(state.settings)}
            onChange={(v) => store.update((s) => applyCaptionChoice(s, v))} />
        </Group>
      </View>
    </DcSheet>
  );
}
