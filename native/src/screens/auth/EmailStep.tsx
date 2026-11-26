import React, { useRef, useState } from "react";
import { GlassButton } from "../../components/glass";
import { ta } from "../../data/copyAuth";
import { normalizeEmail, validateEmail } from "../../core/authValidation";
import { AuthShell, ErrorSummary, Field, useFailFocus, type InputRef } from "./parts";

/** Passwordless: asks only for the email. Sends nothing (mock). */
export function EmailStep({ initial, onSend, onBack }: { initial?: string; onSend: (email: string) => void; onBack: () => void }) {
  const [email, setEmail] = useState(initial ?? "");
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<InputRef>(null);
  const failFocus = useFailFocus();
  const submit = () => {
    const e = validateEmail(email);
    setError(e);
    if (e) return failFocus({ email: e }, ref.current);
    onSend(normalizeEmail(email));
  };
  return (
    <AuthShell title={ta("email_title")} subtitle={ta("email_sub")} onBack={onBack}
      footer={<GlassButton label={ta("email_send")} icon="mail" onPress={submit} testID="auth-send-code" />}>
      <ErrorSummary errors={{ email: error ?? undefined }} />
      <Field ref={ref} label={ta("field_email")} value={email} onChangeText={setEmail} error={error ? ta(error) : undefined}
        keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" spellCheck={false}
        returnKeyType="send" onSubmitEditing={submit} maxLength={254} autoFocus />
    </AuthShell>
  );
}
