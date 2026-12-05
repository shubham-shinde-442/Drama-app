import React from "react";
import { View, useWindowDimensions } from "react-native";
import { t } from "../../data/copy";
import { c, r } from "../../theme/tokens";
import { PAGE_GUTTER, CARD_GAP, posterCardWidth, shelfColumns, skeletonBlocks, type SkeletonKind } from "./logic";

export type SkeletonProps = {
  kind?: SkeletonKind;
  /** Say "Loading" once for the screen (one skeleton per screen sets this). Otherwise hidden from assistive tech. */
  announce?: boolean;
};
/** Static grey placeholder blocks. No shimmer at all, so it is Reduce-Motion safe by construction. Sizes come from aspect ratios and min heights. */
export function Skeleton({ kind = "row", announce = false }: SkeletonProps) {
  const { width, fontScale } = useWindowDimensions();
  const n = skeletonBlocks(kind);
  const block = { backgroundColor: c.surface2, borderRadius: r.md } as const;
  const a11y = announce
    ? { accessible: true, accessibilityRole: "progressbar" as const, accessibilityLabel: t("loading"), accessibilityLiveRegion: "polite" as const }
    : { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" as const };
  let body: React.ReactNode;
  if (kind === "hero") body = <View style={[block, { aspectRatio: 393 / 300, borderRadius: r.lg }]} />;
  else if (kind === "shelf") {
    const w = posterCardWidth(width, shelfColumns(width, fontScale));
    body = (
      <View style={{ flexDirection: "row", gap: CARD_GAP, overflow: "hidden" }}>
        {Array.from({ length: n }, (_, i) => <View key={i} style={[block, { width: w, aspectRatio: 2 / 3 }]} />)}
      </View>
    );
  } else if (kind === "text") body = (
    <View style={{ gap: 8 }}>
      {Array.from({ length: n }, (_, i) => <View key={i} style={[block, { minHeight: 14, borderRadius: r.sm, width: i === n - 1 ? "60%" : "100%" }]} />)}
    </View>
  );
  else body = <View style={[block, { minHeight: 56 }]} />;
  return <View {...a11y} style={{ paddingHorizontal: kind === "hero" ? 0 : PAGE_GUTTER }}>{body}</View>;
}
