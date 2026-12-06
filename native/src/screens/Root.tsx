import React, { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, View } from "react-native";
import { AppProvider, SeriesScope, useApp } from "../state/AppContext";
import { useReminderSync } from "../state/useReminder";
import { moneyOn, monetizationOf } from "../core/entitlements";
import { initialNav, navReduce2, paywallVisible, showTabBar, topOf, type NavEvent, type NavResult, type NavState, type Screen, type Sheet, type Tab } from "../core/navStack";
import { isLastPlayable } from "../core/episodes";
import { accountsEnabled } from "../core/accounts";
import { t } from "../data/copy";
import { Toast } from "../components/ui";
import { GlassTabBar, shellTabItems } from "../components/glass/GlassTabBar";
import { c } from "../theme/tokens";
import { StackView } from "./StackView";
// Legacy screens, re-registered through the thin adapters below (their own WPs replace them; not edited here).
import { SeriesDetail } from "./SeriesDetail";
import { PlayerScreen } from "./Player";
import { EpisodesSheet } from "./EpisodesSheet";
import { ReportSheet } from "./ReportSheet";
import { Legal } from "./Simple";
import { Settings } from "./tabs/Settings";
import { AuthFlow } from "./auth";
import { Paywall } from "./Paywall";
// Wave 2c screens (stubs until their WPs land).
import { HomeTab } from "./home/HomeTab";
import { Genre } from "./home/Genre";
import { Search } from "./Search";
import { ForYou } from "./ForYou";
import { MyList } from "./tabs/MyList";
import { Me } from "./tabs/Me";
import { About } from "./me/About";
import { LoadError } from "./me/LoadError";
import { PlaybackSheet } from "./PlaybackSheet";
import { ShareSheet } from "./ShareSheet";
import { ResetSheet } from "./me/ResetSheet";
import { FirstRunSheet } from "./me/FirstRunSheet";

export type Dispatch = (e: NavEvent) => NavResult;
export type ScreenName = Screen["name"];
export type SheetKind = Sheet["kind"];
/**
 * Props of every registered screen: its params (the Screen entry), dispatch, the nav state (read-only: homeSub, restore)
 * and `scrollTop`, a counter that bumps when the active tab is re-tapped (spec 1.1: scroll to top).
 */
export type PropsFor<P extends Screen> = { params: P; dispatch: Dispatch; nav: NavState; scrollTop: number };
export type ScreenProps<N extends ScreenName = ScreenName> = PropsFor<Extract<Screen, { name: N }>>;
export type SheetProps<K extends SheetKind = SheetKind> = { params: Extract<Sheet, { kind: K }>; dispatch: Dispatch };

const back = (dispatch: Dispatch) => () => { dispatch({ type: "back" }); };
const closeSheet = (dispatch: Dispatch) => () => { dispatch({ type: "sheet", sheet: null }); };

// ---------- thin adapters for the legacy screens ----------
function SeriesScreen({ params, dispatch }: ScreenProps<"series">) {
  const id = params.seriesId;
  return <SeriesScope id={id}><SeriesDetail onBack={back(dispatch)} onOpen={(n) => dispatch({ type: "open", seriesId: id, n })} onSheet={(sheet) => dispatch({ type: "sheet", sheet })} /></SeriesScope>;
}
function WatchScreen(p: ScreenProps<"watch">) {
  return <SeriesScope id={p.params.seriesId}><WatchInner {...p} /></SeriesScope>;
}
function WatchInner({ params, dispatch, nav }: ScreenProps<"watch">) {
  const { catalog, sid, store, now } = useApp();
  const { seriesId, n } = params;
  const ep = sid === seriesId ? catalog.episodes.find((e) => e.n === n) : undefined;
  if (!ep) return null;
  return (
    <PlayerScreen dispatch={dispatch} sheetOpen={nav.sheet !== null}
      episode={ep}
      isLast={isLastPlayable({ catalog, currentN: ep.n, entitlements: store.entitlements(seriesId), now: now() })}
      suspended={paywallVisible(nav)}
      onBack={back(dispatch)}
      onEnded={(m) => dispatch({ type: "ended", seriesId, n: m })}
      onPickEpisode={(m) => dispatch({ type: "open", seriesId, n: m })}
    />
  );
}
function SettingsScreen({ dispatch }: ScreenProps<"settings">) {
  return <Settings onBack={back(dispatch)} dispatch={dispatch} />;
}
function LegalScreen({ params, dispatch }: ScreenProps<"terms" | "privacy">) {
  return <Legal kind={params.name} onBack={back(dispatch)} />;
}
function AuthScreen({ params, dispatch }: ScreenProps<"auth">) {
  const screen = params;
  // Accounts are off for the free launch: the reducer never pushes auth, and this second guard never renders it.
  if (!(screen.name === "auth" && accountsEnabled())) return null;
  return (
    <AuthFlow
      initialMode={screen.mode}
      onDone={() => { dispatch({ type: "back" }); dispatch({ type: "tab", tab: "me" }); }}
      onClose={back(dispatch)}
      onOpenLegal={(k) => dispatch({ type: "push", screen: { name: k } })}
    />
  );
}
function EpisodesSheetAdapter({ params, dispatch }: SheetProps<"episodes">) {
  const id = params.seriesId;
  return <SeriesScope id={id}><EpisodesSheet visible currentN={params.currentN ?? 0} onClose={closeSheet(dispatch)} onPick={(n) => dispatch({ type: "open", seriesId: id, n })} /></SeriesScope>;
}
function ReportSheetAdapter({ params, dispatch }: SheetProps<"report">) {
  const sheet = <ReportSheet visible episodeN={params.n ?? 0} seriesId={params.seriesId ?? null} reason={params.reason} onClose={closeSheet(dispatch)} />;
  return params.seriesId ? <SeriesScope id={params.seriesId}>{sheet}</SeriesScope> : sheet;
}

