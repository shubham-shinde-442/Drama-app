import { readFileSync } from "fs";
import { join } from "path";
import assert from "../testing/assert";
import { accountsEnabled, accountsFromExtra } from "../core/accounts";
import { initialNav, navReduce } from "../core/nav";
import { defaultEntitlements } from "../core/entitlements";
import { copyKey, tmA } from "../data/copy";
import copyJson from "../data/copy.json";
import { profileAccountRows, resetClearsAuth, showProfileBanner } from "../screens/tabs/logic";
import { sampleCatalog } from "../testing/helpers";

const SRC = join(__dirname, "..");
const read = (f: string) => readFileSync(join(SRC, f), "utf8");
const cat = sampleCatalog() as any;
const nav = (accounts: boolean | undefined, e: any, s = initialNav()) => navReduce(s, e, { catalog: cat, entitlements: defaultEntitlements(), now: 1_700_000_000_000, accounts });

test("flag: default OFF; only literal true turns it on", () => {
  assert.equal(accountsEnabled(), false);
  for (const v of [undefined, null, {}, { accountsEnabled: "true" }, { accountsEnabled: 1 }, { accountsEnabled: false }]) assert.equal(accountsFromExtra(v), false);
  assert.equal(accountsFromExtra({ accountsEnabled: true }), true);
});

for (const accounts of [false, true]) {
  describe(`accounts ${accounts ? "ON" : "OFF"}`, () => {
    test("nav: auth event", () => {
      const r = nav(accounts, { type: "auth", mode: "signup" });
      if (accounts) assert.deepEqual(r.state.screen, { name: "auth", mode: "signup" });
      else { assert.deepEqual(r.state, initialNav()); assert.deepEqual(r.effects, []); }
    });
    test("profile rows", () => {
      assert.equal(profileAccountRows(accounts, false), accounts ? "signin" : "none");
      assert.equal(profileAccountRows(accounts, true), accounts ? "signout_delete" : "none");
      assert.equal(showProfileBanner(accounts), accounts);
    });
    test("reset signs out only when accounts exist", () => assert.equal(resetClearsAuth(accounts), accounts));
  });
}

test("accounts off: Profile never offers sign-in/out/delete without the gate (source guard)", () => {
  const p = read("screens/tabs/Profile.tsx");
  assert.ok(/accountsEnabled\(\)/.test(p) && /resetClearsAuth\(accounts\)/.test(p));
  assert.ok(/screen\.name === "auth" && accountsEnabled\(\)/.test(read("screens/Root.tsx")));
});

test("auth-off back from an unreachable auth screen still goes home", () => {
  const s = { ...initialNav(), screen: { name: "settings" } } as any;
  assert.deepEqual(nav(false, { type: "back" }, s).state.screen, { name: "home" });
});

// Copy scan: every key, resolved the way the free launch build resolves it (monetization off, accounts off), must not mention accounts.
const copy = copyJson as Record<string, string>;
const AUTH_ONLY = new Set(["profile_demo_banner", "profile_signin", "profile_signup", "profile_signout", "profile_signed_in_as", "profile_demo_banner_free",
  // W1-01: native texts kept for accounts ON / money on (W1-11 wires them); free + accounts off uses *_free_noacct.
  "privacy_body_native", "privacy_body_free_native", "home_reset_confirm_native", "home_reset_confirm_free_native"]); // only rendered with accounts ON
// Board strings (spec 5.1) that say no account is needed, or name email as the report channel: allowed, pinned by value.
const NO_ACCOUNT_STATEMENTS: Record<string, string> = {
  firstrun_line: "Free short dramas. No account needed.",
  privacy_b1: "No account is needed. Everything you do is saved on this device only.",
  privacy_b4: "Reminders are set by your phone. No email or number is collected.",
  privacy_b4_web: "Reminders are saved on this device. No email or number is collected.",
  privacy_b5: "A report you send by email includes only what you write.",
  report_send: "Send report by email",
};
const RE = /account|sign[ -]?(in|out|up)|log[ -]?(in|out)|\bapple\b|\bgoogle\b|e-?mail|password/i;
test("copy scan: free mode with accounts off shows no account / sign-in wording", () => {
  const bases = new Set(Object.keys(copy).map((k) => k.replace(/_free(_noacct)?$/, "")));
  const hits: string[] = [];
  for (const b of bases) {
    if (AUTH_ONLY.has(b)) continue;
    const v = tmA(b, "off", false);
    if (Object.prototype.hasOwnProperty.call(NO_ACCOUNT_STATEMENTS, b)) { assert.equal(v, NO_ACCOUNT_STATEMENTS[b], b); continue; }
    if (RE.test(v)) hits.push(`${b}: ${copyKey(b, "off", false)}`);
  }
  assert.deepEqual(hits, []);
});
test("copy: with accounts ON the old free wording is still used", () => {
  assert.equal(copyKey("privacy_body", "off", true), "privacy_body_free");
  assert.equal(copyKey("privacy_body", "off", false), "privacy_body_free_noacct");
  assert.equal(copyKey("privacy_body", "demo", false), "privacy_body");
});
