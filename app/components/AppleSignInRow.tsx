import { SymbolView } from "expo-symbols";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { useAppTypography } from "@/app/hooks/useAppTypography";
import { usePalette } from "@/app/hooks/usePalette";

/** Filled Apple mark (fallback where SF Symbols are unavailable). viewBox 0 0 24 24. */
function AppleLogoMark({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden>
      <Path
        fill={color}
        d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"
      />
    </Svg>
  );
}

type Props = {
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  label?: string;
};

/**
 * Sign in with Apple — same chrome as {@link GoogleSignInRow}; place above other SSO buttons.
 * App Store Guideline 4.8: if you offer third-party login (e.g. Google), Apple requires an equivalent
 * option; Sign in with Apple is the standard way to satisfy that.
 */
export default function AppleSignInRow({
  onPress,
  disabled,
  busy,
  label = "Sign in with Apple",
}: Props) {
  const { palette, isDark } = usePalette();
  const typo = useAppTypography();
  const off = disabled === true || busy === true;
  const iconColor = isDark ? "#ffffff" : "#000000";

  return (
    <Pressable
      onPress={() => {
        if (!off) onPress();
      }}
      style={({ pressed }) => [
        styles.row,
        {
          borderColor: isDark ? "rgba(255,255,255,0.22)" : "rgba(0,0,0,0.18)",
          backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.04)",
          opacity: pressed && !off ? 0.92 : 1,
        },
        off && { opacity: 0.45 },
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off }}
    >
      {busy ? (
        <ActivityIndicator color={palette.inkMuted} style={{ marginRight: 10 }} />
      ) : (
        <View style={{ marginRight: 10, width: 21, height: 21, alignItems: "center", justifyContent: "center" }}>
          <SymbolView
            name="apple.logo"
            tintColor={iconColor}
            resizeMode="scaleAspectFit"
            style={{ width: 21, height: 21 }}
            fallback={<AppleLogoMark color={iconColor} size={21} />}
          />
        </View>
      )}
      <Text
        style={{
          fontSize: Math.round(15 * typo.scale),
          fontWeight: "600",
          color: palette.ink,
          letterSpacing: 0.2,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 50,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
  },
});
