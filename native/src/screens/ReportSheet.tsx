import React from "react";
import { Linking, View } from "react-native";
import { useApp } from "../state/AppContext";
import { REPORT_EMAIL, REPORT_REASONS, buildReportMailto, type ReportReason } from "../core/report";
import { t } from "../data/copy";
import { GlassButton, GlassCard, GlassListRow, GlassSheet, GlassText, space } from "../components/glass";

/** Report this episode: pick a reason, then the user's mail app opens with a prefilled message. The app sends nothing itself. */
export function ReportSheet({ visible, episodeN, onClose }: { visible: boolean; episodeN: number; onClose: () => void }) {
  const { catalog, announce } = useApp();
  const fallback = t("report_fallback", { address: REPORT_EMAIL });
  const pick = (reason: ReportReason) => {
    const url = buildReportMailto({ email: REPORT_EMAIL, series: catalog?.series.id, episode: episodeN, reason });
    onClose();
    if (!url) { announce(fallback); return; }
    Linking.openURL(url).catch(() => announce(fallback));
  };
  return (
    <GlassSheet visible={visible} onClose={onClose} title={t("report_title")} maxHeightRatio={0.8}>
      <View testID="report-sheet" style={{ paddingBottom: space[2], gap: space[3] }}>
        <GlassText variant="footnote" muted>{t("report_intro")}</GlassText>
        <GlassCard tint="dark" blur={false} padding={space[1]}>
          {REPORT_REASONS.map((r) => (
            <View key={r} testID={`report-reason-${r}`}>
              <GlassListRow title={t("report_reason_" + r)} onPress={() => pick(r)} />
            </View>
          ))}
        </GlassCard>
        <GlassText variant="footnote" muted selectable>{fallback}</GlassText>
        <GlassButton testID="report-cancel" label={t("report_close")} variant="secondary" onPress={onClose} />
      </View>
    </GlassSheet>
  );
}
