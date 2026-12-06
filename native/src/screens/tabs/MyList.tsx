import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Image, Pressable, ScrollView, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { ScreenProps } from "../Root";
import { useApp } from "../../state/AppContext";
import { followingRows, historyGroups, likedRows } from "../../core/library";
import { AiChip, SegmentTabs } from "../../components/dc";
import { PAGE_GUTTER, focusRingOverlay } from "../../components/dc/logic";
import { GlassIcon } from "../../components/glass/GlassIcon";
import { MAX_FONT_MULTIPLIER, MIN_TOUCH, type as typeScale } from "../../theme/glass";
import { appMaxWidth, c, hit, r, sp } from "../../theme/tokens";
import { t } from "../../data/copy";
import { artOf, tabBarSpace, useScrollTop } from "../home/Categories";
import {
  barWidth, clearAll, editingAfter, emptyView, followingView, groupLabel, headerAction, historyView, initialScroll, isSegment, likedView,
  rememberScroll, removeFollowing, removeLiked, segmentItems, tzOffsetMin, undoLabel, type Removal, type Segment,
} from "./myListLogic";


/** Progress track thickness (a bar shape, never holds text). */
const BAR_H = 4;

function Thumb({ poster, width, ai }: { poster: string | null; width: number; ai?: boolean }) {
  const src = artOf(poster);
  return (
    <View style={{ width, aspectRatio: 2 / 3, borderRadius: r.md, overflow: "hidden", backgroundColor: c.disabledBg }}>
      {src ? <Image source={typeof src === "string" ? { uri: src } : src} accessible={false} resizeMode="cover" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} /> : null}
      {ai ? <View style={{ position: "absolute", left: 4, bottom: 4 }}><AiChip size="sm" /></View> : null}
    </View>
  );
}

function Bar({ percent, label }: { percent: number; label: string }) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: percent }}
      style={{ height: BAR_H, borderRadius: BAR_H / 2, backgroundColor: c.border, overflow: "hidden" }}>
      <View style={{ width: barWidth(percent), height: BAR_H, borderRadius: BAR_H / 2, backgroundColor: c.text }} />
    </View>
  );
}

function IconButton({ label, icon, filled, onPress }: { label: string; icon: "close" | "heart"; filled?: boolean; onPress: () => void }) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      style={({ pressed }) => ({ width: MIN_TOUCH, height: MIN_TOUCH, alignItems: "center", justifyContent: "center", borderRadius: r.pill, backgroundColor: pressed ? c.surface2 : "transparent" })}>
      <GlassIcon name={icon} size={22} color={icon === "heart" ? c.accent : c.text} filled={filled} />
      {focused ? <View pointerEvents="none" style={focusRingOverlay(r.pill)} /> : null}
    </Pressable>
  );
}

