import React, { useEffect } from "react";
import { Pressable, Share, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { useApp } from "../state/AppContext";
import { t } from "../data/copy";
import { DcSheet } from "../components/dc";
import { MAX_FONT_MULTIPLIER, type as typeScale } from "../theme/glass";
import { c, hit, r, sp } from "../theme/tokens";
import type { SheetProps } from "./Root";

// C-share (spec 2.15, W2-39). Decisions are the pure helpers below (tested in __tests__/reportSheet.test.ts).
//
// Q8 (DEFAULT): native has no public app URL until hosting exists, so there is nothing to share and the Share entry
// must stay hidden. NATIVE_APP_URL is null today: if the sheet is dispatched anyway (e.g. an entry not gated yet),
// it closes itself at once and draws nothing, so nav state never keeps an invisible sheet open. Setting a real
// https URL here turns the sheet on: system share first (spec order), plus Copy link -> "Link copied".

/** Public base URL of the web app (no trailing slash). null = no URL yet (Q8): Share is hidden on native. */
export const NATIVE_APP_URL: string | null = null;
const SERIES_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/;
/** The configured base, or null unless it is an https URL. */
export const appBase = (appUrl: string | null | undefined = NATIVE_APP_URL): string | null =>
  typeof appUrl === "string" && /^https:\/\/[^\s/?#]+(\/[^\s?#]*)?$/.test(appUrl) ? appUrl.replace(/\/+$/, "") : null;
/** True when a Share control may be shown on native (spec 2.15 acceptance: none without a shareable URL). */
export const canShareNative = (appUrl: string | null | undefined = NATIVE_APP_URL): boolean => appBase(appUrl) !== null;
/** Link for a series or one episode, in the web app's hash routes (#/series/<id>, #/watch/<id>/<n>); null without an app URL or for a bad id. */
export function shareLink(seriesId: unknown, n?: unknown, appUrl: string | null | undefined = NATIVE_APP_URL): string | null {
  const base = appBase(appUrl);
  if (!base || typeof seriesId !== "string" || !SERIES_RE.test(seriesId)) return null;
  const ep = typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 9999 ? n : null;
  return ep === null ? `${base}/#/series/${seriesId}` : `${base}/#/watch/${seriesId}/${ep}`;
}
/** Copy the link; resolves to the toast text ("Link copied"), or null when copying failed (no toast then). */
export async function copyShareLink(link: string, setString: (s: string) => Promise<boolean> = Clipboard.setStringAsync): Promise<string | null> {
  try { return (await setString(link)) ? t("toast_link_copied") : null; } catch { return null; }
}

function Action({ label, primary, onPress, testID }: { label: string; primary?: boolean; onPress: () => void; testID: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}>
      {({ pressed }) => (
        <View style={{ minHeight: hit.btnLg, borderRadius: r.pill, alignItems: "center", justifyContent: "center", paddingHorizontal: sp[4],
          backgroundColor: primary ? (pressed ? c.primaryPressed : c.primary) : (pressed ? c.disabledBg : c.surface2) }}>
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.headline, { color: primary ? c.onPrimary : c.text }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function ShareSheet({ params, dispatch }: SheetProps<"share">): React.ReactElement | null {
  const { seriesCatalogOf, announce } = useApp();
  const link = shareLink(params.seriesId, params.n);
  const close = () => dispatch({ type: "sheet", sheet: null });
  useEffect(() => { if (!link) dispatch({ type: "sheet", sheet: null }); }, [link, dispatch]);
  if (!link) return null;
  const title = seriesCatalogOf(params.seriesId)?.series.title ?? "";
  const preview = typeof params.n === "number" ? t("share_preview", { series: title, n: params.n }) : title;
  const share = () => { Share.share({ message: link, url: link }).catch(() => {}); };
  const copy = () => { copyShareLink(link).then((msg) => { if (msg) announce(msg); }); };
  return (
    <DcSheet visible onClose={close} title={t("share_title")}>
      <View testID="share-sheet" style={{ gap: sp[3], paddingBottom: sp[2] }}>
        {preview ? <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.text, { color: c.text }]}>{preview}</Text> : null}
        <Text selectable allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.footnote, { color: c.textMuted }]}>{link}</Text>
        <Action testID="share-system" label={t("share_system")} primary onPress={share} />
        <Action testID="share-copy" label={t("share_copy")} onPress={copy} />
      </View>
    </DcSheet>
  );
}
