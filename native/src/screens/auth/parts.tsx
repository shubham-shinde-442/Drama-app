import React, { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, findNodeHandle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GlassButton, GlassIcon, GlassInput, GlassSurface, GlassText, MAX_FONT_MULTIPLIER, MIN_TOUCH, radius as R, space, type as typeScale, useGlassA11y, useGlassColors, type GlassInputProps } from "../../components/glass";
import { GlassContext } from "../../components/glass/a11y";
import { AUTH_BORDER, AUTH_BORDER_WIDTH, AUTH_ERROR, AUTH_MUTED, AUTH_SCRIM, AUTH_TEXT } from "../../core/authContrast";
import { LogoLockup } from "../../components/brand/Logo";
import { c } from "../../theme/tokens";
import { ta } from "../../data/copyAuth";
import { errorSummary } from "../../core/authValidation";

// Cinematic backdrop: the episode 1 poster, heavily blurred, under a dark scrim. Reduce Transparency -> flat dark colour.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const POSTER = require("../../../assets/media/ep1.jpg");

export type InputRef = React.ComponentRef<typeof TextInput>;
/** TextInput ref passthrough: GlassInput spreads unknown props onto its TextInput and React 19 passes `ref` as a prop. */
/** Auth text field (own copy of GlassInput's layout so it can carry a solid >= 3:1 boundary, NQ-12; GlassInput is not ours to change).
 *  Label, helper and error sit on the backdrop; the field itself is dark glass with a solid border. No fixed heights: minHeight only. */
export type FieldProps = Omit<GlassInputProps, "containerStyle" | "secure">;
export const Field = React.forwardRef<InputRef, FieldProps>(function Field({ label, error, helper, onFocus, onBlur, ...rest }, ref) {
  const [focused, setFocused] = useState(false);
  const g = useGlassColors();
  return (
    <View>
      <GlassText variant="subhead" muted style={{ marginBottom: space[1] }}>{label}</GlassText>
      <View style={{ borderRadius: R.md + 5, padding: 3, borderWidth: 2, borderColor: focused ? "rgba(0,0,0,0.85)" : "transparent", backgroundColor: focused ? "#ffffff" : "transparent" }}>
        <GlassSurface tint="dark" radius={R.md} elevation={0} blur={false} contentStyle={{ flexDirection: "row", alignItems: "center", minHeight: 52, paddingHorizontal: space[4] }}>
          <TextInput {...rest} ref={ref} accessibilityLabel={label} accessibilityHint={error ? `Error: ${error}` : helper}
            allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} placeholderTextColor={g.mutedTextColor} selectionColor="#ffffff"
            onFocus={(e) => { setFocused(true); onFocus?.(e); }} onBlur={(e) => { setFocused(false); onBlur?.(e); }}
            style={{ flex: 1, minHeight: MIN_TOUCH, paddingVertical: space[2], color: g.textColor, fontSize: typeScale.body.fontSize }} />
          <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: R.md, borderWidth: AUTH_BORDER_WIDTH, borderColor: AUTH_BORDER }} />
        </GlassSurface>
      </View>
      {error ? (
        <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ flexDirection: "row", gap: space[2], marginTop: space[2], alignItems: "flex-start" }}>
          <GlassIcon name="alert" size={18} color={AUTH_ERROR} />
          <GlassText variant="footnote" color={AUTH_ERROR} style={{ flex: 1 }}>{error}</GlassText>
        </View>
      ) : helper ? <GlassText variant="footnote" muted style={{ marginTop: space[2] }}>{helper}</GlassText> : null}
    </View>
  );
});

export function DemoBanner() {
  return (
    <GlassSurface tint="dark" radius={R.md} elevation={0} contentStyle={{ flexDirection: "row", gap: space[3], padding: space[3], alignItems: "flex-start" }}>
      <GlassIcon name="flask" size={20} color="#ffd479" />
      <GlassText variant="footnote" style={{ flex: 1 }} accessibilityRole="text">{ta("demo_banner")}</GlassText>
    </GlassSurface>
  );
}

