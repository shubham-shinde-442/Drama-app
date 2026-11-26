// DEV ONLY. Renders every glass component state over a colourful backdrop with a pure-white strip (worst case).
// Not wired into navigation and not exported from index.ts. To look at it, temporarily render <GlassGallery /> from a screen.
import React, { useState } from "react";
import { ScrollView, StyleSheet, Switch, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { space, tagKinds } from "../../theme/glass";
import { GlassA11yOverride } from "./a11y";
import { GlassButton, type GlassButtonVariant } from "./GlassButton";
import { GlassCard } from "./GlassCard";
import { GlassChip, GlassTag } from "./GlassChip";
import { iconDefs, GlassIcon } from "./GlassIcon";
import { GlassInput } from "./GlassInput";
import { GlassListRow } from "./GlassListRow";
import { GlassSegmented } from "./GlassSegmented";
import { GlassSheet } from "./GlassSheet";
import { GlassSurface } from "./GlassSurface";
import { GlassTabBar } from "./GlassTabBar";
import { GlassText } from "./GlassText";

const tabs = [
  { key: "home", label: "Home", icon: "home" }, { key: "search", label: "Search", icon: "search" },
  { key: "library", label: "Library", icon: "library" }, { key: "profile", label: "Profile", icon: "profile" },
] as const;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: space[6], gap: space[3] }}>
      <GlassSurface tint="dark" elevation={0} radius={12} style={{ alignSelf: "flex-start" }} contentStyle={{ paddingHorizontal: space[3], paddingVertical: space[1] }}>
        <GlassText variant="subhead" style={{ fontWeight: "700" }}>{title}</GlassText>
      </GlassSurface>
      {children}
    </View>
  );
}

