// Caught-up end card (W2-37 N-PLAYER-END, spec 2.12 C-endcard, board C-endcard.dc.html). Rendered by the Player at the
// end of the last released episode `n`. Back ("Back to Home") -> onClose; "Watch again from Episode 1" -> onReplay(first);
// Remind me toggles a reminder for the next unreleased episode. Whole series out and watched: eyebrow "Episode 6 of 6",
// no next line, no Remind me (DEFAULT). No paywall, no follow link. Decisions in the pure helpers (__tests__/endCard.test.ts).
import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Pressable, ScrollView, Text, View, findNodeHandle } from "react-native";
import { useApp } from "../../state/AppContext";
import { useReminderToggle } from "../../state/useReminder";
import { endCard, type EndCard as EndCardData } from "../../core/detail";
import { allSeries } from "../../core/catalog";
import type { CatalogV3 } from "../../core/types";
import type { DeviceState } from "../../core/device";
import { t } from "../../data/copy";
import { AiChip, focusRingOverlay, pressScale } from "../../components/dc";
import { GlassIcon } from "../../components/glass/GlassIcon";
import { useGlassA11y } from "../../components/glass/a11y";
import { MAX_FONT_MULTIPLIER, type as typeScale } from "../../theme/glass";
import { appMaxWidth, c, r, sp } from "../../theme/tokens";
import { formatReleaseDate } from "../home/NewTab";

// ---------- pure helpers ----------

export interface EndCardView {
  data: EndCardData;
  /** Sentence case (uppercased by style only): "ROOM 12 · Episode 3 of 6", or "Episode 6 of 6" when all are watched. */
  eyebrow: string;
  /** "Episode 4 · " + date split around the date (date drawn in mint); null when there is no next line. */
  nextLine: { before: string; date: string; after: string; a11y: string } | null;
  /** Episode the Remind me toggle is for; null = no toggle. */
  remindN: number | null;
  /** "Watch again from Episode N" target; null = no button. */
  againN: number | null;
}

const MARK = "\u0000";
/** Splits a formatted template around one inserted value (so the value can be styled), wherever the template puts it. */
export function splitAround(key: string, vars: Record<string, string | number>, slot: string, value: string): { before: string; date: string; after: string } {
  const s = t(key, { ...vars, [slot]: MARK });
  const i = s.indexOf(MARK);
  return i < 0 ? { before: s, date: "", after: "" } : { before: s.slice(0, i), date: value, after: s.slice(i + MARK.length) };
}

/** The caught-up card for episode n of seriesId, or null when it is not a caught-up moment (unknown, or next is playable). */
export function endCardView(catalog: CatalogV3 | null | undefined, state: DeviceState | null | undefined, now: number, seriesId: string, n: number, locale?: string): EndCardView | null {
  const data = endCard(catalog, state, now, seriesId, n);
  if (!data) return null;
  const title = allSeries(catalog).find((s) => s.id === seriesId)?.title ?? "";
  const eyebrow = data.allWatched || !title
    ? t("player_ep_of", { n: data.n, total: data.total })
    : t("end_eyebrow", { series: title, n: data.n, total: data.total });
  let nextLine: EndCardView["nextLine"] = null;
  if (data.next && !data.allWatched) {
    const date = formatReleaseDate(data.next.releaseDate, now, locale) ?? t("new_date_tba");
    nextLine = { ...splitAround("end_next_line", { n: data.next.n }, "date", date), a11y: t("end_next_line", { n: data.next.n, date }) };
  }
  return { data, eyebrow, nextLine, remindN: nextLine && data.next ? data.next.n : null, againN: data.againN };
}

// ---------- component ----------

export interface EndCardProps {
  seriesId: string;
  /** The episode that just ended (the last released one). */
  n: number;
  /** Not used by the caught-up card (UpNext uses it); part of the shared end-of-episode contract. */
  onPlayNext: (n: number) => void;
  /** "Watch again from Episode 1": the Player opens this episode. */
  onReplay: (n: number) => void;
  /** Back ("Back to Home"): the Player leaves (its Back behaviour). */
  onClose: () => void;
}

/** Moves screen-reader focus to the heading once the card is shown (the single announcement of the card). */
function useFocusOnMount() {
  const ref = useRef<any>(null);
  useEffect(() => {
    const id = setTimeout(() => { const h = ref.current ? findNodeHandle(ref.current) : null; if (h) AccessibilityInfo.setAccessibilityFocus(h); }, 350);
    return () => clearTimeout(id);
  }, []);
  return ref;
}

