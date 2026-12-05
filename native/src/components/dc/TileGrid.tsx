import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { GlassIcon } from "../glass/GlassIcon";
import { useGlassA11y } from "../glass/a11y";
import { MAX_FONT_MULTIPLIER, type as typeScale } from "../../theme/glass";
import { c, r } from "../../theme/tokens";
import { focusRingOverlay, pressScale, tileName, tileState, type TileData } from "./logic";

export type TileGridProps = {
  tiles: readonly TileData[];
  onTile: (tile: TileData) => void;
  /** Name of the grid (caller's copy, e.g. the Episodes heading). */
  accessibilityLabel?: string;
};
const TILE = 56;

function Tile({ tile, onPress }: { tile: TileData; onPress: () => void }) {
  const { reduceMotion } = useGlassA11y();
  const [focused, setFocused] = useState(false);
  const st = tileState(tile);
  const playing = st === "playing", soon = st === "soon";
  const fg = playing ? c.onPrimary : soon ? c.textMuted : c.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tileName(tile)}
      accessibilityState={{ selected: playing }}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      {({ pressed }) => (
        <View style={{ transform: [{ scale: pressScale(pressed, reduceMotion) }] }}>
          <View style={{
            minWidth: TILE, minHeight: TILE, paddingHorizontal: 6, borderRadius: r.md, alignItems: "center", justifyContent: "center", gap: 2,
            backgroundColor: playing ? (pressed ? "#b0144f" : c.primary) : soon ? "transparent" : pressed ? c.disabledBg : c.surface2,
            borderWidth: playing ? 0 : soon ? 1.5 : 1, borderStyle: soon ? "dashed" : "solid", borderColor: c.border,
            // In progress: a pink bottom edge (the name says it in words too).
            borderBottomWidth: st === "inprogress" ? 3 : playing ? 0 : soon ? 1.5 : 1, borderBottomColor: st === "inprogress" ? c.primary : c.border,
          }}>
            <Text allowFontScaling maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} style={[typeScale.headline, { color: fg }]}>{String(tile.n)}</Text>
            {st === "watched" ? <GlassIcon name="check" size={14} color={c.textMuted} /> : playing ? <GlassIcon name="play" size={14} color={fg} filled /> : null}
          </View>
          {focused ? <View pointerEvents="none" style={focusRingOverlay(r.md)} /> : null}
        </View>
      )}
    </Pressable>
  );
}

/** Episode tiles that say their state in words ("Episode 4, coming soon"): watched check, playing pink + play mark, soon dashed. */
export function TileGrid({ tiles, onTile, accessibilityLabel }: TileGridProps) {
  return (
    <View accessibilityLabel={accessibilityLabel} style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
      {tiles.map((tile) => <Tile key={tile.n} tile={tile} onPress={() => onTile(tile)} />)}
    </View>
  );
}