function PrimaryButton({ label, onPress, icon }: { label: string; onPress: () => void; icon?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}>
      {({ pressed }) => (
        <View style={{ minHeight: 48, borderRadius: r.pill, paddingHorizontal: sp[4], flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: pressed ? c.primaryPressed : c.primary }}>
          {icon ? <GlassIcon name="play" size={18} color={c.onPrimary} filled /> : null}
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.headline, { color: c.onPrimary, textAlign: "center" }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

/** My List tab (spec 2.17): Following / Liked / History segments with Undo toasts; scroll kept per segment. */
export function MyList({ dispatch, scrollTop }: ScreenProps<"root">): React.ReactElement {
  const { fullCatalog, state, store, announce, now, layout } = useApp();
  const insets = useSafeAreaInsets();
  const [seg, setSeg] = useState<Segment>("following");
  const [editing, setEditing] = useState(false);
  const ref = useScrollTop(scrollTop);
  const memo = useRef(initialScroll());
  const restore = useRef<number | null>(null);

  const following = useMemo(() => followingRows(fullCatalog, state, now()).map(followingView), [fullCatalog, state, now]);
  const liked = useMemo(() => likedRows(fullCatalog, state).map(likedView), [fullCatalog, state]);
  const groups = useMemo(() => historyGroups(fullCatalog, state, now(), tzOffsetMin()), [fullCatalog, state, now]);
  const count = seg === "following" ? following.length : seg === "liked" ? liked.length : groups.length;
  const action = headerAction(seg, count, editing);

  useEffect(() => { if (!editingAfter(editing, following.length) && editing) setEditing(false); }, [editing, following.length]);

  const run = useCallback((rm: Removal) => {
    store.update(rm.apply);
    announce(rm.toast, { actionLabel: undoLabel(), onAction: () => { store.update(rm.undo); } });
  }, [store, announce]);

  const select = (id: string) => {
    if (!isSegment(id) || id === seg) return;
    restore.current = memo.current[id];
    setSeg(id);
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => { memo.current = rememberScroll(memo.current, seg, e.nativeEvent.contentOffset.y); };
  const onContentSizeChange = () => {
    if (restore.current === null) return;
    const y = restore.current;
    restore.current = null;
    if (y > 0) ref.current?.scrollTo({ y, animated: false });
  };
  const onAction = () => {
    if (!action) return;
    if (action.kind === "edit") setEditing(true);
    else if (action.kind === "done") setEditing(false);
    else run(clearAll(state));
  };
  const home = () => { dispatch({ type: "tab", tab: "home" }); };

  const empty = count === 0 ? emptyView(seg) : null;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingTop: insets.top + sp[2], paddingHorizontal: PAGE_GUTTER, gap: sp[3], width: "100%", maxWidth: layout === "phone" ? appMaxWidth : undefined, alignSelf: "center" }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: hit.min, gap: sp[2] }}>
          <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityRole="header" style={[typeScale.largeTitle, { color: c.text, flexShrink: 1 }]}>{t("mylist_title")}</Text>
          {action ? (
            <Pressable accessibilityRole="button" accessibilityLabel={action.label} onPress={onAction}
              style={({ pressed }) => ({ minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, paddingHorizontal: sp[2], alignItems: "center", justifyContent: "center", borderRadius: r.md, backgroundColor: pressed ? c.surface2 : "transparent" })}>
              <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.textLg, { color: c.accent }]}>{action.label}</Text>
            </Pressable>
          ) : null}
        </View>
        <SegmentTabs items={segmentItems()} current={seg} onSelect={select} accessibilityLabel={t("mylist_sections_aria")} />
      </View>
      <ScrollView key={seg} ref={ref} onScroll={onScroll} scrollEventThrottle={32} onContentSizeChange={onContentSizeChange}
        contentContainerStyle={{ paddingHorizontal: PAGE_GUTTER, paddingTop: sp[3], paddingBottom: tabBarSpace(insets.bottom), gap: sp[3], width: "100%", maxWidth: layout === "phone" ? appMaxWidth : undefined, alignSelf: "center" }}>
        {empty ? (
          <View style={{ alignItems: "center", gap: sp[3], paddingTop: sp[8] }}>
            <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityRole="header" style={[typeScale.title, { color: c.text, textAlign: "center" }]}>{empty.title}</Text>
            {empty.line ? <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.text, { color: c.textMuted, textAlign: "center" }]}>{empty.line}</Text> : null}
            <View style={{ alignSelf: "stretch" }}><PrimaryButton label={empty.cta} onPress={home} /></View>
          </View>
        ) : seg === "following" ? (
          following.map((row) => (
            <View key={row.seriesId} style={{ gap: sp[2] }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: sp[2] }}>
                <Pressable accessibilityRole="link" accessibilityLabel={[row.title, row.genre, row.progressText].filter(Boolean).join(", ")}
                  onPress={() => dispatch({ type: "push", screen: { name: "series", seriesId: row.seriesId } })}
                  style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "center", gap: sp[3], padding: 10, borderRadius: r.lg, backgroundColor: pressed ? c.surface2 : c.surface })}>
                  <Thumb poster={row.poster} width={72} ai />
                  <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
                    <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} numberOfLines={2} style={[typeScale.headline, { color: c.text }]}>{row.title}</Text>
                    {row.genre ? <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.meta, { color: c.textMuted }]}>{row.genre}</Text> : null}
                    {row.progressText ? <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.text, { color: c.text }]}>{row.progressText}</Text> : null}
                    {row.percent !== null && row.progressAria ? <Bar percent={row.percent} label={row.progressAria} /> : null}
                  </View>
                  {editing ? null : <GlassIcon name="chevronRight" size={20} color={c.textMuted} />}
                </Pressable>
                {editing ? <IconButton icon="close" label={row.removeAria} onPress={() => run(removeFollowing(state, row.seriesId))} /> : null}
              </View>
              {row.cta && !editing ? <PrimaryButton icon label={row.cta.label} onPress={() => dispatch({ type: "open", seriesId: row.seriesId, n: row.cta!.n })} /> : null}
            </View>
          ))
        ) : seg === "liked" ? (
          liked.map((row) => (
            <View key={row.key} style={{ flexDirection: "row", alignItems: "center", gap: sp[2] }}>
              <Pressable accessibilityRole="link" accessibilityLabel={`${row.label}, ${row.seriesTitle}`} onPress={() => dispatch({ type: "open", seriesId: row.seriesId, n: row.n })}
                style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "center", gap: sp[3], padding: sp[1], borderRadius: r.md, backgroundColor: pressed ? c.surface2 : "transparent" })}>
                <Thumb poster={row.poster} width={56} ai />
                <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                  <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.headline, { color: c.text }]}>{row.label}</Text>
                  <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.meta, { color: c.textMuted }]}>{row.seriesTitle}</Text>
                </View>
              </Pressable>
              <IconButton icon="heart" filled label={row.unlikeAria} onPress={() => run(removeLiked(state, row.seriesId, row.n))} />
            </View>
          ))
        ) : (
          groups.map((g) => {
            const heading = groupLabel(g);
            return (
              <View key={g.date} style={{ gap: sp[2] }}>
                <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityRole="header" accessibilityLabel={heading} style={[typeScale.tag, { color: c.textMuted, textTransform: "uppercase", letterSpacing: 0.6 }]}>{heading}</Text>
                {g.rows.map(historyView).map((row) => (
                  <Pressable key={row.key} accessibilityRole="link" accessibilityLabel={`${row.label}, ${row.meta}`} onPress={() => dispatch({ type: "open", seriesId: row.seriesId, n: row.n })}
                    style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: sp[3], padding: sp[1], borderRadius: r.md, backgroundColor: pressed ? c.surface2 : "transparent" })}>
                    <Thumb poster={row.poster} width={56} ai />
                    <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
                      <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.headline, { color: c.text }]}>{row.label}</Text>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                        {row.finished ? <GlassIcon name="check" size={14} color={c.free} strokeWidth={3} /> : null}
                        <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.meta, { color: c.textMuted, flexShrink: 1 }]}>{row.meta}</Text>
                      </View>
                      {row.percent !== null && row.percentAria ? <Bar percent={row.percent} label={row.percentAria} /> : null}
                    </View>
                  </Pressable>
                ))}
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}
