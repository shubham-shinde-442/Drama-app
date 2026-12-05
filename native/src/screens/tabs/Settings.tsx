import React from "react";
import { Switch, View } from "react-native";
import { useApp } from "../../state/AppContext";
import { setSetting } from "../../core/deviceActions";
import { t } from "../../data/copy";
import { GlassButton, GlassCard, GlassText, haptic, space } from "../../components/glass";
import { Scaffold } from "./Scaffold";
import { useUiPrefs } from "./prefs";

export function Settings({ onBack }: { onBack: () => void }) {
  const { state, store } = useApp();
  const { prefs, setHaptics, setPref } = useUiPrefs();
  const set = (key: "captions" | "muted", v: boolean) => { haptic("selection"); store.update((s) => setSetting(s, key, v)); };

  return (
    <Scaffold title={t("settings_title_native")} testID="settings-scroll">
      <View style={{ alignSelf: "flex-start" }}>
        <GlassButton variant="ghost" label={t("settings_back")} onPress={onBack} testID="settings-back" />
      </View>
      <GlassText variant="title3" accessibilityRole="header" style={{ fontWeight: "700" }}>{t("settings_playback_heading")}</GlassText>
      <GlassCard tint="dark" blur={false} padding={space[1]}>
        <ToggleRow label={t("settings_captions")} value={state.settings.captions} onChange={(v) => set("captions", v)} testID="setting-captions" />
        <ToggleRow label={t("settings_muted")} value={state.settings.muted} onChange={(v) => set("muted", v)} testID="setting-muted" />
        <ToggleRow label={t("settings_autohide")} value={prefs.autoHideControls} onChange={(v) => setPref("autoHideControls", v)} testID="setting-autohide" />
        <ToggleRow label={t("settings_autoadvance")} value={prefs.autoAdvance} onChange={(v) => setPref("autoAdvance", v)} testID="setting-autoadvance" />
        <ToggleRow label={t("settings_haptics")} value={prefs.haptics} onChange={(v) => { setHaptics(v); haptic("selection", v); }} testID="setting-haptics" />
      </GlassCard>
      <GlassText variant="title3" accessibilityRole="header" style={{ fontWeight: "700" }}>{t("settings_about_heading")}</GlassText>
      <GlassCard tint="dark" blur={false}>
        <GlassText variant="subhead" muted>{t("settings_about_body")}</GlassText>
        <GlassText variant="subhead" muted style={{ marginTop: space[2] }}>{t("ai_footer")}</GlassText>
      </GlassCard>
    </Scaffold>
  );
}

/** Row with a native Switch. The state word (On/Off) is visible text, so the setting never relies on the switch colour alone. */
function ToggleRow({ label, value, onChange, testID }: { label: string; value: boolean; onChange: (v: boolean) => void; testID?: string }) {
  return (
    <View style={{ minHeight: 56, flexDirection: "row", alignItems: "center", gap: space[3], paddingVertical: space[2], paddingHorizontal: space[4] }}>
      <View style={{ flex: 1 }} accessible={false} importantForAccessibility="no-hide-descendants">
        <GlassText variant="headline">{label}</GlassText>
        <GlassText variant="footnote" muted>{value ? t("settings_on") : t("settings_off")}</GlassText>
      </View>
      <Switch testID={testID} value={value} onValueChange={onChange} accessibilityLabel={label} accessibilityRole="switch" />
    </View>
  );
}
