// Playback sheet (spec 2.16, board C-speedcc) (W2-18). Sheet module: render(sheetsRoot, ctx, {name, opener?, inertEls}) -> kit sheet handle.
// Speed and caption language; each choice applies at once through store.setSetting (saved as the default: speed, captions, captionLang).
// Radios are buttons with role=radio + aria-checked (roving tabindex, arrows move and select); the ✓ on the selected one is aria-hidden.
import { h, icon, uid } from "./kit.js";
import { createSheet } from "../dialog.js";
import { SPEEDS } from "../core/device.js";

/** Caption languages the catalog can serve today (schema 3: one .vtt per episode, English). A language is drawn only
 * when its name exists in copy (lang_<code>), so a placeholder like "[LANGUAGE 2]" can never show. */
export const CAPTION_LANGS = ["en"];

/** 1 -> "1.0", 0.75 -> "0.75" (board "1.0x"). */
export const speedText = (v) => (Number.isInteger(v) ? v.toFixed(1) : String(v));

const has = (t, k) => { const s = t(k); return typeof s === "string" && s !== "" && s !== k; };

/** Languages with a name in copy: [{value, label}]. */
export function langOptions(t) {
  return CAPTION_LANGS.filter((c) => has(t, "lang_" + c)).map((c) => ({ value: c, label: t("lang_" + c) }));
}

/** role=radiogroup labelled by a visible label; options [{value, label}]; onPick(value) after a change. */
function radios({ label, options, value, onPick }) {
  const lid = uid("pb-label");
  const btns = options.map((o) => h("button", { type: "button", role: "radio", class: "pb-radio" },
    h("span", { class: "pb-radio__label" }, o.label), icon("check")));
  const set = (v, focus = false) => btns.forEach((b, i) => {
    const on = options[i].value === v;
    b.setAttribute("aria-checked", String(on)); b.setAttribute("tabindex", on ? "0" : "-1");
    if (on && focus) b.focus();
  });
  const pick = (i, focus) => { const v = options[i].value; set(v, focus); onPick(v); };
  btns.forEach((b, i) => {
    b.addEventListener("click", () => { if (b.getAttribute("aria-checked") !== "true") pick(i, false); });
    b.addEventListener("keydown", (ev) => {
      const k = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: btns.length - 1 }[ev.key];
      if (k === undefined) return;
      ev.preventDefault();
      pick((k + btns.length) % btns.length, true);
    });
  });
  set(options.some((o) => o.value === value) ? value : options[0].value);
  return h("div", { class: "pb-group" },
    h("span", { class: "pb-group__label", id: lid }, label),
    h("div", { class: "pb-radios", role: "radiogroup", "aria-labelledby": lid }, btns));
}

export function render(root, ctx, params = {}) {
  const { t, store } = ctx;
  const st = store.get().settings || {};
  const sheet = createSheet({
    title: t("playback_title"),
    closeLabel: t("close"),
    inertEls: params.inertEls || [],
    onClose: () => sheet.el.remove(),
  });
  sheet.el.classList.add("pb-scrim");
  sheet.sheet.classList.add("pb-sheet");

  const speed = radios({
    label: t("playback_speed"),
    options: SPEEDS.map((v) => ({ value: v, label: t("speed_value", { speed: speedText(v) }) })),
    value: st.speed,
    onPick: (v) => store.setSetting("speed", v),
  });
  const langs = langOptions(t);
  const ccValue = st.captions === false ? "off" : langs.some((l) => l.value === st.captionLang) ? st.captionLang : (langs[0] ? langs[0].value : "off");
  const captions = radios({
    label: t("playback_captions"),
    options: [{ value: "off", label: t("captions_off") }, ...langs],
    value: ccValue,
    onPick: (v) => {
      if (v === "off") { store.setSetting("captions", false); return; }
      store.setSetting("captionLang", v);
      store.setSetting("captions", true);
    },
  });

  sheet.body.append(speed, captions);
  root.append(sheet.el);
  sheet.open(params.opener || (root.ownerDocument || document).activeElement);
  return sheet;
}
