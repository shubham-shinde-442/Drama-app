import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import catalogJson from "../../data/catalog.json";
import { MAX_FONT_MULTIPLIER } from "../../theme/glass";
import { c, font } from "../../theme/tokens";
import { useGlassA11y } from "../glass/a11y";
import { brandName, MARK_VIEWBOX, PLAY_PATH, RING_PATH, splitWordmark } from "./geometry";

// DramaClips brand components: the L3 "C-play" mark (docs/app/brand/) and the Outfit 800 lockup.
// Geometry comes from geometry.ts. The accessible name is the catalog's app.name, never a literal.
// Name is a working title; no trademark clearance has been done (docs/app/brand/BRIEF.md).

type Common = { style?: StyleProp<ViewStyle>; accessibilityLabel?: string };
const [MW, MH] = MARK_VIEWBOX;
const LABEL = brandName(catalogJson);

/** Pulses a child's opacity. Static unless `animated` and Reduce Motion is off. */
export function RingGlow({ animated = false, children, style }: { animated?: boolean; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion: reduce, motionKnown } = useGlassA11y();
  const v = useRef(new Animated.Value(1)).current;
  const run = animated && motionKnown && !reduce; // static until the OS value is known (safe direction)
  useEffect(() => {
    if (!run) { v.setValue(1); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 0.3, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(v, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.delay(900),
    ]));
    loop.start();
    return () => loop.stop();
  }, [run, v]);
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style, { opacity: v }]}>{children}</Animated.View>;
}

/** L3 mark: pink ring + gold play triangle. `size` = side in px (square). Pass `color` and `accentColor` equal for one colour. */
export function LogoMark({ size = 96, color = c.primary, accentColor = c.gold, animated = false, style, accessibilityLabel = LABEL }:
  Common & { size?: number; color?: string; accentColor?: string; animated?: boolean }) {
  const vb = `0 0 ${MW} ${MH}`;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel} style={[{ width: size, height: size }, style]}>
      <Svg width={size} height={size} viewBox={vb}>
        <Path d={RING_PATH} fill={color} />
      </Svg>
      <RingGlow animated={animated}>
        <Svg width={size} height={size} viewBox={vb}>
          <Path d={PLAY_PATH} fill={accentColor} />
        </Svg>
      </RingGlow>
    </View>
  );
}

/** Name in Outfit 800; the second word ("Clips") in `accentColor`. `size` = font size in px. Scales with text size, capped like all text. */
export function Wordmark({ size = 28, color = c.text, accentColor = c.primary, style, accessibilityLabel = LABEL }:
  Common & { size?: number; color?: string; accentColor?: string }) {
  const [a, b] = splitWordmark(LABEL);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel} style={style}>
      <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} numberOfLines={1} style={{ fontFamily: font.display, fontSize: size, lineHeight: size * 1.2, color }}>
        {a}{b ? <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={{ color: accentColor }}>{b}</Text> : null}
      </Text>
    </View>
  );
}

/** Mark + name. `size` = mark side. `mono` paints everything one colour (light backgrounds, BRIEF.md). */
export function LogoLockup({ size = 72, layout = "horizontal", mono, animated = false, style, accessibilityLabel = LABEL }:
  Common & { size?: number; layout?: "horizontal" | "stacked"; mono?: string; animated?: boolean }) {
  const horizontal = layout === "horizontal";
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}
      style={[{ flexDirection: horizontal ? "row" : "column", alignItems: "center", gap: size * (horizontal ? 0.15 : 0.08) }, style]}>
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <LogoMark size={size} color={mono} accentColor={mono} animated={animated} />
      </View>
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Wordmark size={size * (horizontal ? 0.6 : 0.3)} color={mono} accentColor={mono} />
      </View>
    </View>
  );
}
