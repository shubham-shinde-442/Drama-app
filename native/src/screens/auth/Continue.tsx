import React from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { GlassButton, GlassText, MIN_TOUCH, haptic, radius as R, space } from "../../components/glass";
import { ta } from "../../data/copyAuth";
import { visibleMethods, type ProviderKey } from "../../services/authProviders";
import { AuthShell, ErrorSummary } from "./parts";
import { ProviderGlyph } from "./ProviderGlyph";

const SPEC: Record<"apple" | "google", { key: string; letter: string; text: string }> = {
  // Apple: white pill + black text on this dark background. Google: white pill + dark text. Equal size and weight (Google branding + guideline 4.8).
  apple: { key: "btn_apple", letter: "A", text: "#000000" },
  google: { key: "btn_google", letter: "G", text: "#1f1f1f" },
};

function ProviderButton({ id, busy, disabled, onPress }: { id: "apple" | "google"; busy: boolean; disabled: boolean; onPress: () => void }) {
  const s = SPEC[id], label = ta(s.key);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, busy }} testID={`auth-${id}`}
      onPress={() => { if (disabled) return; haptic("medium"); onPress(); }}
      style={({ pressed }) => ({ minHeight: 52, borderRadius: R.lg, backgroundColor: "#ffffff", opacity: disabled && !busy ? 0.5 : pressed ? 0.85 : 1, paddingHorizontal: space[5], paddingVertical: space[3], justifyContent: "center" })}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space[3] }}>
        {busy ? <ActivityIndicator color={s.text} /> : <ProviderGlyph letter={s.letter} color={s.text} />}
        <GlassText variant="headline" color={s.text} style={{ flexShrink: 1, textAlign: "center" }}>{label}</GlassText>
      </View>
    </Pressable>
  );
}

export function Continue({ busyId, error, onProvider, onEmail, onGuest, onClose, onOpenLegal }: {
  busyId: ProviderKey | null; error: string | null;
  onProvider: (id: "apple" | "google") => void; onEmail: () => void; onGuest: () => void; onClose: () => void;
  onOpenLegal?: (k: "terms" | "privacy") => void;
}) {
  const busy = busyId !== null;
  return (
    <AuthShell hero title={ta("welcome_tagline")} onClose={onClose}>
      <ErrorSummary errors={{ error: error ?? undefined }} />
      <View style={{ gap: space[3] }}>
        {visibleMethods().map((m) => m === "email" ? (
          <GlassButton key={m} label={ta("btn_email")} icon="mail" variant="secondary" disabled={busy} onPress={onEmail} testID="auth-email" />
        ) : (
          <ProviderButton key={m} id={m} busy={busyId === m} disabled={busy} onPress={() => onProvider(m)} />
        ))}
        <GlassButton label={ta("btn_guest")} variant="ghost" disabled={busy} onPress={onGuest} testID="auth-guest" />
      </View>
      <GlassText variant="caption" muted style={{ textAlign: "center" }}>{ta("provider_note")}</GlassText>
      <View style={{ alignItems: "center", gap: space[1] }}>
        <GlassText variant="footnote" muted style={{ textAlign: "center" }}>{ta("legal_line")}</GlassText>
        {onOpenLegal ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center" }}>
            <GlassButton variant="ghost" label={ta("terms_link")} accessibilityHint={ta("terms_a11y")} onPress={() => onOpenLegal("terms")} />
            <GlassButton variant="ghost" label={ta("privacy_link")} accessibilityHint={ta("privacy_a11y")} onPress={() => onOpenLegal("privacy")} />
          </View>
        ) : null}
      </View>
    </AuthShell>
  );
}
