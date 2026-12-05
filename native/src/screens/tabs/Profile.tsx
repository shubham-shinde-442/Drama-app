import React, { useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { useApp } from "../../state/AppContext";
import { useAuth } from "../../state/auth";
import { t, tm } from "../../data/copy";
import { moneyOn, monetizationOf } from "../../core/entitlements";
import { resetDevice } from "../../core/deviceActions";
import { ta } from "../../data/copyAuth";
import { maskEmail } from "../../core/authValidation";
import { GlassButton, GlassCard, GlassIcon, GlassListRow, GlassSheet, GlassSurface, GlassText, GlassTag, MIN_TOUCH, radius as R, space, useGlassColors, type GlassIconName } from "../../components/glass";
import { displayName, profileAccountRows, resetClearsAuth, showProfileBanner, tn } from "./logic";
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

  // RT-11: a sheet, not Alert.alert, so Reset can offer "Also clear my likes and My List" (unchecked every time it opens).
  const [resetOpen, setResetOpen] = useState(false);
  const [clearLikes, setClearLikes] = useState(false);
  const reset = () => { setClearLikes(false); setResetOpen(true); };
  const confirmReset = () => {
    const all = clearLikes;
    store.update((s) => resetDevice(s, { alsoLikesAndList: all })); // spec 2.23: unlocks are kept in every mode (ADR-008)
    if (resetClearsAuth(accounts)) signOut(); // NX-2: Reset demo also clears local auth data
    setResetOpen(false); setClearLikes(false);
    announce(all ? t("home_reset_done_all") : tm("home_reset_done", mode));
  };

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

      <GlassSheet visible={resetOpen} onClose={() => setResetOpen(false)} title={tm("home_reset_demo", mode)}>
        <View style={{ gap: space[3] }}>
          <GlassText variant="body">{tn("home_reset_confirm", mode)}</GlassText>
          <CheckRow label={t("home_reset_also_clear")} checked={clearLikes} onToggle={() => setClearLikes((v) => !v)} />
          <GlassButton variant="secondary" label={t("home_reset_confirm_no")} onPress={() => setResetOpen(false)} testID="reset-cancel" />
          <GlassButton variant="destructive" label={t("home_reset_confirm_yes")} onPress={confirmReset} testID="reset-confirm" />
        </View>
      </GlassSheet>
    </Scaffold>
  );
}

function Row({ icon, title, onPress }: { icon: GlassIconName; title: string; onPress: () => void }) {
  return <GlassListRow icon={icon} title={title} onPress={onPress} />;
}

/** Checkbox row: the whole row is the 44pt+ target; role checkbox with its checked state; the visible text is the name. */
function CheckRow({ label, checked, onToggle }: { label: string; checked: boolean; onToggle: () => void }) {
  const g = useGlassColors();
  return (
    <Pressable
      accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked }} onPress={onToggle} testID="reset-also-clear"
      style={{ minHeight: MIN_TOUCH, flexDirection: "row", alignItems: "center", gap: space[3], paddingVertical: space[2] }}
    >
      <View style={{ width: 26, height: 26, borderRadius: 6, borderWidth: 2, borderColor: g.textColor, alignItems: "center", justifyContent: "center", backgroundColor: checked ? "rgba(255,255,255,0.2)" : "transparent" }}>
        {checked ? <GlassIcon name="check" size={18} color={g.textColor} /> : null}
      </View>
      <GlassText variant="body" style={{ flex: 1 }}>{label}</GlassText>
    </Pressable>
  );
}
