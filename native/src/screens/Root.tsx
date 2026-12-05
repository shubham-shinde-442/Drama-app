import React, { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, View } from "react-native";
import { AppProvider, useApp } from "../state/AppContext";
import { moneyOn, monetizationOf } from "../core/entitlements";
import { initialNav, navReduce, type NavEvent, type NavState, type Tab } from "../core/nav";
import { t } from "../data/copy";
import { Toast } from "../components/ui";
import { isLastPlayable } from "../core/episodes";
import { Home } from "./Home";
import { SeriesDetail } from "./SeriesDetail";
import { Library } from "./tabs/Library";
import { Profile } from "./tabs/Profile";
import { Settings } from "./tabs/Settings";
import { AuthFlow } from "./auth";
import { accountsEnabled } from "../core/accounts";
import { GlassTabBar, type GlassTabItem } from "../components/glass";
import { PlayerScreen } from "./Player";
import { Paywall } from "./Paywall";
import { CatalogError, EndScreen, Legal } from "./Simple";
import { c } from "../theme/tokens";

const TABS = (): GlassTabItem<Tab>[] => [
  { key: "home", label: t("tab_home"), icon: "home" },
  { key: "library", label: t("tab_library"), icon: "library" },
  { key: "profile", label: t("tab_profile"), icon: "profile" },
];

export function Root() {
  return (
    <AppProvider fallback={(err, retry) => <CatalogError message={err} onRetry={retry} />}>
      <Shell />
    </AppProvider>
  );
}

/** All navigation decisions live in core/nav.ts (pure, tested). This component only holds the state and runs the effects. */
function Shell() {
  const { catalog, store, sid, now, announce, toast } = useApp();
  const [nav, setNav] = useState<NavState>(initialNav);
  const navRef = useRef(nav);

  const dispatch = useCallback((e: NavEvent) => {
    const r = navReduce(navRef.current, e, { catalog, entitlements: store.entitlements(sid), now: now() });
    navRef.current = r.state;
    setNav(r.state);
    for (const fx of r.effects) {
      if (fx.type === "announce") announce(t(fx.key, fx.vars));
      else if (fx.type === "grantWeekly") store.grantWeekly();
      else store.grantEpisode(sid, fx.n);
    }
    return r;
  }, [catalog, store, sid, now, announce]);

  // Android hardware back / future parity: close the paywall first, then Terms/Privacy, then leave the screen.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => dispatch({ type: "back" }).handled === true);
    return () => sub.remove();
  }, [dispatch]);

  const { screen, tab, restoreN } = nav;
  // Free launch: the paywall is never rendered when monetization is "off" (the reducer never opens it either; this is the second guard).
  const paywall = moneyOn(monetizationOf(catalog)) ? nav.paywall : null;
  const home = () => dispatch({ type: "home" });
  const openEpisode = (n: number) => { dispatch({ type: "open", n }); };
  const openLegal = (k: "terms" | "privacy") => { dispatch({ type: "legal", kind: k }); };

let body: React.ReactNode;
  if (screen.name === "watch") {
    const ep = catalog.episodes.find((e) => e.n === screen.n);
    body = ep ? (
      <PlayerScreen episode={ep} isLast={isLastPlayable({ catalog, currentN: ep.n, entitlements: store.entitlements(sid), now: now() })} suspended={!!paywall} onBack={home} onEnded={(n) => dispatch({ type: "ended", n })} onPickEpisode={openEpisode} />
    ) : null;
  } else if (screen.name === "end") {
    body = <EndScreen onAgain={() => dispatch({ type: "again" })} onHome={home} />;
  } else if (screen.name === "terms" || screen.name === "privacy") {
    body = <Legal kind={screen.name} onBack={() => dispatch({ type: "legalBack" })} />;
  } else if (screen.name === "series") {
    body = <SeriesDetail onBack={home} onOpen={openEpisode} />;
  } else if (screen.name === "settings") {
    body = <Settings onBack={home} />;
  } else if (screen.name === "auth" && accountsEnabled()) {
    body = <AuthFlow initialMode={screen.mode} onDone={() => { dispatch({ type: "tab", tab: "profile" }); home(); }} onClose={home} onOpenLegal={openLegal} />;
  } else if (tab === "library") {
    body = <Library onOpen={openEpisode} onBrowse={() => dispatch({ type: "tab", tab: "home" })} />;
  } else if (tab === "profile") {
    body = <Profile onOpenAuth={(mode) => dispatch({ type: "auth", mode })} onOpenSettings={() => dispatch({ type: "settings" })} onLegal={openLegal} />;
  } else {
    body = <Home restoreN={restoreN} onOpen={openEpisode} onLegal={openLegal} onOpenProfile={() => dispatch({ type: "tab", tab: "profile" })} onOpenSeries={() => dispatch({ type: "series" })} />;
  }
  // Tab bar only on the three tab screens, never over the player, paywall, end screen, legal, settings or auth.
  const showTabs = screen.name === "home" && !paywall;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {body}
      {showTabs ? <GlassTabBar items={TABS()} selected={tab} onSelect={(k) => dispatch({ type: "tab", tab: k })} /> : null}
      {paywall ? <Paywall n={paywall.n} onClose={() => dispatch({ type: "closePaywall" })} onUnlocked={(kind) => dispatch({ type: "unlock", kind })} onLegal={openLegal} /> : null}
      <Toast text={toast} />
    </View>
  );
}
