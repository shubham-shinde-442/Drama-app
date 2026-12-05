import React from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "../../state/AppContext";
import { homeTabs } from "../../core/home";
import type { HomeSub, NavState } from "../../core/navStack";
import { t } from "../../data/copy";
import { LogoLockup } from "../../components/brand/Logo";
import { GlassIcon } from "../../components/glass/GlassIcon";
import { SubTabs } from "../../components/dc";
import { MAX_FONT_MULTIPLIER, MIN_TOUCH, type as typeScale } from "../../theme/glass";
import { appMaxWidth, c, r, sp } from "../../theme/tokens";
import type { Dispatch, ScreenProps } from "../Root";
import { Popular } from "./Popular";
import { NewTab } from "./NewTab";
import { Ranking } from "./Ranking";
import { Categories } from "./Categories";

/** Props every Home sub-screen gets. `scrollTop` bumps when the Home tab is re-tapped (scroll to top). */
export interface HomeSubProps { dispatch: Dispatch; nav: NavState; scrollTop: number }
export const HOME_SUB_LABEL_KEYS: Record<HomeSub, string> = { popular: "home_tab_popular", new: "home_tab_new", ranking: "home_tab_ranking", categories: "home_tab_categories" };
const SUBS: Record<HomeSub, (p: HomeSubProps) => React.ReactElement | null> = { popular: Popular, new: NewTab, ranking: Ranking, categories: Categories };
/** The sub-tab to show: the nav's one if the catalog offers it (Ranking only with ranking data, Q4), else Popular. Pure. */
export const visibleHomeSub = (sub: HomeSub, offered: readonly string[]): HomeSub => (offered.includes(sub) ? sub : "popular");

/** Home tab root (Main board): header (logo, search field link) + sub-tabs + the sub-screen. */
export function HomeTab({ dispatch, nav, scrollTop }: ScreenProps<"root">) {
  const { fullCatalog, layout } = useApp();
  const insets = useSafeAreaInsets();
  const offered = homeTabs(fullCatalog) as HomeSub[];
  const sub = visibleHomeSub(nav.homeSub, offered);
  const Sub = SUBS[sub];
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingTop: insets.top + sp[2], paddingHorizontal: sp[4], gap: sp[3], width: "100%", maxWidth: layout === "phone" ? appMaxWidth : undefined, alignSelf: "center" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: sp[3] }}>
          <LogoLockup size={32} />
          <Pressable
            accessibilityRole="search"
            accessibilityLabel={t("search_open_aria")}
            onPress={() => dispatch({ type: "push", screen: { name: "search" } })}
            style={({ pressed }) => ({ flex: 1, minHeight: MIN_TOUCH, borderRadius: r.pill, paddingHorizontal: sp[4], flexDirection: "row", alignItems: "center", gap: sp[2], backgroundColor: pressed ? c.surface2 : c.surface })}
          >
            <GlassIcon name="search" size={20} color={c.textMuted} />
            <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} numberOfLines={1} style={{ ...typeScale.text, color: c.textMuted, flexShrink: 1 }}>{t("search_hint")}</Text>
          </Pressable>
        </View>
      </View>
      <SubTabs items={offered.map((s) => ({ id: s, label: t(HOME_SUB_LABEL_KEYS[s]) }))} current={sub} accessibilityLabel={t("home_sections_aria")} onSelect={(id) => dispatch({ type: "homeSub", sub: id as HomeSub })} />
      <View style={{ flex: 1 }}>
        <Sub dispatch={dispatch} nav={nav} scrollTop={scrollTop} />
      </View>
    </View>
  );
}

