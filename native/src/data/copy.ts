import copyJson from "./copy.json";
import { accountsEnabled } from "../core/accounts";

const copy = copyJson as Record<string, string>;
/** Copy lookup with {var} substitution. Missing key -> the key itself (visible in dev, same as the web app). */
export function t(key: string, vars?: Record<string, string | number>): string {
  let s = Object.prototype.hasOwnProperty.call(copy, key) ? copy[key] : key;
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.split(`{${a}}`).join(String(b));
  return s;
}

/** True when `key` has a free-launch variant (`key_free`). */
export const hasFreeVariant = (key: string): boolean => Object.prototype.hasOwnProperty.call(copy, key + "_free");
/** The key to look up: with monetization "off", `key_free_noacct` (only when accounts are off) then `key_free`, else `key`. Pure. */
export const copyKey = (key: string, mode?: string | null, accounts: boolean = accountsEnabled()): string => {
  if (mode !== "off") return key;
  if (!accounts && Object.prototype.hasOwnProperty.call(copy, key + "_free_noacct")) return key + "_free_noacct";
  return hasFreeVariant(key) ? key + "_free" : key;
};
/** Mode-aware copy (mirrors the web app's `tm`): `tm(key, mode, vars)`. Pass `monetizationOf(catalog)`. */
export const tm = (key: string, mode?: string | null, vars?: Record<string, string | number>): string => t(copyKey(key, mode), vars);
/** Same as tm with the accounts flag passed explicitly (tests). */
export const tmA = (key: string, mode: string | null | undefined, accounts: boolean, vars?: Record<string, string | number>): string => t(copyKey(key, mode, accounts), vars);
