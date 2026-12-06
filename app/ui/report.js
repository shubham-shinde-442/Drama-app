// Report sheet (spec 2.14, board C-report, Q12) (W2-19). Sheet module: render(sheetsRoot, ctx, {name, seriesId, n?, opener?, inertEls}) -> kit sheet handle.
// n absent (Series detail / Me) -> "Report a problem" and a series-only mail. The app sends nothing: Send is a mailto: link built by
// core/report.js (series id, episode, reason, and the details only if typed). Copy puts the address on the clipboard ("Address copied").
import { h, uid } from "./kit.js";
import { createSheet } from "../dialog.js";
import { REPORT_EMAIL, REPORT_REASONS, buildReportMailto } from "../core/report.js";

/** Copy text with the {address} slot split out, so the address can be bold without English literals: [before, after]. */
export function splitAround(s, mark = "\u0000") {
  const i = s.indexOf(mark);
  return i < 0 ? [s, ""] : [s.slice(0, i), s.slice(i + mark.length)];
}

/** Clipboard write; resolves true on success, false when unavailable or refused. */
export function copyText(text) {
  const c = globalThis.navigator && globalThis.navigator.clipboard;
  if (!c || typeof c.writeText !== "function") return Promise.resolve(false);
  return Promise.resolve().then(() => c.writeText(text)).then(() => true, () => false);
}

export function render(root, ctx, params = {}) {
  const { t } = ctx;
  const n = Number.isInteger(params.n) ? params.n : null;
  const seriesId = typeof params.seriesId === "string" ? params.seriesId : null;
  const sheet = createSheet({
    title: n !== null ? t("report_title_ep", { n }) : t("report_a_problem"),
    closeLabel: t("close"),
    inertEls: params.inertEls || [],
    onClose: () => sheet.el.remove(),
  });
  sheet.el.classList.add("rs-scrim");
  sheet.sheet.classList.add("rs-sheet");

  let reason = REPORT_REASONS[0];
  const name = uid("rs-reason");
  const radios = REPORT_REASONS.map((r) => {
    const input = h("input", { type: "radio", class: "kit-radio__input", name, value: r, checked: r === reason });
    input.checked = r === reason;
    input.addEventListener("change", () => { if (input.checked) { reason = r; update(); } });
    return h("label", { class: "rs-reason" }, input, h("span", { class: "rs-reason__label" }, t("report_reason_" + r)));
  });
  const group = h("fieldset", { class: "rs-group" }, h("legend", { class: "rs-label" }, t("report_question")), radios);

  const did = uid("rs-details");
  const details = h("textarea", { id: did, class: "rs-details", rows: "2" });
  details.value = "";
  details.addEventListener("input", () => update());

  const send = h("a", { class: "kit-btn kit-btn--primary rs-send" }, t("report_send"));
  function update() {
    const url = buildReportMailto({ email: REPORT_EMAIL, seriesId, n, reason, details: details.value });
    if (url) { send.setAttribute("href", url); send.removeAttribute("aria-disabled"); }
    else { send.removeAttribute("href"); send.setAttribute("aria-disabled", "true"); }
  }
  update();

  const [before, after] = splitAround(t("report_fallback_line", { address: "\u0000" }));
  const fallback = h("div", { class: "rs-fallback" },
    h("p", { class: "rs-fallback__text" },
      before.trim() ? h("span", { class: "rs-fallback__lead" }, before.trim()) : null,
      h("span", { class: "rs-fallback__address" }, REPORT_EMAIL),
      after.trim() ? h("span", { class: "rs-fallback__lead" }, after.trim()) : null),
    h("button", { type: "button", class: "kit-btn kit-btn--secondary rs-copy", onclick: () => {
      copyText(REPORT_EMAIL).then((ok) => { if (ok) ctx.toast(t("toast_address_copied")); });
    } }, t("copy")));

  sheet.body.append(group, h("label", { class: "rs-label", for: did }, t("report_details")), details, send, fallback);
  root.append(sheet.el);
  sheet.open(params.opener || (root.ownerDocument || document).activeElement);
  return sheet;
}
