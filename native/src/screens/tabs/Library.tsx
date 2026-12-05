import React from "react";
import { Image, View } from "react-native";
import { useApp } from "../../state/AppContext";
import { accessFor, moneyOn, monetizationOf } from "../../core/entitlements";
import { formatTime } from "../../core/time";
import { myListItem } from "../../core/episodes";
import { t, tm } from "../../data/copy";
import { posterSource } from "../../data/media";
import { GlassButton, GlassCard, GlassIcon, GlassListRow, GlassText, space } from "../../components/glass";
import { continueWatching, formatTimeLeft, unlockedEpisodes } from "./logic";
import { Scaffold } from "./Scaffold";

export function Library({ onOpen, onBrowse }: { onOpen: (n: number, from: "home") => void; onBrowse: () => void }) {
  const { catalog, view, now } = useApp();
  const cont = continueWatching(catalog, view, now());
  const unlocked = moneyOn(monetizationOf(catalog)) ? unlockedEpisodes(catalog, view, now()) : []; // no "Unlocked" section in the free launch
  const listTarget = myListItem(catalog, view, now());
  const liked = catalog.episodes.filter((e) => view.likes.includes(e.n));
  const seriesPoster = posterSource(catalog.series.poster) ?? posterSource(catalog.episodes.find((e) => e.poster)?.poster);
  const empty = !cont && unlocked.length === 0 && !listTarget && liked.length === 0;

  return (
    <Scaffold title={t("library_title_native")} testID="library-scroll">
      {listTarget ? (
        <View style={{ gap: space[2] }} testID="library-mylist">
          <GlassText variant="title3" accessibilityRole="header" style={{ fontWeight: "700" }}>{t("library_mylist_heading")}</GlassText>
          <GlassCard tint="dark" blur={false} padding={space[3]} onPress={() => onOpen(listTarget.n, "home")} accessibilityLabel={`${catalog.series.title ?? ""}, ${t("library_mylist_series")}`}>
            <View style={{ flexDirection: "row", gap: space[3], alignItems: "center" }}>
              {seriesPoster ? <Image source={seriesPoster} accessible={false} style={{ width: 60, height: 90, borderRadius: 10 }} /> : null}
              <View style={{ flex: 1, gap: 2 }}>
                <GlassText variant="headline">{catalog.series.title ?? ""}</GlassText>
                <GlassText variant="footnote" muted>{t("library_mylist_series")}{catalog.series.genre ? ` · ${catalog.series.genre}` : ""}</GlassText>
              </View>
              <GlassIcon name="chevronRight" size={20} color="#dcd9e2" />
            </View>
          </GlassCard>
        </View>
      ) : null}
      {cont ? (
        <View style={{ gap: space[2] }}>
          <GlassText variant="title3" accessibilityRole="header" style={{ fontWeight: "700" }}>{t("library_continue_heading")}</GlassText>
          <GlassCard tint="dark" blur={false} padding={space[1]}>
            <GlassListRow
              icon="play"
              title={t("ep_label_title", { n: cont.episode.n, title: cont.episode.title ?? "" })}
              subtitle={formatTimeLeft(cont.leftSec) || formatTime(cont.positionSec)}
              onPress={() => onOpen(cont.episode.n, "home")}
            />
          </GlassCard>
        </View>
      ) : null}
      {unlocked.length > 0 ? (
        <View style={{ gap: space[2] }}>
          <GlassText variant="title3" accessibilityRole="header" style={{ fontWeight: "700" }}>{t("library_unlocked_heading")}</GlassText>
          <GlassCard tint="dark" blur={false} padding={space[1]}>
            {unlocked.map((e) => (
              <GlassListRow
                key={e.n}
                icon="unlock"
                title={t("ep_label_title", { n: e.n, title: e.title ?? "" })}
                subtitle={e.durationSec ? formatTime(e.durationSec) : undefined}
                tag={accessFor(catalog, e, view.entitlements, now()) === "unlocked" ? "unlocked" : undefined}
                onPress={() => onOpen(e.n, "home")}
              />
            ))}
          </GlassCard>
        </View>
      ) : null}
      {liked.length > 0 ? (
        <View style={{ gap: space[2] }} testID="library-liked">
          <GlassText variant="title3" accessibilityRole="header" style={{ fontWeight: "700" }}>{t("library_liked_heading")}</GlassText>
          <GlassCard tint="dark" blur={false} padding={space[1]}>
            {liked.map((e) => (
              <GlassListRow key={e.n} icon="heart" title={t("ep_label_title", { n: e.n, title: e.title ?? "" })}
                subtitle={e.durationSec ? formatTime(e.durationSec) : undefined} onPress={() => onOpen(e.n, "home")} />
            ))}
          </GlassCard>
        </View>
      ) : null}
      {empty ? (
        <GlassCard tint="dark" padding={space[6]} contentStyle={{ alignItems: "center", gap: space[3] }} testID="library-empty">
          <GlassIcon name="library" size={40} color="#ffffff" />
          <GlassText variant="title3" accessibilityRole="header" style={{ fontWeight: "700", textAlign: "center" }}>{t("library_empty_title")}</GlassText>
          <GlassText variant="body" muted style={{ textAlign: "center" }}>{tm("library_empty_body", monetizationOf(catalog))}</GlassText>
          <GlassButton label={t("library_empty_cta")} icon="play" onPress={onBrowse} />
        </GlassCard>
      ) : null}
      <GlassText variant="caption" muted>{t("ai_badge_series")}</GlassText>
    </Scaffold>
  );
}
