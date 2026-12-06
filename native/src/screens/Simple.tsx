import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Pressable, ScrollView, Text, View, findNodeHandle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { t } from "../data/copy";
import { useApp } from "../state/AppContext";
import { PAGE_GUTTER, focusRingOverlay } from "../components/dc/logic";
import { GlassIcon } from "../components/glass/GlassIcon";
import { MAX_FONT_MULTIPLIER, MIN_TOUCH, type as typeScale } from "../theme/glass";
import { appMaxWidth, c, hit, r, sp } from "../theme/tokens";

// D-terms / D-privacy (spec 2.21, 2.22, W2-41) plus the small page parts the Me pages share (Back header, bullets, link).
// The old EndScreen and CatalogError lived here; W2-37 (player/EndCard.tsx) and me/LoadError.tsx replace them.

export type LegalKind = "terms" | "privacy";
export interface LegalModel { title: string; heading: string; bullets: string[]; controlsHeading: string | null; controls: string | null }
/**
 * Copy of one legal page. Native privacy uses `privacy_b4` ("Reminders are set by your phone"), never the `_web` variants.
 * "Read the full …" links and "Last updated" are slots with no value yet (spec 3.3), so they are not part of the model.
 */
export function legalModel(kind: LegalKind): LegalModel {
  const bullets = [1, 2, 3, 4, 5].map((i) => t(`${kind}_b${i}`));
  if (kind === "privacy") {
    return { title: t("privacy_page_title"), heading: t("privacy_short_h"), bullets, controlsHeading: t("privacy_controls_h"), controls: t("privacy_controls") };
  }
  return { title: t("terms_page_title"), heading: t("terms_plain_h"), bullets, controlsHeading: null, controls: null };
}

/** Moves the screen reader to `ref` shortly after mount (after the stack transition). */
export function useFocusOnMount(): React.RefObject<any> {
  const ref = useRef<any>(null);
  useEffect(() => {
    const id = setTimeout(() => { const h = ref.current ? findNodeHandle(ref.current) : null; if (h) AccessibilityInfo.setAccessibilityFocus(h); }, 350);
    return () => clearTimeout(id);
  }, []);
  return ref;
}

/** Scrolling page on the app background with a 44 pt Back button ("Back to Me") and the h1. Focus lands on the h1. */
export function MePage({ title, onBack, children, testID }: { title: string; onBack: () => void; children: React.ReactNode; testID?: string }) {
  const insets = useSafeAreaInsets();
  const { layout } = useApp();
  const h1 = useFocusOnMount();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView testID={testID} contentContainerStyle={{ paddingTop: insets.top + sp[2], paddingHorizontal: PAGE_GUTTER, paddingBottom: insets.bottom + sp[8], gap: sp[3], width: "100%", maxWidth: layout === "phone" ? appMaxWidth : undefined, alignSelf: "center" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: sp[2] }}>
          <Pressable accessibilityRole="button" accessibilityLabel={t("back_to_me_aria")} onPress={onBack}
            style={({ pressed }) => ({ width: MIN_TOUCH, minHeight: MIN_TOUCH, alignItems: "center", justifyContent: "center", borderRadius: r.pill, backgroundColor: pressed ? c.surface2 : "transparent" })}>
            <GlassIcon name="chevronLeft" size={24} color={c.text} />
          </Pressable>
          <View ref={h1} collapsable={false} accessible accessibilityRole="header" accessibilityLabel={title} style={{ flex: 1 }}>
            <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.title, { color: c.text }]}>{title}</Text>
          </View>
        </View>
        {children}
      </ScrollView>
    </View>
  );
}

