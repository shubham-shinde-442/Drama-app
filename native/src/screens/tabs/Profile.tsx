import React from "react";
import { Alert, View } from "react-native";
import { useApp } from "../../state/AppContext";
import { useAuth } from "../../state/auth";
import { t, tm } from "../../data/copy";
import { moneyOn, monetizationOf } from "../../core/entitlements";
import { resetProgressOnly } from "../../core/homeView";
import { ta } from "../../data/copyAuth";
import { maskEmail } from "../../core/authValidation";
import { GlassCard, GlassIcon, GlassListRow, GlassSurface, GlassText, GlassTag, radius as R, space, type GlassIconName } from "../../components/glass";
import { displayName, profileAccountRows, resetClearsAuth, showProfileBanner } from "./logic";
import { accountsEnabled } from "../../core/accounts";
import { Scaffold } from "./Scaffold";
import appJson from "../../../app.json";

const VERSION: string = (appJson as { expo?: { version?: string } }).expo?.version ?? "0";

export function Profile({ onOpenAuth, onOpenSettings, onLegal }: {
  onOpenAuth: (mode: "login" | "signup") => void;
  onOpenSettings: () => void;
  onLegal: (k: "terms" | "privacy") => void;
}) {
  const { store, announce, catalog } = useApp();
  const mode = monetizationOf(catalog);
  const accounts = accountsEnabled();
  const { user: authUser, signOut, deleteAccount } = useAuth();
  const user = accounts ? authUser : null;
  const rows = profileAccountRows(accounts, !!user);
  const name = displayName(user, t("profile_guest"));

  const reset = () =>
    Alert.alert(tm("home_reset_demo", mode), tm("home_reset_confirm", mode), [
      { text: t("home_reset_confirm_no"), style: "cancel" },
      { text: t("home_reset_confirm_yes"), style: "destructive", onPress: () => { if (moneyOn(mode)) store.resetDemo(); else store.update(resetProgressOnly); if (resetClearsAuth(accounts)) signOut(); announce(tm("home_reset_done", mode)); } }, // NX-2: Reset demo also clears local auth data
    ]);

  const del = () =>
    Alert.alert(ta("delete_title"), ta("delete_body"), [
      { text: ta("delete_cancel"), style: "cancel" },
      { text: ta("delete_confirm"), style: "destructive", onPress: () => { void deleteAccount(); announce(ta("delete_done")); } },
    ]);

  return (
    <Scaffold title={t("profile_title")} testID="profile-scroll">
      <View style={{ flexDirection: "row", alignItems: "center", gap: space[4] }}>
        <View accessible accessibilityRole="image" accessibilityLabel={t("profile_avatar_aria")}>
          <GlassSurface tint="dark" radius={R.pill} elevation={1} blur={false} contentStyle={{ width: 72, height: 72, alignItems: "center", justifyContent: "center" }}>
            <GlassIcon name="profile" size={36} color="#ffffff" />
          </GlassSurface>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <GlassText variant="title2" style={{ fontWeight: "700" }} testID="profile-name">{name}</GlassText>
          {user ? (
            <>
              <GlassText variant="footnote" muted>{ta("profile_signed_with", { provider: ta(`provider_${user.provider}`) })}</GlassText>
              {maskEmail(user.email) ? <GlassText variant="footnote" muted>{ta("profile_email_line", { email: maskEmail(user.email) })}</GlassText> : null}
            </>
          ) : null}
        </View>
      </View>

      {showProfileBanner(accounts) ? (
        <GlassCard tint="dark" blur={false} contentStyle={{ gap: space[2] }} accessible accessibilityLabel={tm("profile_demo_banner", mode)}>
          {moneyOn(mode) ? <GlassTag kind="demo" /> : null}
          <GlassText variant="subhead" muted>{tm("profile_demo_banner", mode)}</GlassText>
        </GlassCard>
      ) : null}

      {rows === "none" ? null : (
        <GlassCard tint="dark" blur={false} padding={space[1]}>
          {rows === "signout_delete" ? (
            <>
              <Row icon="key" title={t("profile_signout")} onPress={signOut} />
              <Row icon="alert" title={ta("profile_delete")} onPress={del} />
            </>
          ) : (
            <Row icon="key" title={ta("profile_signin_row")} onPress={() => onOpenAuth("login")} />
          )}
        </GlassCard>
      )}

      <GlassCard tint="dark" blur={false} padding={space[1]}>
        <Row icon="settings" title={t("profile_settings")} onPress={onOpenSettings} />
        <Row icon="info" title={t("profile_terms")} onPress={() => onLegal("terms")} />
        <Row icon="lock" title={t("profile_privacy")} onPress={() => onLegal("privacy")} />
        <Row icon="alert" title={tm("profile_reset", mode)} onPress={reset} />
      </GlassCard>

      <GlassText variant="caption" muted style={{ textAlign: "center" }}>{t("profile_version", { v: VERSION })}</GlassText>
    </Scaffold>
  );
}

function Row({ icon, title, onPress }: { icon: GlassIconName; title: string; onPress: () => void }) {
  return <GlassListRow icon={icon} title={title} onPress={onPress} />;
}
