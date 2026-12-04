import { compositeOver, compositeStack, contrastRatio, labelContainsVisible, MIN_TEXT_CONTRAST, MIN_UI_CONTRAST, WORST_BACKGROUNDS } from "../theme/glass";
import { AUTH_BORDER, AUTH_ERROR, AUTH_FIELD_LAYERS, AUTH_MUTED, AUTH_SCRIM, AUTH_TEXT } from "../core/authContrast";
import { ta } from "../data/copyAuth";
import { otpAutoSubmits } from "../core/authOtp";

const backdrop = compositeOver(AUTH_SCRIM, "#ffffff"); // worst-case bright poster pixel under the scrim
const field = (bg: string) => compositeStack([...AUTH_FIELD_LAYERS], bg);

test("backdrop text roles reach 4.5:1 on the worst-case white pixel", () => {
  const rows = { text: AUTH_TEXT, muted: AUTH_MUTED, error: AUTH_ERROR, banner_and_legal: AUTH_MUTED };
  for (const [name, fg] of Object.entries(rows)) {
    const r = contrastRatio(fg, backdrop);
    // eslint-disable-next-line no-console
    console.log(`auth backdrop ${name} ${fg} on ${backdrop}: ${r.toFixed(2)}:1`);
    expect(r).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
  }
});
test("demo banner and error summary (on dark glass) reach 4.5:1 over white and black frames", () => {
  for (const bg of WORST_BACKGROUNDS) for (const fg of [AUTH_TEXT, AUTH_ERROR, "#ffc94d"]) expect(contrastRatio(fg, field(bg))).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
});
test("input border reaches 3:1 against the field and the backdrop", () => {
  for (const bg of WORST_BACKGROUNDS) {
    expect(contrastRatio(AUTH_BORDER, field(bg))).toBeGreaterThanOrEqual(MIN_UI_CONTRAST);
    expect(contrastRatio(AUTH_BORDER, compositeOver(AUTH_SCRIM, bg))).toBeGreaterThanOrEqual(MIN_UI_CONTRAST);
  }
});
test("close button name contains its visible label", () => {
  expect(ta("a11y_close")).toBe("Close");
  expect(labelContainsVisible(`${ta("a11y_close")}, ${ta("close_hint")}`, ta("a11y_close"))).toBe(true);
});
test("auto-submit fires only when the 6th digit arrives", () => {
  expect(otpAutoSubmits("12345", "123456")).toBe(true);
  expect(otpAutoSubmits("", "123456")).toBe(true); // paste / autofill
  expect(otpAutoSubmits("123456", "123456")).toBe(false);
  expect(otpAutoSubmits("1234", "12345")).toBe(false);
});
test("lockout, checking and resend copy is explicit", () => {
  expect(ta("otp_checking")).toBe("Checking code");
  expect(ta("otp_locked", { s: 60 })).toMatch(/60 seconds/);
  expect(ta("otp_locked", { s: 60 })).toMatch(/locked/i);
  expect(ta("resend_wait_note").length).toBeGreaterThan(10); // timer is not the only information
  expect(ta("resend_ready")).toBeTruthy();
});
test("tagline unchanged", () => { expect(ta("welcome_tagline")).toBe("Short dramas. One room. Twelve doors."); });

test("Reduce Transparency auth screen (solid app bg, solid field): text roles >= 4.5, border >= 3", () => {
  const bg = "#0d0b12"; // c.bg: AuthShell draws no poster/scrim when Reduce Transparency is on
  const fieldSolid = "#221e2b"; // GlassSurface dark fallback
  for (const fg of [AUTH_TEXT, AUTH_MUTED, AUTH_ERROR]) {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    expect(contrastRatio(fg, fieldSolid)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
  }
  expect(contrastRatio(AUTH_BORDER, bg)).toBeGreaterThanOrEqual(MIN_UI_CONTRAST);
  expect(contrastRatio(AUTH_BORDER, fieldSolid)).toBeGreaterThanOrEqual(MIN_UI_CONTRAST);
});
test("toast text on toast background >= 4.5:1", () => {
  expect(contrastRatio("#111111", "#f7f5fa")).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
});
