// Accounts feature flag. Accounts are deferred to Phase B (ADR 009): the store builds must not show sign in / create account /
// Apple / Google / delete-account UI. All auth code stays in the repo; this one function decides whether any of it is reachable.
// Source: app.json -> expo.extra.accountsEnabled (boolean). Anything other than the literal `true` means OFF.
import appJson from "../../app.json";

/** Pure: reads the flag from an `extra` object. Only `true` turns accounts on. */
export const accountsFromExtra = (extra: unknown): boolean =>
  !!extra && typeof extra === "object" && (extra as { accountsEnabled?: unknown }).accountsEnabled === true;

/** True only when app.json sets expo.extra.accountsEnabled to true. Default OFF. */
export function accountsEnabled(): boolean {
  return accountsFromExtra((appJson as { expo?: { extra?: unknown } }).expo?.extra);
}
