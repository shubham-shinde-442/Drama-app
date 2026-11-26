import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, View } from "react-native";
import { GlassButton, GlassText, space, useGlassA11y } from "../../components/glass";
import { ta } from "../../data/copyAuth";
import { isOtpComplete, lockRemainingSec, otpAutoSubmits, otpProgress, registerFailure, resendRemainingSec, sanitizeOtp, type OtpGuard } from "../../core/authOtp";
import { AuthShell, ErrorSummary, Field, useMounted, type InputRef } from "./parts";

export type OtpResult = "ok" | "invalid" | "error";

/** Ticks once per second while `active`. No animation, so nothing to reduce; the remaining time is always also in text. */
function useNow(active: boolean): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

export function OtpStep({ email, sentAt, guard, onSubmit, onResend, onChangeEmail }: {
  email: string; sentAt: number; guard: { current: OtpGuard };
  onSubmit: (code: string) => Promise<OtpResult>; onResend: () => void; onChangeEmail: () => void;
}) {
  useGlassA11y(); // keeps the Reduce Transparency / Motion subscription alive for the glass parts
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [, force] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const ref = useRef<InputRef>(null);
  const mounted = useMounted();
  const wasLocked = useRef(false);

  const tickNeeded = true;
  const now = useNow(tickNeeded);
  const locked = lockRemainingSec(guard.current, now);
  const wait = resendRemainingSec(sentAt, now);
  useEffect(() => {
    if (locked > 0) wasLocked.current = true;
    else if (wasLocked.current) { wasLocked.current = false; AccessibilityInfo.announceForAccessibility(ta("otp_unlocked")); }
  }, [locked]);

  const wasWaiting = useRef(wait > 0);
  useEffect(() => {
    if (wait > 0) wasWaiting.current = true;
    else if (wasWaiting.current) { wasWaiting.current = false; AccessibilityInfo.announceForAccessibility(ta("resend_ready")); }
  }, [wait]);

  const verify = async (value: string) => {
    if (busy) return;
    const t = Date.now();
    if (lockRemainingSec(guard.current, t) > 0) return;
    if (!isOtpComplete(value)) { setError("err_otp_length"); AccessibilityInfo.announceForAccessibility(ta("err_otp_length")); return; }
    setBusy(true); setError(null); setNote(null);
    AccessibilityInfo.announceForAccessibility(ta("otp_checking"));
    let res: OtpResult = "error";
    try { res = await onSubmit(value); } catch { res = "error"; }
    if (!mounted.current) return;
    setBusy(false);
    if (res === "ok") return;
    guard.current = registerFailure(guard.current, Date.now());
    setCode(""); force((n) => n + 1);
    const lockedNow = lockRemainingSec(guard.current, Date.now());
    const key = res === "invalid" ? "err_otp_invalid" : "err_generic"; // one generic message: never says which part was wrong
    setError(key);
    AccessibilityInfo.announceForAccessibility(lockedNow > 0 ? ta("otp_locked", { s: lockedNow }) : ta(key));
    setTimeout(() => ref.current?.focus(), 50);
  };
  const onChange = (v: string) => {
    const next = sanitizeOtp(v);
    setCode(next);
    if (error) setError(null);
    if (otpAutoSubmits(code, next)) void verify(next); // auto-advance on the 6th digit (announces "Checking code")
  };
  const p = otpProgress(code);
  const inputDisabled = busy || locked > 0;
  const resendLabel = wait > 0 ? ta("resend_wait", { s: wait }) : ta("resend");

  const lockText = ta("otp_locked", { s: locked });
  return (
    <AuthShell title={ta("otp_title")} subtitle={ta("otp_sub", { email })} onBack={onChangeEmail}
      footer={<GlassButton label={busy ? ta("otp_checking") : ta("otp_verify")} loading={busy} disabled={locked > 0} onPress={() => verify(code)} testID="auth-verify" />}>
      {/* lockout: a visible panel with the full sentence; announced once when it starts (not every second) */}
      <ErrorSummary errors={{ error: locked > 0 ? "otp_locked_panel" : error ?? undefined }} textOverride={locked > 0 ? lockText : undefined} />
      <Field ref={ref} label={ta("otp_label")} helper={ta("otp_hint")} value={code} onChangeText={onChange} error={undefined}
        keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="sms-otp" autoCorrect={false} autoCapitalize="none"
        maxLength={6} returnKeyType="done" onSubmitEditing={() => verify(code)} editable={!inputDisabled} autoFocus />
      <View accessible accessibilityLabel={busy ? ta("otp_checking") : ta("otp_progress", { n: p.entered })}>
        <GlassText variant="footnote" muted>{busy ? ta("otp_checking") : ta("otp_progress", { n: p.entered })}</GlassText>
      </View>
      {note ? <GlassText variant="footnote" muted accessibilityLiveRegion="polite">{note}</GlassText> : null}
      <View style={{ gap: space[1] }}>
        <GlassButton variant="secondary" label={resendLabel} disabled={wait > 0 || busy}
          accessibilityHint={wait > 0 ? ta("resend_wait_note") : undefined}
          onPress={() => { onResend(); setCode(""); setError(null); setNote(ta("resend_done")); AccessibilityInfo.announceForAccessibility(ta("resend_done")); }} />
        <GlassText variant="footnote" muted style={{ textAlign: "center" }}>{wait > 0 ? ta("resend_wait_note") : ta("resend_ready")}</GlassText>
        <GlassButton variant="ghost" label={ta("otp_change_email")} onPress={onChangeEmail} />
      </View>
    </AuthShell>
  );
}
