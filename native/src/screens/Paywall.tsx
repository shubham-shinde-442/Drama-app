import React, { useRef } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { useApp } from "../state/AppContext";
import { isPlayable } from "../core/entitlements";
import { t } from "../data/copy";
import { posterSource } from "../data/media";
import { GlassSheet, GlassSurface, GlassTag, GlassText, MIN_TOUCH, radius as R, space } from "../components/glass";

/**
 * Demo paywall as a GlassSheet. No money, no card, no account: buttons only change local entitlements.
 * PRICING: no price or coin amount is shown on purpose. Pricing is not decided yet (owner decision). When it is,
 * add the amount to the plan cards here, to paywall_*_desc / *_aria in copy.json, and keep the Demo tag until a real provider exists.
 */
export function Paywall({ n, onClose, onUnlocked, onLegal }: { n: number; onClose: () => void; onUnlocked: (kind: "week" | "coins") => void; onLegal: (k: "terms" | "privacy") => void }) {
  const { catalog } = useApp();
  const busy = useRef(false);
  const unlock = (k: "week" | "coins") => {
    if (busy.current) return; // 300 ms double-tap guard
    busy.current = true; setTimeout(() => { busy.current = false; }, 300);
    onUnlocked(k);
  };
  const ep = catalog.episodes.find((e) => e.n === n);
  const total = catalog.episodes.filter(isPlayable).length;
  const poster = posterSource(ep?.poster);
  const context = t("paywall_context", { n, m: total });
  return (
    <GlassSheet visible onClose={onClose} title={t("paywall_title")} maxHeightRatio={0.92}>
      <View testID="paywall-sheet" style={{ gap: space[3], paddingBottom: space[2] }}>
        {/* hook: the locked episode's poster, blurred, behind its context line and title */}
        <View style={styles.hero} accessible accessibilityLabel={`${context}. ${ep?.title ?? ""}. ${t("paywall_unlock_line", { n })}`}>
          {poster ? <Image source={poster} blurRadius={6} accessible={false} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.62)" }]} />
          <View style={{ padding: space[4], gap: space[1] }}>
            <GlassText variant="caption" color="#ffffff" style={{ fontWeight: "700" }}>{context}</GlassText>
            <GlassText variant="title2" color="#ffffff">{ep?.title ?? ""}</GlassText>
            <GlassText variant="subhead" color="#ffffff">{t("paywall_unlock_line", { n })}</GlassText>
            <GlassTag kind="locked" style={{ marginTop: space[1] }} />
          </View>
        </View>
        <GlassText variant="caption" muted>{t("ai_badge_series")}</GlassText>
        <GlassText>{t("paywall_body")}</GlassText>

        <View accessible accessibilityRole="alert" testID="paywall-demo">
          <GlassSurface tint="light" radius={R.md} elevation={0} contentStyle={{ padding: space[3] }}>
            <GlassText variant="subhead" style={{ fontWeight: "700" }}>{t("paywall_demo_line")}</GlassText>
          </GlassSurface>
        </View>

        <PlanCard testID="plan-week" title={t("paywall_week_title")} desc={t("paywall_week_desc")} label={t("paywall_week_button_aria")} onPress={() => unlock("week")} />
        <PlanCard testID="plan-coins" title={t("paywall_coins_title")} desc={t("paywall_coins_desc", { n })} label={t("paywall_coins_button_aria", { n })} onPress={() => unlock("coins")} />

        {/* same size and shape as the plan cards: a fair way out */}
        <Pressable testID="paywall-later" accessibilityRole="button" accessibilityLabel={t("paywall_close")} onPress={onClose}
          style={({ pressed }) => [styles.later, pressed && { backgroundColor: "rgba(255,255,255,0.14)" }]}>
          <GlassText variant="headline">{t("paywall_close")}</GlassText>
        </Pressable>

        <View style={styles.links} accessibilityLabel={t("paywall_legal_aria")}>
          <LegalLink label={t("paywall_terms_link")} onPress={() => onLegal("terms")} />
          <LegalLink label={t("paywall_privacy_link")} onPress={() => onLegal("privacy")} />
        </View>
        <GlassText variant="caption" muted>{catalog.series.aiLabel}</GlassText>
      </View>
    </GlassSheet>
  );
}

function PlanCard({ title, desc, label, onPress, testID }: { title: string; desc: string; label: string; onPress: () => void; testID: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [{ borderRadius: R.lg, opacity: pressed ? 0.85 : 1 }]}>
      <GlassSurface tint="dark" radius={R.lg} elevation={1} contentStyle={styles.plan}>
        <View style={{ flex: 1, gap: 2 }}>
          <GlassText variant="headline">{title}</GlassText>
          <GlassText variant="subhead" muted>{desc}</GlassText>
        </View>
        <GlassTag kind="demo" />
      </GlassSurface>
    </Pressable>
  );
}

function LegalLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress} style={{ minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, justifyContent: "center", paddingRight: space[5] }}>
      <GlassText variant="subhead" style={{ textDecorationLine: "underline" }}>{label}</GlassText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: R.lg, overflow: "hidden", backgroundColor: "#1e1e26" },
  plan: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: space[3], padding: space[4], flexWrap: "wrap" },
  later: { minHeight: 64, borderRadius: R.lg, borderWidth: 1, borderColor: "rgba(255,255,255,0.45)", alignItems: "center", justifyContent: "center", paddingHorizontal: space[4] },
  links: { flexDirection: "row", flexWrap: "wrap" },
});
