// Tiny node:assert/strict-compatible shim over jest's expect, so the ported tests keep their original assertions.
const assert = {
  equal: (a: unknown, b: unknown, _msg?: string) => expect(a).toBe(b),
  notEqual: (a: unknown, b: unknown, _msg?: string) => expect(a).not.toBe(b),
  deepEqual: (a: unknown, b: unknown, _msg?: string) => expect(a).toStrictEqual(b),
  ok: (a: unknown, _msg?: string) => expect(a).toBeTruthy(),
};
export default assert;
