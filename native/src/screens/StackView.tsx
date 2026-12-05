import React from "react";
import { View } from "react-native";

/**
 * Holds the top screen of the active tab. Stub (W2-06): no animation. W2-42 N-MOTION owns this file and adds the
 * slide / cross-fade transitions (Reduce Motion) and the iOS left-edge back pan (`onBack`).
 * `screenKey` changes whenever the shown screen changes (tab, depth or screen), `depth` is the stack length.
 */
export function StackView({ screenKey, children }: { screenKey: string; depth: number; onBack?: () => void; children: React.ReactNode }) {
  return <View key={screenKey} style={{ flex: 1 }}>{children}</View>;
}
