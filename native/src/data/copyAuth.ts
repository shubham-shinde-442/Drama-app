import copyJson from "./copy.auth.json";

const copy = copyJson as Record<string, string>;
/** Auth copy lookup with {var} substitution. Missing key -> the key itself (visible in dev). Separate from copy.json by design. */
export function ta(key: string, vars?: Record<string, string | number>): string {
  let s = Object.prototype.hasOwnProperty.call(copy, key) ? copy[key] : key;
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.split(`{${a}}`).join(String(b));
  return s;
}
