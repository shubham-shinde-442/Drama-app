import copyJson from "./copy.json";

const copy = copyJson as Record<string, string>;
/** Copy lookup with {var} substitution. Missing key -> the key itself (visible in dev, same as the web app). */
export function t(key: string, vars?: Record<string, string | number>): string {
  let s = Object.prototype.hasOwnProperty.call(copy, key) ? copy[key] : key;
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.split(`{${a}}`).join(String(b));
  return s;
}
