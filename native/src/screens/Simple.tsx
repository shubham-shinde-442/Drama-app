import React, { useEffect, useRef } from "react";
import { AccessibilityInfo, findNodeHandle, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { t, tm } from "../data/copy";
import { useApp } from "../state/AppContext";
import { monetizationOf } from "../core/entitlements";
import { tn } from "./tabs/logic";
import { GlassButton, GlassSurface, GlassText, LIQUID, radius as R, space } from "../components/glass";
import { appMaxWidth } from "../theme/tokens";

function useFocusOnMount() {
  const ref = useRef<any>(null);
  useEffect(() => {
    const id = setTimeout(() => { const h = ref.current ? findNodeHandle(ref.current) : null; if (h) AccessibilityInfo.setAccessibilityFocus(h); }, 350);
    return () => clearTimeout(id);
  }, []);
  return ref;
}

/** Glass panel on the app background; scrolls at large Dynamic Type. */
function Panel({ children }: { children: React.ReactNode }) {
  return (
    <GlassSurface tint="dark" radius={R.xl} elevation={2} blur={!LIQUID} style={styles.col} contentStyle={{ padding: space[5], gap: space[4] }}>
      {children}
    </GlassSurface>
  );
}

export function Legal({ kind, onBack }: { kind: "terms" | "privacy"; onBack: () => void }) {
  const ref = useFocusOnMount();
  const mode = monetizationOf(useApp().catalog);
  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.pad}>
        <Panel>
          <GlassSurface tint="light" radius={R.md} elevation={0} accessible accessibilityRole="alert" contentStyle={{ padding: space[3] }}>
            <GlassText variant="subhead" style={{ fontWeight: "700" }}>{t("legal_placeholder_banner")}</GlassText>
          </GlassSurface>
          <View ref={ref} collapsable={false} accessible accessibilityRole="header"><GlassText variant="title2">{t(kind + "_title")}</GlassText></View>
          <GlassText>{tn(kind + "_body", mode)}</GlassText>
          <GlassText variant="headline" accessibilityRole="header">{t(kind + "_owner_todo_title")}</GlassText>
          <GlassText>{tm(kind + "_owner_todo", mode)}</GlassText>
          <GlassButton label={t("legal_back_native")} variant="secondary" icon="chevronLeft" onPress={onBack} />
        </Panel>
      </ScrollView>
    </SafeAreaView>
  );
}

export function EndScreen({ onAgain, onHome }: { onAgain: () => void; onHome: () => void }) {
  const ref = useFocusOnMount();
  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={[styles.pad, { flexGrow: 1, justifyContent: "center" }]}>
        <Panel>
          <View ref={ref} collapsable={false} accessible accessibilityRole="header"><GlassText variant="title1">{t("end_title")}</GlassText></View>
          <GlassText>{t("end_body")}</GlassText>
          <GlassText variant="caption" muted>{t("end_ai_line")}</GlassText>
          <GlassButton label={t("end_watch_again")} icon="play" onPress={onAgain} />
          <GlassButton label={t("end_home")} variant="secondary" onPress={onHome} />
        </Panel>
      </ScrollView>
    </SafeAreaView>
  );
}

export function CatalogError({ message, onRetry }: { message: string | null; onRetry?: () => void }) {
  if (message === null) return <View style={styles.root} accessibilityLabel={t("player_loading")} />;
  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={[styles.pad, { flexGrow: 1, justifyContent: "center" }]}>
        <Panel>
          <GlassText variant="title2" accessibilityRole="header">{t("error_catalog_title")}</GlassText>
          <GlassText>{t("error_catalog_body")}</GlassText>
          <GlassText variant="caption" muted>{t("ai_badge_series")}</GlassText>
          {onRetry ? <GlassButton testID="catalog-retry" label={t("error_retry")} onPress={onRetry} /> : null}
        </Panel>
      </ScrollView>
    </SafeAreaView>
  );
}

// App background is dark (#0d0b12-ish via tokens c.bg); keep it so the glass has something to sit on.
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0d0b12" },
  pad: { padding: space[4], alignItems: "center" },
  col: { width: "100%", maxWidth: appMaxWidth },
});