export function GlassGallery() {
  const [rt, setRt] = useState(false);
  const [ic, setIc] = useState(false);
  const [rm, setRm] = useState(false);
  const [seg, setSeg] = useState<"a" | "b" | "c">("a");
  const [tab, setTab] = useState<(typeof tabs)[number]["key"]>("home");
  const [sheet, setSheet] = useState(false);
  const [pw, setPw] = useState("");
  const variants: GlassButtonVariant[] = ["primary", "secondary", "destructive", "ghost"];
  return (
    <SafeAreaProvider>
      <GlassA11yOverride.Provider value={{ reduceTransparency: rt || undefined, increaseContrast: ic || undefined, reduceMotion: rm || undefined }}>
        <View style={{ flex: 1, backgroundColor: "#0b0b0e" }}>
          {/* colourful backdrop + a pure white band (worst case for white text) + a black band */}
          <LinearGradient colors={["#ff3d81", "#ffb800", "#00d1ff", "#7a3cff"]} style={StyleSheet.absoluteFill} />
          <View style={{ position: "absolute", top: 260, left: 0, right: 0, height: 140, backgroundColor: "#ffffff" }} />
          <View style={{ position: "absolute", top: 760, left: 0, right: 0, height: 120, backgroundColor: "#000000" }} />
          <ScrollView contentContainerStyle={{ padding: space[4], paddingTop: space[10] + space[4], paddingBottom: 140 }}>
            <GlassText variant="largeTitle" color="#ffffff" style={{ textShadowColor: "#000", textShadowRadius: 6 }}>Glass gallery</GlassText>
            <Section title="Accessibility switches (override system)">
              <GlassCard>
                {([["Reduce Transparency", rt, setRt], ["Increase Contrast", ic, setIc], ["Reduce Motion", rm, setRm]] as const).map(([l, v, s]) => (
                  <View key={l} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44 }}>
                    <GlassText>{l}</GlassText><Switch accessibilityLabel={l} value={v} onValueChange={s} />
                  </View>
                ))}
              </GlassCard>
            </Section>
            <Section title="GlassSurface x tint x elevation">
              {(["dark", "light", "brand"] as const).map((t) => (
                <View key={t} style={{ flexDirection: "row", gap: space[2] }}>
                  {([0, 1, 2, 3] as const).map((e) => (
                    <GlassSurface key={e} tint={t} elevation={e} style={{ flex: 1 }} contentStyle={{ padding: space[2], minHeight: 64 }}>
                      <GlassText variant="caption">{t} {e}</GlassText>
                      <GlassText variant="caption" muted>muted</GlassText>
                    </GlassSurface>
                  ))}
                </View>
              ))}
              <GlassSurface tint="dark" reduceTransparency contentStyle={{ padding: space[3] }}><GlassText>Forced opaque fallback</GlassText></GlassSurface>
            </Section>
            <Section title="GlassCard (static, pressable)">
              <GlassCard><GlassText variant="headline">Static card</GlassText><GlassText muted>Body copy on glass, 4.5:1 over a white frame.</GlassText></GlassCard>
              <GlassCard onPress={() => {}} accessibilityLabel="Pressable card, opens details"><GlassText variant="headline">Pressable card</GlassText></GlassCard>
            </Section>
            <Section title="GlassButton states">
              {variants.map((v) => (
                <View key={v} style={{ gap: space[2] }}>
                  <GlassButton variant={v} label={`${v}`} icon={v === "primary" ? "play" : undefined} onPress={() => {}} />
                  <View style={{ flexDirection: "row", gap: space[2] }}>
                    <GlassButton style={{ flex: 1 }} variant={v} label="Disabled" disabled onPress={() => {}} />
                    <GlassButton style={{ flex: 1 }} variant={v} label="Loading" loading onPress={() => {}} />
                  </View>
                </View>
              ))}
            </Section>
            <Section title="GlassInput (default, error, secure)">
              <GlassInput label="Email" placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" helper="We never share it." />
              <GlassInput label="Password" secure value={pw} onChangeText={setPw} placeholder="Password" />
              <GlassInput label="Code" error="That code is not valid." defaultValue="1234" />
            </Section>
            <Section title="GlassSegmented">
              <GlassSegmented value={seg} onChange={setSeg} accessibilityLabel="Plan" options={[{ value: "a", label: "Weekly" }, { value: "b", label: "Coins", icon: "key" }, { value: "c", label: "Free", icon: "play" }]} />
            </Section>
            <Section title="GlassChip / GlassTag">
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2] }}>
                {tagKinds.map((k) => <GlassTag key={k} kind={k} />)}
                <GlassChip label="Filter" icon="search" onPress={() => {}} />
                <GlassChip label="Selected" icon="check" selected onPress={() => {}} />
              </View>
            </Section>
            <Section title="GlassListRow">
              <GlassCard padding={space[1]}>
                <GlassListRow title="Episode 1" subtitle="The key arrives" icon="play" tag="free" onPress={() => {}} />
                <GlassListRow title="Episode 3" subtitle="Behind the door" icon="lock" tag="locked" onPress={() => {}} />
                <GlassListRow title="Episode 9" subtitle="Coming soon" icon="clock" tag="soon" />
                <GlassListRow title="Very long title that must wrap with Dynamic Type instead of clipping anywhere" subtitle="Subtitle" tag="demo" onPress={() => {}} />
              </GlassCard>
            </Section>
            <Section title="GlassIcon set">
              <GlassCard><View style={{ flexDirection: "row", flexWrap: "wrap", gap: space[4] }}>
                {(Object.keys(iconDefs) as (keyof typeof iconDefs)[]).map((n) => <GlassIcon key={n} name={n} />)}
              </View></GlassCard>
            </Section>
            <Section title="GlassSheet">
              <GlassButton variant="secondary" label="Open sheet" onPress={() => setSheet(true)} />
            </Section>
          </ScrollView>
          <GlassTabBar items={tabs} selected={tab} onSelect={setTab} />
          <GlassSheet visible={sheet} onClose={() => setSheet(false)} title="Unlock episodes">
            <GlassText muted style={{ marginBottom: space[4] }}>Demo only: nothing is charged.</GlassText>
            <GlassButton label="Weekly pass" onPress={() => setSheet(false)} style={{ marginBottom: space[3] }} />
            <GlassButton variant="ghost" label="Maybe later" onPress={() => setSheet(false)} />
          </GlassSheet>
        </View>
      </GlassA11yOverride.Provider>
    </SafeAreaProvider>
  );
}
