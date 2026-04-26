import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import GoogleGLogo from "@/app/components/GoogleGLogo";
import { useAppTypography } from "@/app/hooks/useAppTypography";
import { usePalette } from "@/app/hooks/usePalette";

type Props = {
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  label?: string;
};

/**
 * Minimal bordered row matching auth screens — opens native Google sign-in.
 */
export default function GoogleSignInRow({
  onPress,
  disabled,
  busy,
  label = "Continue with Google",
}: Props) {
  const { palette, isDark } = usePalette();
  const typo = useAppTypography();
  const off = disabled === true || busy === true;

  return (
    <Pressable
      onPress={() => {
        if (!off) onPress();
      }}
      style={({ pressed }) => [
        styles.row,
        {
          borderColor: isDark ? "rgba(255,255,255,0.14)" : "rgba(61,54,72,0.12)",
          backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.75)",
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
        <View style={{ marginRight: 10 }}>
          <GoogleGLogo size={18} />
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
