import copyJson from "./copy.json";

const copy = copyJson as Record<string, string>;
/** Copy lookup with {var} substitution. Missing key -> the key itself (visible in dev, same as the web app). */
export function t(key: string, vars?: Record<string, string | number>): string {
  let s = Object.prototype.hasOwnProperty.call(copy, key) ? copy[key] : key;
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.split(`{${a}}`).join(String(b));
  return s;
}

/** True when `key` has a free-launch variant (`key_free`). */
export const hasFreeVariant = (key: string): boolean => Object.prototype.hasOwnProperty.call(copy, key + "_free");
/** The key to look up: `key_free` when monetization is "off" and that variant exists, else `key`. Pure. */
export const copyKey = (key: string, mode?: string | null): string => (mode === "off" && hasFreeVariant(key) ? key + "_free" : key);
/** Mode-aware copy (mirrors the web app's `tm`): `tm(key, mode, vars)`. Pass `monetizationOf(catalog)`. */
export const tm = (key: string, mode?: string | null, vars?: Record<string, string | number>): string => t(copyKey(key, mode), vars);
