import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { GlassButton, GlassSheet, GlassText, space } from "../../components/glass";
import { ta } from "../../data/copyAuth";
import { Checkbox } from "./parts";

/** One-time 16+ confirmation for a NEW user, shown before the demo account is created. Assumption D-8/Q9 (16+), unverified. */
export function AgeSheet({ visible, busy, onConfirm, onCancel }: { visible: boolean; busy: boolean; onConfirm: () => void; onCancel: () => void }) {
  const [ok, setOk] = useState(false);
  const [error, setError] = useState<string | undefined>();
  useEffect(() => { if (visible) { setOk(false); setError(undefined); } }, [visible]);
  return (
    <GlassSheet visible={visible} onClose={onCancel} title={ta("age_title")} maxHeightRatio={0.92}>
      <View style={{ gap: space[3], paddingBottom: space[2] }}>
        <GlassText variant="body" muted>{ta("age_sub")}</GlassText>
        <Checkbox checked={ok} onChange={(v) => { setOk(v); if (v) setError(undefined); }} label={ta("age_label")} error={error ? ta(error) : undefined} />
        <GlassText variant="footnote" muted>{ta("age_note")}</GlassText>
        <GlassButton label={ta("age_continue")} loading={busy} onPress={() => { if (!ok) setError("err_age_required"); else onConfirm(); }} />
      </View>
    </GlassSheet>
  );
}