type ShellProps = { title: string; subtitle?: string; onBack?: () => void; onClose?: () => void; hero?: boolean; children: React.ReactNode; footer?: React.ReactNode };
export function AuthShell({ title, subtitle, onBack, onClose, hero, children, footer }: ShellProps) {
  const { reduceTransparency } = useGlassA11y();
  const titleRef = useRef<any>(null);
  useEffect(() => {
    const id = setTimeout(() => { const h = titleRef.current ? findNodeHandle(titleRef.current) : null; if (h) AccessibilityInfo.setAccessibilityFocus(h); }, 350);
    return () => clearTimeout(id);
  }, []);
  return (
    <GlassContext.Provider value={{ textColor: AUTH_TEXT, mutedTextColor: AUTH_MUTED, tint: null }}>
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {reduceTransparency ? null : (
        <>
          <Image source={POSTER} blurRadius={28} resizeMode="cover" style={StyleSheet.absoluteFill} accessible={false} importantForAccessibility="no-hide-descendants" />
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: AUTH_SCRIM }]} />
        </>
      )}
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          {/* wraps (never overlaps) at large Dynamic Type; both buttons show a visible text label and are >= 44 pt */}
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", paddingHorizontal: space[2], minHeight: MIN_TOUCH, rowGap: space[1] }}>
            {onBack ? <GlassButton variant="ghost" icon="chevronLeft" label={ta("a11y_back")} onPress={onBack} testID="auth-back" /> : <View />}
            {onClose ? <GlassButton variant="ghost" icon="close" label={ta("a11y_close")} accessibilityHint={ta("close_hint")} onPress={onClose} testID="auth-close" /> : <View />}
          </View>
          <ScrollView contentContainerStyle={{ flexGrow: 1, padding: space[5], paddingBottom: space[10], gap: space[4], maxWidth: 480, width: "100%", alignSelf: "center" }}
            keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
            {hero ? <View style={{ alignItems: "center", marginTop: space[4] }}><LogoLockup layout="stacked" size={104} /></View> : null}
            <View accessible ref={titleRef} accessibilityRole="header" accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title} style={{ gap: space[2] }}>
              <GlassText variant={hero ? "title2" : "largeTitle"} style={hero ? { textAlign: "center" } : undefined}>{title}</GlassText>
              {subtitle ? <GlassText variant="body" muted style={hero ? { textAlign: "center" } : undefined}>{subtitle}</GlassText> : null}
            </View>
            <DemoBanner />
            {children}
          </ScrollView>
          {/* primary action lives outside the scroll area so the keyboard never hides it */}
          {footer ? <View style={{ paddingHorizontal: space[5], paddingTop: space[2], paddingBottom: space[3], maxWidth: 480, width: "100%", alignSelf: "center" }}>{footer}</View> : null}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
    </GlassContext.Provider>
  );
}

/** Visible + announced error summary. Announcing happens in useAuthAnnounce; the live region covers screen readers that miss it. */
export function ErrorSummary({ errors, textOverride }: { errors: Record<string, string | undefined>; textOverride?: string }) {
  const keys = Object.values(errors).filter(Boolean);
  if (!keys.length) return null;
  const lines = (k: string) => (textOverride ?? ta(k));
  return (
    <View accessible accessibilityRole="alert" accessibilityLabel={textOverride ?? errorSummary(errors, (k) => ta(k))}>
      <GlassSurface tint="dark" radius={R.md} elevation={0} contentStyle={{ padding: space[3], gap: space[1] }}>
        <GlassText variant="subhead" color={AUTH_ERROR}>{keys.length === 1 ? ta("summary_one") : ta("summary_many", { n: keys.length })}</GlassText>
        {keys.map((k) => <GlassText key={k} variant="footnote" color={AUTH_ERROR}>{lines(k as string)}</GlassText>)}
      </GlassSurface>
    </View>
  );
}

/** Announce an error summary, then focus the first invalid field. */
export function useFailFocus() {
  return useCallback((errors: Record<string, string | undefined>, first?: InputRef | null) => {
    AccessibilityInfo.announceForAccessibility(errorSummary(errors, (k) => ta(k)));
    setTimeout(() => first?.focus(), 50);
  }, []);
}

/** Tracks mount state so an async sign-in that finishes after the screen closed does not set state. */
export function useMounted() {
  const m = useRef(true);
  useEffect(() => { m.current = true; return () => { m.current = false; }; }, []);
  return m;
}

export function Checkbox({ checked, onChange, label, error }: { checked: boolean; onChange: (v: boolean) => void; label: string; error?: string }) {
  return (
    <View>
      <Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked }} accessibilityHint={error ? `Error: ${error}` : undefined}
        onPress={() => onChange(!checked)} style={{ flexDirection: "row", alignItems: "center", gap: space[3], minHeight: MIN_TOUCH }}>
        <View style={{ width: 26, height: 26, borderRadius: 7, borderWidth: 2, borderColor: error ? AUTH_ERROR : "#ffffff", backgroundColor: checked ? c.primary : "rgba(0,0,0,0.45)", alignItems: "center", justifyContent: "center" }}>
          {checked ? <GlassIcon name="check" size={18} color="#ffffff" /> : null}
        </View>
        <GlassText variant="body" style={{ flex: 1 }}>{label}</GlassText>
      </Pressable>
      {error ? (
        <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ flexDirection: "row", gap: space[2], alignItems: "flex-start" }}>
          <GlassIcon name="alert" size={18} color={AUTH_ERROR} />
          <GlassText variant="footnote" color={AUTH_ERROR} style={{ flex: 1 }}>{error}</GlassText>
        </View>
      ) : null}
    </View>
  );
}
