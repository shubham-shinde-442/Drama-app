import React from "react";
import { ScrollView, View, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GlassText } from "../../components/glass";
import { space } from "../../components/glass";
import { appMaxWidth, c } from "../../theme/tokens";

/** Height reserved at the bottom so content clears the floating tab bar (56 item + padding + margin). */
export const TAB_BAR_CLEARANCE = 110;

/** Large-title scroll screen used by Library, Profile and Settings. */
export function Scaffold({ title, leading, children, testID, contentStyle }: { title: string; leading?: React.ReactNode; children: React.ReactNode; testID?: string; contentStyle?: StyleProp<ViewStyle> }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView testID={testID} contentInsetAdjustmentBehavior="never" contentContainerStyle={{ alignItems: "center", paddingTop: insets.top + space[4], paddingBottom: TAB_BAR_CLEARANCE + insets.bottom }}>
        <View style={[{ width: "100%", maxWidth: appMaxWidth, paddingHorizontal: space[4], gap: space[4] }, contentStyle]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}>
            {leading}
            <GlassText variant="largeTitle" accessibilityRole="header" style={{ fontWeight: "800", flexShrink: 1 }}>{title}</GlassText>
          </View>
          {children}
        </View>
      </ScrollView>
    </View>
  );
}
