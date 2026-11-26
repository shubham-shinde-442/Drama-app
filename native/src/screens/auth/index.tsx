import React, { useCallback, useRef, useState } from "react";
import { AccessibilityInfo } from "react-native";
import { ta } from "../../data/copyAuth";
import { newOtpGuard, type OtpGuard } from "../../core/authOtp";
import type { AuthResult } from "../../core/authResult";
import type { ProviderKey } from "../../services/authProviders";
import { useAuth } from "../../state/auth";
import { AgeSheet } from "./AgeSheet";
import { Continue } from "./Continue";
import { EmailStep } from "./EmailStep";
import { OtpStep, type OtpResult } from "./OtpStep";
import { useMounted } from "./parts";

type Step = { name: "continue" } | { name: "email"; email?: string } | { name: "otp"; email: string; sentAt: number };
export type AuthFlowProps = {
  /** Kept for the Shell contract. Both modes open the same Continue screen (sign in and sign up are one flow now). */
  initialMode: "login" | "signup";
  onDone: () => void;
  onClose: () => void;
  onOpenLegal?: (k: "terms" | "privacy") => void;
};

/**
 * Continue screen -> provider (Apple / Google, MOCK) or passwordless email code (MOCK) -> one-time 16+ sheet for new users.
 * No passwords, no tokens, no network. Sign in with Apple / Google here are placeholders: see docs/app/native/AUTH.md.
 */
export function AuthFlow({ onDone, onClose, onOpenLegal }: AuthFlowProps) {
  const { signInWith, confirmAge, continueAsGuest } = useAuth();
  const [step, setStep] = useState<Step>({ name: "continue" });
  const [busyId, setBusyId] = useState<ProviderKey | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<AuthResult | null>(null);
  const [creating, setCreating] = useState(false);
  const guard = useRef<OtpGuard>(newOtpGuard());
  const inFlight = useRef(false); // double-tap protection at the screen level (the store has its own)
  const mounted = useMounted();

  /** Returns "ok" when the step is finished (signed in, or the age sheet is showing), "cancelled", or throws an err_ key. */
  const run = useCallback(async (id: ProviderKey, input?: { email?: string; code?: string }): Promise<"ok" | "cancelled"> => {
    if (inFlight.current) return "cancelled";
    inFlight.current = true; setBusyId(id); setError(null);
    try {
      const o = await signInWith(id, input);
      if (!mounted.current) return "ok";
      if (o.status === "signedIn") onDone();
      else if (o.status === "needsAge") setPending(o.pending);
      return o.status === "cancelled" || o.status === "busy" ? "cancelled" : "ok"; // cancel: no toast, no error
    } finally { inFlight.current = false; if (mounted.current) setBusyId(null); }
  }, [signInWith, onDone, mounted]);

  const pickProvider = async (id: "apple" | "google") => {
    try { await run(id); } catch (e) {
      const key = e instanceof Error && /^err_/.test(e.message) ? e.message : "err_generic";
      if (mounted.current) { setError(key); AccessibilityInfo.announceForAccessibility(ta(key)); }
    }
  };
  const submitCode = async (code: string): Promise<OtpResult> => {
    if (step.name !== "otp") return "error";
    try { await run("email", { email: step.email, code }); return "ok"; }
    catch (e) { return e instanceof Error && e.message === "err_otp_invalid" ? "invalid" : "error"; }
  };
  const confirm = async () => {
    if (!pending || creating) return;
    setCreating(true);
    try { await confirmAge(pending); if (mounted.current) { setPending(null); onDone(); } }
    catch { if (mounted.current) { setPending(null); setError("err_generic"); } }
    finally { if (mounted.current) setCreating(false); }
  };

  let body: React.ReactNode;
  if (step.name === "email") {
    body = <EmailStep initial={step.email} onBack={() => setStep({ name: "continue" })} onSend={(email) => { guard.current = newOtpGuard(); setStep({ name: "otp", email, sentAt: Date.now() }); }} />;
  } else if (step.name === "otp") {
    body = <OtpStep key={step.sentAt} email={step.email} sentAt={step.sentAt} guard={guard} onSubmit={submitCode}
      onResend={() => setStep({ name: "otp", email: step.email, sentAt: Date.now() })} onChangeEmail={() => setStep({ name: "email", email: step.email })} />;
  } else {
    body = <Continue busyId={busyId} error={error} onProvider={pickProvider} onEmail={() => setStep({ name: "email" })}
      onGuest={() => { continueAsGuest(); onDone(); }} onClose={onClose} onOpenLegal={onOpenLegal} />;
  }
  return (
    <>
      {body}
      <AgeSheet visible={!!pending} busy={creating} onConfirm={confirm} onCancel={() => setPending(null)} />
    </>
  );
}
export default AuthFlow;
