import React, { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef } from "react";
import { Animated, PanResponder, Platform, View, useWindowDimensions } from "react-native";
import { useGlassA11y } from "../components/glass/a11y";

/**
 * Holds the top screen of the active tab (W2-42 N-MOTION, spec 2 Reduce Motion + 1.1 Back).
 * `screenKey` is `${tab}:${depth}:${name}` (Root.tsx) and changes whenever the shown screen changes; `depth` is the stack length.
 * - Push / pop inside one tab: slide 250 ms (push from the right, pop from the left); Reduce Motion: cross-fade 150 ms.
 *   Tab switch, same-depth replace, first mount, or Reduce Motion still unknown: instant cut.
 * - iOS: a horizontal pan that starts within 20 pt of the left edge goes back (`onBack`) when the stack is deeper than 1.
 *   Vertical-led pans are never claimed (For You pager, lists). Android has its own system back (Root handles it).
 * - Anything can switch the edge pan off while it runs (Player scrubbing) with `useBackSwipeBlock()`, see below.
 * Decisions live in the pure helpers below so they are tested without a renderer (stackView.test.ts).
 */

export const SLIDE_MS = 250;
export const FADE_MS = 150;
export const EDGE_PT = 20;
/** Horizontal travel before the edge pan claims the gesture (taps on a Back button at the edge stay taps). */
export const EDGE_SLOP = 8;

export type Transition = { kind: "none" } | { kind: "slide"; from: 1 | -1; ms: number } | { kind: "fade"; ms: number };
type Shown = { key: string; depth: number };

/** The tab part of a Root screenKey (`tab:depth:name`). */
export const stackOf = (key: string) => key.split(":")[0];

export function transitionFor(prev: Shown | null, next: Shown, motion: { reduceMotion: boolean; motionKnown: boolean }): Transition {
  if (!prev || prev.key === next.key || !motion.motionKnown) return { kind: "none" };
  if (stackOf(prev.key) !== stackOf(next.key) || prev.depth === next.depth) return { kind: "none" };
  if (motion.reduceMotion) return { kind: "fade", ms: FADE_MS };
  return { kind: "slide", from: next.depth > prev.depth ? 1 : -1, ms: SLIDE_MS };
}

export type EdgeInput = { platform: string; depth: number; blocked: boolean; hasBack: boolean; x0: number; dx: number; dy: number };
/** Claim the pan as an edge-swipe back? Only iOS, only when there is somewhere to go back to, only from the edge strip, rightward and horizontal-led. */
export function shouldClaimEdgePan(i: EdgeInput): boolean {
  if (i.platform !== "ios" || !i.hasBack || i.depth <= 1 || i.blocked) return false;
  if (i.x0 > EDGE_PT) return false;
  return i.dx > EDGE_SLOP && i.dx > 2 * Math.abs(i.dy);
}

/** On release: go back when dragged past a third of the width or flicked right. */
export function shouldCompleteBack(i: { dx: number; vx: number; width: number }): boolean {
  return i.dx > i.width / 3 || (i.vx > 0.5 && i.dx > EDGE_SLOP);
}

/** Where the screen sits while the finger drags: follows the finger (clamped to the screen); stays put with Reduce Motion. */
export function dragOffset(dx: number, width: number, reduceMotion: boolean): number {
  return reduceMotion ? 0 : Math.max(0, Math.min(width, dx));
}

/** Blockers are counted so two blockers (or a double "on") cannot unblock each other early. */
export function nextBlockCount(count: number, wasOn: boolean, on: boolean): number {
  if (wasOn === on) return count;
  return Math.max(0, count + (on ? 1 : -1));
}

type BlockApi = { set: (id: object, on: boolean) => void };
const BackSwipeBlock = createContext<BlockApi>({ set: () => {} });