// ---------- registry ----------
/** The root screen of each tab. */
export const TAB_ROOTS: { [T in Tab]: React.ComponentType<ScreenProps<"root">> } = { home: HomeTab, foryou: ForYou, mylist: MyList, me: Me };
/** Every pushed screen name -> component ("root" resolves through TAB_ROOTS). */
export const SCREENS: { [N in Exclude<ScreenName, "root">]: React.ComponentType<PropsFor<Extract<Screen, { name: N }>>> } = {
  genre: Genre, shelf: Genre, search: Search, series: SeriesScreen, watch: WatchScreen,
  settings: SettingsScreen, about: About, terms: LegalScreen, privacy: LegalScreen, auth: AuthScreen,
};
/** Every sheet kind -> component (the sheet layer shows at most one). */
export const SHEETS: { [K in SheetKind]: React.ComponentType<SheetProps<K>> } = {
  episodes: EpisodesSheetAdapter, report: ReportSheetAdapter, share: ShareSheet, playback: PlaybackSheet, reset: ResetSheet, firstrun: FirstRunSheet,
};

export function Root() {
  return (
    <AppProvider fallback={(err, retry) => <LoadError message={err} onRetry={retry} />}>
      <Shell />
    </AppProvider>
  );
}

const noScroll = (): Record<Tab, number> => ({ home: 0, foryou: 0, mylist: 0, me: 0 });

/** All navigation decisions live in core/navStack.ts (pure, tested). This component holds the state, runs effects and renders. */
function Shell() {
  const { fullCatalog, seriesCatalogOf, store, now, announce, toast, dismissToast, firstRunPending } = useApp();
  useReminderSync(); // W2-07: reconcile scheduled reminder notifications with state (once, here)
  const [nav, setNav] = useState<NavState>(initialNav);
  const [scrollTop, setScrollTop] = useState(noScroll);
  const navRef = useRef(nav);

  const dispatch = useCallback<Dispatch>((e) => {
    const r = navReduce2(navRef.current, e, { catalog: fullCatalog, now: now(), entitlementsFor: (id) => store.entitlements(id) });
    if (r.state !== navRef.current) { navRef.current = r.state; setNav(r.state); }
    for (const fx of r.effects) {
      if (fx.type === "announce") announce(t(fx.key, fx.vars));
      else if (fx.type === "scrollTop") setScrollTop((s) => ({ ...s, [fx.tab]: s[fx.tab] + 1 }));
      else if (fx.type === "grantWeekly") store.grantWeekly();
      else store.grantEpisode(fx.seriesId, fx.n);
    }
    return r;
  }, [fullCatalog, store, now, announce]);

  // Android hardware back -> navStack back (sheet -> paywall -> pushed screen -> Home tab -> leave the app).
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => dispatch({ type: "back" }).handled === true);
    return () => sub.remove();
  }, [dispatch]);

  // First launch: the first-run sheet opens over Home once, after Home has rendered (spec 2.2).
  const firstRunOpened = useRef(false);
  useEffect(() => {
    if (firstRunPending && !firstRunOpened.current) { firstRunOpened.current = true; dispatch({ type: "sheet", sheet: { kind: "firstrun" } }); }
  }, [firstRunPending, dispatch]);

  const top = topOf(nav);
  const depth = nav.stacks[nav.tab].length;
  const common = { dispatch, nav, scrollTop: scrollTop[nav.tab] };
  let body: React.ReactNode;
  if (top.name === "root") {
    const TabRoot = TAB_ROOTS[nav.tab];
    body = <TabRoot params={top} {...common} />;
  } else {
    const C = SCREENS[top.name] as React.ComponentType<ScreenProps>;
    body = <C params={top} {...common} />;
  }
  let sheet: React.ReactNode = null;
  if (nav.sheet) {
    const S = SHEETS[nav.sheet.kind] as React.ComponentType<SheetProps>;
    sheet = <S params={nav.sheet} dispatch={dispatch} />;
  }
  // Money-on only (ADR-010 decision 7): with monetization "off" the reducer never opens it and this guard never renders it.
  const pw = nav.paywall && paywallVisible(nav) && moneyOn(monetizationOf(seriesCatalogOf(nav.paywall.seriesId))) ? nav.paywall : null;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StackView screenKey={`${nav.tab}:${depth}:${top.name}`} depth={depth} onBack={back(dispatch)}>{body}</StackView>
      {showTabBar(nav) ? <GlassTabBar items={shellTabItems()} selected={nav.tab} accessibilityLabel={t("nav_main_aria")} onSelect={(k) => dispatch({ type: "tab", tab: k })} /> : null}
      {pw ? (
        <SeriesScope id={pw.seriesId}>
          <Paywall n={pw.n} onClose={() => dispatch({ type: "closePaywall" })} onUnlocked={(kind) => dispatch({ type: "unlock", kind })} onLegal={(k) => dispatch({ type: "push", screen: { name: k } })} />
        </SeriesScope>
      ) : null}
      {sheet}
      <Toast toast={toast} onDismiss={dismissToast} />
    </View>
  );
}

