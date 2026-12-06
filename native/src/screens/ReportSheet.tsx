import React, { useState } from "react";
import { Linking, Pressable, Text, TextInput, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { useApp } from "../state/AppContext";
import { MAX_DETAILS_LENGTH, REPORT_EMAIL, REPORT_REASONS, buildReportMailto, type ReportReason } from "../core/report";
import { t } from "../data/copy";
import { DcSheet, RadioGroup, type RadioOption } from "../components/dc";
import { MAX_FONT_MULTIPLIER, MIN_TOUCH, type as typeScale } from "../theme/glass";
import { c, hit, r, sp } from "../theme/tokens";

// C-report (spec 2.14, W2-39). Decisions are the pure helpers below (tested in __tests__/reportSheet.test.ts).
// The app sends nothing itself: Send opens the user's mail app with a prefilled mailto: link.

/** Checked on open (spec 2.14: "Offensive or harmful content" is the default). */
export const DEFAULT_REASON: ReportReason = "offensive";
/** A preset reason from the nav params when it is a known id, else the default. */
export const initialReason = (preset?: unknown): ReportReason =>
  (REPORT_REASONS as readonly unknown[]).includes(preset) ? (preset as ReportReason) : DEFAULT_REASON;
/** A real episode number (1..9999), or null for a series-level report (Series detail / Me pass none or 0). */
export const reportEpisode = (n: unknown): number | null =>
  typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 9999 ? n : null;
/** Sheet title: "Report episode 2", or "Report a problem" without an episode. */
export const reportTitle = (n: unknown): string => {
  const ep = reportEpisode(n);
  return ep === null ? t("report_a_problem") : t("report_title_ep", { n: ep });
};
/** The five radios in on-screen order, labelled from copy. */
export const reasonOptions = (): RadioOption[] => REPORT_REASONS.map((id) => ({ value: id, label: t("report_reason_" + id) }));
/** Details go into the mail only when the viewer typed something (whitespace alone counts as nothing). */
export const typedDetails = (details: unknown): string | undefined =>
  typeof details === "string" && details.trim() ? details : undefined;
/** The mailto: URL for Send (series id, episode, reason, and the details only if typed), or null when it cannot be built. */
export function reportMailto(input: { seriesId?: string | null; n?: unknown; reason: unknown; details?: unknown }, email: string = REPORT_EMAIL): string | null {
  const ep = reportEpisode(input.n);
  const details = typedDetails(input.details);
  return buildReportMailto({
    email,
    seriesId: input.seriesId ?? undefined,
    ...(ep === null ? {} : { n: ep }),
    reason: input.reason,
    ...(details === undefined ? {} : { details }),
  });
}
/** Copy the report address; resolves to the toast text to show ("Address copied"), or the fallback line if copying failed. */
export async function copyReportAddress(setString: (s: string) => Promise<boolean> = Clipboard.setStringAsync, email: string = REPORT_EMAIL): Promise<string> {
  try {
    if (await setString(email)) return t("toast_address_copied");
  } catch { /* fall through */ }
  return t("report_fallback_line", { address: email });
}

const Label = ({ children }: { children: string }) => (
  <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.footnote, { color: c.textMuted }]}>{children}</Text>
);

/**
 * Report sheet. Props are what Root's ReportSheetAdapter and Player pass today (visible, episodeN, onClose);
 * `seriesId` / `reason` are optional extras (default: the scoped series, "offensive"). episodeN 0 = series-level report.
 */
export function ReportSheet({ visible, episodeN, onClose, seriesId, reason: preset }: {
  visible: boolean; episodeN: number; onClose: () => void; seriesId?: string | null; reason?: string;
}) {
  const { catalog, announce } = useApp();
  const [reason, setReason] = useState<ReportReason>(() => initialReason(preset));
  const [details, setDetails] = useState("");
  const fallback = t("report_fallback_line", { address: REPORT_EMAIL });
  const send = () => {
    const url = reportMailto({ seriesId: seriesId ?? catalog?.series.id, n: episodeN, reason, details });
    if (!url) { announce(fallback); return; }
    // Close only once the mail app opened; on failure the sheet stays so Copy is still there.
    Linking.openURL(url).then(onClose, () => announce(fallback));
  };
  const copy = () => { copyReportAddress().then((msg) => announce(msg)); };
  return (
    <DcSheet visible={visible} onClose={onClose} title={reportTitle(episodeN)} maxHeightRatio={0.9}>
      <View testID="report-sheet" style={{ gap: sp[3], paddingBottom: sp[2] }}>
        <View style={{ gap: sp[1] }}>
          <Label>{t("report_question")}</Label>
          <RadioGroup accessibilityLabel={t("report_question")} options={reasonOptions()} value={reason} onChange={(v) => setReason(initialReason(v))} />
        </View>
        <View style={{ gap: sp[1] }}>
          <Label>{t("report_details")}</Label>
          <TextInput
            testID="report-details"
            value={details}
            onChangeText={setDetails}
            accessibilityLabel={t("report_details")}
            multiline
            numberOfLines={2}
            maxLength={MAX_DETAILS_LENGTH}
            maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}
            placeholderTextColor={c.textMuted}
            style={[typeScale.text, { minHeight: 64, color: c.text, backgroundColor: c.bg, borderWidth: 1, borderColor: c.border, borderRadius: r.md, padding: 10, textAlignVertical: "top" }]}
          />
        </View>
        <Pressable testID="report-send" accessibilityRole="button" accessibilityLabel={t("report_send")} onPress={send}>
          {({ pressed }) => (
            <View style={{ minHeight: hit.btnLg, borderRadius: r.pill, alignItems: "center", justifyContent: "center", paddingHorizontal: sp[4], backgroundColor: pressed ? c.primaryPressed : c.primary }}>
              <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.headline, { color: c.onPrimary }]}>{t("report_send")}</Text>
            </View>
          )}
        </Pressable>
        <View style={{ padding: sp[3], borderWidth: 1, borderColor: c.border, borderRadius: r.md, flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Text selectable allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.footnote, { color: c.textMuted, flex: 1 }]}>{fallback}</Text>
          <Pressable testID="report-copy" accessibilityRole="button" accessibilityLabel={t("copy")} onPress={copy}>
            {({ pressed }) => (
              <View style={{ minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, paddingHorizontal: 14, borderRadius: r.md, borderWidth: 1, borderColor: c.border, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? c.disabledBg : c.surface2 }}>
                <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.text, { color: c.text }]}>{t("copy")}</Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>
    </DcSheet>
  );
}