export function H2({ children }: { children: string }) {
  return <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityRole="header" style={[typeScale.section, { color: c.text, marginTop: sp[2] }]}>{children}</Text>;
}
export function Body({ children, muted }: { children: string; muted?: boolean }) {
  return <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.text, { color: muted ? c.textMuted : c.text }]}>{children}</Text>;
}
/** Bullet list; the dot is decorative, each item is read as its text. */
export function Bullets({ items }: { items: readonly string[] }) {
  return (
    <View style={{ gap: sp[2] }}>
      {items.map((s) => (
        <View key={s} style={{ flexDirection: "row", gap: sp[2] }}>
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} importantForAccessibility="no" accessibilityElementsHidden style={[typeScale.text, { color: c.accent }]}>•</Text>
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.text, { color: c.text, flex: 1 }]}>{s}</Text>
        </View>
      ))}
    </View>
  );
}
/** Inline text link, 44 pt tall. */
export function TextLink({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable testID={testID} accessibilityRole="link" accessibilityLabel={label} onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      style={{ alignSelf: "flex-start", minHeight: MIN_TOUCH, justifyContent: "center" }}>
      {({ pressed }) => (
        <View>
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.textLg, { color: pressed ? "#ff9cc0" : c.accent, textDecorationLine: "underline" }]}>{label}</Text>
          {focused ? <View pointerEvents="none" style={focusRingOverlay(r.sm)} /> : null}
        </View>
      )}
    </Pressable>
  );
}

/** D-terms / D-privacy. Keeps the "placeholder, not legal advice" banner until a lawyer review (spec 2.21 DEFAULT). Props kept for Root's adapter. */
export function Legal({ kind, onBack }: { kind: LegalKind; onBack: () => void }) {
  const m = legalModel(kind);
  return (
    <MePage title={m.title} onBack={onBack} testID={`legal-${kind}`}>
      <View accessible accessibilityRole="text" style={{ padding: sp[3], borderRadius: r.md, backgroundColor: c.surface2, borderWidth: 1, borderColor: c.demo }}>
        <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.meta, { color: c.text }]}>{t("legal_placeholder_banner")}</Text>
      </View>
      <H2>{m.heading}</H2>
      <Bullets items={m.bullets} />
      {m.controlsHeading && m.controls ? <><H2>{m.controlsHeading}</H2><Body>{m.controls}</Body></> : null}
    </MePage>
  );
}

/** Full-width 52 pt pill button: "primary" (pink fill), "destructive" (pink fill + alert icon, label is the action), "text" (plain). */
export function PillButton({ label, onPress, variant = "primary", testID, accessibilityHint, buttonRef }: { label: string; onPress: () => void; variant?: "primary" | "destructive" | "text"; testID?: string; accessibilityHint?: string; buttonRef?: React.Ref<any> }) {
  const [focused, setFocused] = useState(false);
  const filled = variant !== "text";
  return (
    <Pressable ref={buttonRef} testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={accessibilityHint} onPress={onPress}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>
      {({ pressed }) => (
        <View style={{ minHeight: hit.btnLg, paddingHorizontal: sp[4], borderRadius: r.pill, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: sp[2],
          backgroundColor: filled ? (pressed ? c.primaryPressed : c.primary) : pressed ? c.surface2 : "transparent" }}>
          {variant === "destructive" ? <GlassIcon name="alert" size={18} color={c.onPrimary} /> : null}
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.headline, { color: filled ? c.onPrimary : c.text, textAlign: "center" }]}>{label}</Text>
          {focused ? <View pointerEvents="none" style={focusRingOverlay(r.pill)} /> : null}
        </View>
      )}
    </Pressable>
  );
}

/** Checkbox row: the label is the hit area (56 pt); box + check mark show the state, not colour alone. */
export function CheckRow({ label, checked, onToggle, testID }: { label: string; checked: boolean; onToggle: () => void; testID?: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable testID={testID} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked }} onPress={onToggle}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>
      {({ pressed }) => (
        <View style={{ minHeight: hit.row, flexDirection: "row", alignItems: "center", gap: sp[3], paddingHorizontal: sp[2], borderRadius: r.md, backgroundColor: pressed ? c.surface2 : "transparent" }}>
          <View style={{ width: 26, height: 26, borderRadius: r.sm, borderWidth: 2, borderColor: checked ? c.primary : c.textMuted, backgroundColor: checked ? c.primary : "transparent", alignItems: "center", justifyContent: "center" }}>
            {checked ? <GlassIcon name="check" size={18} color={c.onPrimary} /> : null}
          </View>
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.textLg, { color: c.text, flex: 1 }]}>{label}</Text>
          {focused ? <View pointerEvents="none" style={focusRingOverlay(r.md)} /> : null}
        </View>
      )}
    </Pressable>
  );
}
