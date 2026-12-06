import React, { useState } from "react";
import { Text, View } from "react-native";
import { useApp } from "../../state/AppContext";
import type { DeviceState } from "../../core/device";
import { completeFirstRun } from "../../core/deviceActions";
import { t } from "../../data/copy";
import { DcSheet, RadioGroup, SwitchRow, type RadioOption } from "../../components/dc";
import { MAX_FONT_MULTIPLIER, type as typeScale } from "../../theme/glass";
import { c, sp } from "../../theme/tokens";
import { languageName } from "../PlaybackSheet";
import { PillButton } from "../Simple";
import { APP_LANGUAGES, showLanguageChoice } from "../tabs/Me";
import type { SheetProps } from "../Root";

// A-firstrun (spec 2.2, W2-41). Root opens it once on first launch (sheet "firstrun"). Never asks for permissions, email or sign-up.

/** Language options with a name in copy (so "[LANGUAGE 2]" never shows); the group is drawn only when there are 2+. */
export const firstRunLanguages = (langs: readonly string[] = APP_LANGUAGES): RadioOption[] =>
  langs.flatMap((l) => { const name = languageName(l); return name ? [{ value: l, label: name }] : []; });
/** Start watching: saves captions + language and sets firstRunDone. Pure. */
export const firstRunStart = (s: DeviceState, choice: { captions: boolean; captionLang: string }): DeviceState =>
  completeFirstRun(s, { captions: choice.captions, captionLang: choice.captionLang });
/** Skip, Close, swipe down or scrim: sets firstRunDone only (captions stay as they are, on by default). Pure. */
export const firstRunSkip = (s: DeviceState): DeviceState => completeFirstRun(s);

export function FirstRunSheet({ dispatch }: SheetProps<"firstrun">): React.ReactElement {
  const { state, store } = useApp();
  const [captions, setCaptions] = useState(state.settings.captions);
  const [lang, setLang] = useState(state.settings.captionLang);
  const langs = firstRunLanguages();
  const close = () => { dispatch({ type: "sheet", sheet: null }); };
  const skip = () => { store.update(firstRunSkip); close(); };
  const start = () => { store.update((s) => firstRunStart(s, { captions, captionLang: lang })); close(); };
  return (
    <DcSheet visible onClose={skip} title={t("firstrun_title")}>
      <View testID="firstrun-sheet" style={{ gap: sp[3], paddingBottom: sp[4] }}>
        <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.text, { color: c.textMuted }]}>{t("firstrun_line")}</Text>
        {showLanguageChoice(langs.map((o) => o.value)) ? (
          <View style={{ gap: 4 }}>
            <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityRole="header" style={[typeScale.tag, { color: c.textMuted, textTransform: "uppercase" }]}>{t("firstrun_language")}</Text>
            <RadioGroup accessibilityLabel={t("firstrun_language")} options={langs} value={lang} onChange={setLang} />
          </View>
        ) : null}
        <SwitchRow testID="firstrun-captions" label={t("firstrun_captions")} value={captions} onValueChange={setCaptions} />
        <PillButton testID="firstrun-start" label={t("firstrun_start")} onPress={start} />
        <PillButton testID="firstrun-skip" variant="text" label={t("firstrun_skip")} onPress={skip} />
      </View>
    </DcSheet>
  );
}
