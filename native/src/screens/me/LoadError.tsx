import React, { useEffect, useRef } from "react";
import { AccessibilityInfo, ScrollView, Text, View, findNodeHandle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { t } from "../../data/copy";
import { Skeleton } from "../../components/dc";
import { PAGE_GUTTER } from "../../components/dc/logic";
import { LogoLockup } from "../../components/brand/Logo";
import { MAX_FONT_MULTIPLIER, type as typeScale } from "../../theme/glass";
import { appMaxWidth, c, sp } from "../../theme/tokens";
import { PillButton } from "../Simple";

// A-loaderror (spec 2.3) and A-skeleton while loading (W2-41). Rendered by AppProvider's fallback, i.e. OUTSIDE the app
// context: no useApp() here. Retry re-runs the boot in place (no reload).

/** null message = still loading (skeleton); any string = load failed (error screen). The raw error text is never shown. */
export const loadErrorMode = (message: string | null): "loading" | "error" => (message === null ? "loading" : "error");
/** Hint of "Try again" (the RN stand-in for aria-describedby -> heading + line). */
export const retryHint = (): string => `${t("loaderror_title")}. ${t("loaderror_line")}`;

export function LoadError({ message, onRetry }: { message: string | null; onRetry: () => void }) {
  const insets = useSafeAreaInsets();
  const retryRef = useRef<any>(null);
  const mode = loadErrorMode(message);
  useEffect(() => {
    if (mode !== "error") return;
    const id = setTimeout(() => { const h = retryRef.current ? findNodeHandle(retryRef.current) : null; if (h) AccessibilityInfo.setAccessibilityFocus(h); }, 350);
    return () => clearTimeout(id);
  }, [mode]);
  if (mode === "loading") {
    return (
      <View testID="load-skeleton" style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + sp[4], paddingHorizontal: PAGE_GUTTER, gap: sp[4] }}>
        <Skeleton kind="hero" announce />
        <Skeleton kind="shelf" />
      </View>
    );
  }
  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ flexGrow: 1, justifyContent: "center", alignItems: "center", paddingTop: insets.top, paddingBottom: insets.bottom, paddingHorizontal: PAGE_GUTTER }}>
      <View testID="load-error" style={{ width: "100%", maxWidth: appMaxWidth, gap: sp[4], alignItems: "center" }}>
        <LogoLockup size={56} />
        <View accessible accessibilityRole="alert" accessibilityLabel={retryHint()} style={{ gap: sp[2], alignItems: "center" }}>
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityRole="header" style={[typeScale.title, { color: c.text, textAlign: "center" }]}>{t("loaderror_title")}</Text>
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.text, { color: c.textMuted, textAlign: "center" }]}>{t("loaderror_line")}</Text>
        </View>
        <View style={{ alignSelf: "stretch" }}>
          <PillButton buttonRef={retryRef} testID="catalog-retry" label={t("error_retry")} accessibilityHint={retryHint()} onPress={onRetry} />
        </View>
      </View>
    </ScrollView>
  );
}
