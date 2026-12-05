import { useEffect, useState } from "react";
import { Slot } from "expo-router";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { c, FONT_TIMEOUT_MS, fontsSettled } from "../theme/tokens";
import { View } from "react-native";

// Bundled fonts (OFL, native/assets/fonts): one family name per weight, see theme/tokens.ts `font`.
// Keys must match the file names (checked by src/__tests__/fonts.test.ts).
const FONT_FILES = {
  "Outfit-SemiBold": require("../../assets/fonts/Outfit-SemiBold.ttf"),
  "Outfit-Bold": require("../../assets/fonts/Outfit-Bold.ttf"),
  "Outfit-ExtraBold": require("../../assets/fonts/Outfit-ExtraBold.ttf"),
  "DMSans-Regular": require("../../assets/fonts/DMSans-Regular.ttf"),
  "DMSans-Medium": require("../../assets/fonts/DMSans-Medium.ttf"),
  "DMSans-SemiBold": require("../../assets/fonts/DMSans-SemiBold.ttf"),
  "DMSans-Bold": require("../../assets/fonts/DMSans-Bold.ttf"),
};

// Keep the system launch screen up until fonts are ready (or FONT_TIMEOUT_MS passes). Errors are ignored: the
// splash may already be hidden (fast refresh) and the app must never block on it.
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [loaded, error] = useFonts(FONT_FILES);
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setTimedOut(true), FONT_TIMEOUT_MS);
    return () => clearTimeout(id);
  }, []);
  const ready = fontsSettled(loaded, error, timedOut); // on error or timeout the system font shows instead
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  if (!ready) return null;
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <StatusBar style="light" />
        <Slot />
      </View>
    </SafeAreaProvider>
  );
}
