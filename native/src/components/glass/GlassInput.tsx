import React, { useState } from "react";
import { Pressable, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from "react-native";
import { ta } from "../../data/copyAuth";
import { MAX_FONT_MULTIPLIER, MIN_TOUCH, radius as R, space, type } from "../../theme/glass";
import { GlassIcon } from "./GlassIcon";
import { GlassSurface } from "./GlassSurface";
import { GlassText } from "./GlassText";
import { useGlassColors } from "./a11y";

export type GlassInputProps = Omit<TextInputProps, "style" | "accessibilityLabel"> & {
  /** Visible label; it is also the accessible name (label in name). */
  label: string;
  error?: string;
  helper?: string;
  /** Password field: adds the show/hide toggle. */
  secure?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
};
const ERROR = "#ffb5b8";

function Inner({ label, error, helper, secure, onFocus, onBlur, setFocused, ...rest }: Omit<GlassInputProps, "containerStyle"> & { setFocused: (f: boolean) => void }) {
  // Rendered INSIDE the glass surface so colours come from the dark glass, not from whatever the input sits on.
  const [shown, setShown] = useState(false);
  const g = useGlassColors();
  return (
    <>
      <TextInput
        {...rest}
        accessibilityLabel={label}
        accessibilityHint={error ? `Error: ${error}` : helper}
        secureTextEntry={!!secure && !shown}
        allowFontScaling
        maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}
        placeholderTextColor={g.mutedTextColor}
        selectionColor="#ffffff"
        onFocus={(e) => { setFocused(true); onFocus?.(e); }}
        onBlur={(e) => { setFocused(false); onBlur?.(e); }}
        style={{ flex: 1, minHeight: 44, paddingVertical: 8, color: g.textColor, fontSize: type.body.fontSize }}
      />
      {secure ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={ta(shown ? "a11y_hide_password" : "a11y_show_password")}
          onPress={() => setShown((x) => !x)}
          hitSlop={4}
          style={{ minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, alignItems: "center", justifyContent: "center", marginRight: -space[3] }}
        >
          <GlassIcon name={shown ? "eyeOff" : "eye"} size={22} color={g.textColor} />
        </Pressable>
      ) : null}
    </>
  );
}

/** Label and helper/error sit on the screen background; the field itself is dark glass. */
export function GlassInput({ containerStyle, ...props }: GlassInputProps) {
  const [focused, setFocused] = useState(false);
  const { label, error, helper } = props;
  return (
    <View style={containerStyle}>
      <GlassText variant="subhead" muted style={{ marginBottom: space[1] }}>{label}</GlassText>
      {/* focus ring: white ring + dark halo, same idea as tokens.css */}
      <View style={{ borderRadius: R.md + 5, padding: 3, borderWidth: 2, borderColor: focused ? "rgba(0,0,0,0.85)" : "transparent", backgroundColor: focused ? "#ffffff" : "transparent" }}>
        <GlassSurface tint="dark" radius={R.md} elevation={0} contentStyle={{ flexDirection: "row", alignItems: "center", minHeight: 52, paddingHorizontal: space[4] }}>
          <Inner {...props} setFocused={setFocused} />
        </GlassSurface>
      </View>
      {error ? (
        <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ flexDirection: "row", gap: space[2], marginTop: space[2], alignItems: "flex-start" }}>
          <GlassIcon name="alert" size={18} color={ERROR} />
          <GlassText variant="footnote" color={ERROR} style={{ flex: 1 }}>{error}</GlassText>
        </View>
      ) : helper ? <GlassText variant="footnote" muted style={{ marginTop: space[2] }}>{helper}</GlassText> : null}
    </View>
  );
}
