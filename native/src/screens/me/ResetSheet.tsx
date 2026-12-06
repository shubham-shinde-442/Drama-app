import React, { useState } from "react";
import { Text, View } from "react-native";
import { useApp } from "../../state/AppContext";
import type { DeviceState } from "../../core/device";
import { resetDevice } from "../../core/deviceActions";
import { t } from "../../data/copy";
import { DcSheet } from "../../components/dc";
import { MAX_FONT_MULTIPLIER, type as typeScale } from "../../theme/glass";
import { c, sp } from "../../theme/tokens";
import { CheckRow, PillButton } from "../Simple";
import type { SheetProps } from "../Root";

// D-reset (spec 2.23, W2-41). Scheduled reminder notifications: resetDevice empties state.reminders, and useReminderSync
// (mounted once in Root) reconciles on every state.reminders change, so services/reminders.reconcile cancels them.

/** Toast after a reset: "Progress reset." or, ticked, "Progress, likes and My List cleared." (existing keys). */
export const resetToastKey = (alsoLikesAndList: boolean): string => (alsoLikesAndList ? "home_reset_done_all" : "home_reset_done_free");
/** The reset itself (firstRunDone kept, so first run does not come back). Pure. */
export const applyReset = (s: DeviceState, alsoLikesAndList: boolean): DeviceState => resetDevice(s, { alsoLikesAndList });

export function ResetSheet({ dispatch }: SheetProps<"reset">): React.ReactElement {
  const { store, announce } = useApp();
  const [also, setAlso] = useState(false); // OFF by default
  const close = () => { dispatch({ type: "sheet", sheet: null }); };
  const reset = () => {
    store.update((s) => applyReset(s, also));
    close();
    announce(t(resetToastKey(also)));
  };
  return (
    <DcSheet visible onClose={close} title={t("reset_title")}>
      <View testID="reset-sheet" style={{ gap: sp[3], paddingBottom: sp[4] }}>
        <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.text, { color: c.text }]}>{t("reset_line")}</Text>
        <CheckRow testID="reset-also-clear" label={t("reset_also_clear")} checked={also} onToggle={() => setAlso((v) => !v)} />
        <PillButton testID="reset-confirm" variant="destructive" label={t("reset_confirm")} onPress={reset} />
        <PillButton testID="reset-cancel" variant="text" label={t("reset_cancel")} onPress={close} />
      </View>
    </DcSheet>
  );
}
