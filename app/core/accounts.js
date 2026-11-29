// Accounts feature flag (web twin of native/src/core/accounts.ts). Accounts are deferred (ADR 009): no sign-in UI exists on web.
// Source: <meta name="r12-accounts" content="true"> in index.html. Anything other than the literal "true" (or boolean true) means OFF.

/** Pure: only boolean true or the exact string "true" turns accounts on. */
export const accountsFromValue = (v) => v === true || v === "true";

/** True only when the page opts in via the meta tag. Default OFF; never throws. */
export function accountsEnabled(doc = globalThis.document) {
  try {
    const m = doc && typeof doc.querySelector === "function" ? doc.querySelector('meta[name="r12-accounts"]') : null;
    return !!m && accountsFromValue(m.getAttribute("content"));
  } catch { return false; }
}