/** C-endcard overlay. Renders nothing when episode n is not the end of the released episodes. */
export function EndCard({ seriesId, n, onReplay, onClose }: EndCardProps): React.ReactElement | null {
  const { state, fullCatalog, now } = useApp();
  const { reduceMotion } = useGlassA11y();
  const v = endCardView(fullCatalog, state, now(), seriesId, n);
  const remind = useReminderToggle(seriesId, v?.remindN ?? 0); // hooks run unconditionally; only rendered when remindN is set
  const head = useFocusOnMount();
  if (!v) return null;
  return (
    <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.78)" }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingHorizontal: sp[6], paddingTop: 110, paddingBottom: 100 }}>
        <View style={{ width: "100%", maxWidth: appMaxWidth, alignSelf: "center", alignItems: "center", gap: 14 }}>
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityLabel={v.eyebrow} style={[typeScale.meta, { color: "#e4dfeb", textTransform: "uppercase", letterSpacing: 0.8, textAlign: "center" }]}>{v.eyebrow}</Text>
          <View ref={head} collapsable={false} accessible accessibilityRole="header">
            <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.title, { color: c.onVideo, textAlign: "center" }]}>{t("end_caught_up")}</Text>
          </View>
          {v.nextLine ? (
            <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityLabel={v.nextLine.a11y} style={[typeScale.subhead, { color: "#e4dfeb", textAlign: "center" }]}>
              {v.nextLine.before}<Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={{ color: c.soon }}>{v.nextLine.date}</Text>{v.nextLine.after}
            </Text>
          ) : null}
          {v.remindN !== null ? (
            <Btn testID="end-remind" kind="primary" toggle={remind.on} icon={remind.on ? "check" : "clock"} label={remind.label} a11yLabel={remind.a11yLabel} reduceMotion={reduceMotion} onPress={() => { void remind.toggle(); }} />
          ) : null}
          {v.againN !== null ? (
            <Btn testID="end-again" kind={v.remindN !== null ? "secondary" : "primary"} icon="play" label={t("end_watch_again")} reduceMotion={reduceMotion} onPress={() => onReplay(v.againN as number)} />
          ) : null}
        </View>
      </ScrollView>
      <Pressable testID="end-back" accessibilityRole="button" accessibilityLabel={t("end_back_home_aria")} onPress={onClose} hitSlop={4}
        style={({ pressed }) => ({ position: "absolute", top: 54, left: sp[2], minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: r.pill, backgroundColor: pressed ? c.surface2 : "transparent" })}>
        <GlassIcon name="close" size={24} color={c.onVideo} />
      </Pressable>
      <View style={{ position: "absolute", left: sp[6], bottom: 50 }}><AiChip size="lg" /></View>
    </View>
  );
}

function Btn({ label, a11yLabel, kind, icon, toggle, onPress, reduceMotion, testID }: {
  label: string; a11yLabel?: string; kind: "primary" | "secondary"; icon: "play" | "clock" | "check"; toggle?: boolean; onPress: () => void; reduceMotion: boolean; testID: string;
}) {
  const [focused, setFocused] = useState(false);
  const primary = kind === "primary";
  const radius = primary ? r.pill : r.md;
  const fg = primary ? c.onPrimary : c.text;
  return (
    <Pressable
      testID={testID}
      accessibilityRole={toggle === undefined ? "button" : "togglebutton"}
      accessibilityLabel={a11yLabel ?? label}
      accessibilityState={toggle === undefined ? undefined : { checked: toggle }}
      onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      style={{ width: "100%", marginTop: primary ? sp[2] : 0 }}
    >
      {({ pressed }) => (
        <View style={{ transform: [{ scale: pressScale(pressed, reduceMotion) }] }}>
          <View style={{
            minHeight: primary ? 52 : 48, borderRadius: radius, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: sp[2], paddingHorizontal: sp[4], flexWrap: "wrap",
            backgroundColor: primary ? (pressed ? c.primaryPressed : c.primary) : pressed ? c.surface2 : "transparent",
            borderWidth: primary ? 0 : 1, borderColor: c.border,
          }}>
            <GlassIcon name={icon} size={18} color={fg} filled={icon === "play"} />
            <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[primary ? typeScale.headline : typeScale.textLg, { color: fg, textAlign: "center" }]}>{label}</Text>
          </View>
          {focused ? <View pointerEvents="none" style={focusRingOverlay(radius)} /> : null}
        </View>
      )}
    </Pressable>
  );
}