/**
 * Returns `block(on)`: while on, the iOS edge-swipe back is off. Player use:
 *   const blockBack = useBackSwipeBlock();
 *   <SeekBar ... onScrub={(on) => { scrubbing.current = on; blockBack(on); }} />
 * The block is released automatically when the caller unmounts.
 */
export function useBackSwipeBlock(): (on: boolean) => void {
  const api = useContext(BackSwipeBlock);
  const id = useRef({}).current;
  useLayoutEffect(() => () => api.set(id, false), [api, id]);
  return useCallback((on: boolean) => api.set(id, on), [api, id]);
}

export function StackView({ screenKey, depth, onBack, children }: { screenKey: string; depth: number; onBack?: () => void; children: React.ReactNode }) {
  const { reduceMotion, motionKnown } = useGlassA11y();
  const { width } = useWindowDimensions();
  const x = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  // Transition is decided during render (so the first frame of the new screen already sits at its start position).
  const shown = useRef<Shown | null>(null);
  const pending = useRef<Transition>({ kind: "none" });
  if (!shown.current || shown.current.key !== screenKey) {
    pending.current = transitionFor(shown.current, { key: screenKey, depth }, { reduceMotion, motionKnown });
    shown.current = { key: screenKey, depth };
  }
  useLayoutEffect(() => {
    const tr = pending.current;
    pending.current = { kind: "none" };
    x.stopAnimation(); opacity.stopAnimation();
    if (tr.kind === "slide") {
      x.setValue(tr.from * width); opacity.setValue(1);
      Animated.timing(x, { toValue: 0, duration: tr.ms, useNativeDriver: true }).start();
    } else if (tr.kind === "fade") {
      x.setValue(0); opacity.setValue(0);
      Animated.timing(opacity, { toValue: 1, duration: tr.ms, useNativeDriver: true }).start();
    } else { x.setValue(0); opacity.setValue(1); }
  }, [screenKey, width, x, opacity]);

  // Edge-swipe back. Latest values via a ref so the responder is created once.
  const blockers = useRef(new Map<object, boolean>());
  const blockCount = useRef(0);
  const blockApi = useMemo<BlockApi>(() => ({
    set: (id, on) => {
      const was = blockers.current.get(id) ?? false;
      blockCount.current = nextBlockCount(blockCount.current, was, on);
      if (on) blockers.current.set(id, true); else blockers.current.delete(id);
    },
  }), []);
  const live = useRef({ depth, onBack, width, reduceMotion });
  live.current = { depth, onBack, width, reduceMotion };
  const pan = useMemo(() => {
    const claim = (g: { x0: number; dx: number; dy: number }) =>
      shouldClaimEdgePan({ platform: Platform.OS, depth: live.current.depth, blocked: blockCount.current > 0, hasBack: !!live.current.onBack, x0: g.x0, dx: g.dx, dy: g.dy });
    const settle = () => Animated.timing(x, { toValue: 0, duration: live.current.reduceMotion ? 0 : FADE_MS, useNativeDriver: true }).start();
    return PanResponder.create({
      onStartShouldSetPanResponder: () => false, // taps (the Back button at the edge) stay with the children
      onMoveShouldSetPanResponderCapture: (_, g) => claim(g),
      onMoveShouldSetPanResponder: (_, g) => claim(g),
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => { x.setValue(dragOffset(g.dx, live.current.width, live.current.reduceMotion)); },
      onPanResponderRelease: (_, g) => {
        if (blockCount.current === 0 && shouldCompleteBack({ dx: g.dx, vx: g.vx, width: live.current.width })) live.current.onBack?.();
        else settle();
      },
      onPanResponderTerminate: settle,
    });
  }, [x]);

  return (
    <BackSwipeBlock.Provider value={blockApi}>
      <View style={{ flex: 1, overflow: "hidden" }} {...pan.panHandlers}>
        <Animated.View key={screenKey} style={{ flex: 1, opacity, transform: [{ translateX: x }] }}>{children}</Animated.View>
      </View>
    </BackSwipeBlock.Provider>
  );
}
