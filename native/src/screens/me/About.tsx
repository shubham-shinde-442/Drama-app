import React from "react";
import { View } from "react-native";
import { t } from "../../data/copy";
import { AiChip } from "../../components/dc";
import { Body, Bullets, H2, MePage, TextLink } from "../Simple";
import type { Dispatch, ScreenProps } from "../Root";

// D-about (spec 2.20, W2-41).

export const ABOUT_RULE_KEYS = ["about_rule_people", "about_rule_chars", "about_rule_watermarks"] as const;
/** Reason preselected by the "Looks like a real person? Report it" link (spec 2.20 DEFAULT); id from core/report REPORT_REASONS. */
export const ABOUT_REPORT_REASON = "realperson";
export const openRealPersonReport = (dispatch: Dispatch): void => { dispatch({ type: "sheet", sheet: { kind: "report", reason: ABOUT_REPORT_REASON } }); };

export function About({ dispatch }: ScreenProps<"about">): React.ReactElement {
  return (
    <MePage title={t("about_title")} onBack={() => { dispatch({ type: "back" }); }} testID="about-scroll">
      <View style={{ alignSelf: "flex-start" }}><AiChip size="lg" /></View>
      <Body>{t("about_line")}</Body>
      <H2>{t("about_rules_h")}</H2>
      <Bullets items={ABOUT_RULE_KEYS.map((k) => t(k))} />
      <TextLink testID="about-report" label={t("about_report_link")} onPress={() => openRealPersonReport(dispatch)} />
    </MePage>
  );
}
