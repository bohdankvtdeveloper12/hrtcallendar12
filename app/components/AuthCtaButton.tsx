import { useMemo } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text } from "react-native";

import { useAppTypography } from "../hooks/useAppTypography";
import { usePalette } from "../hooks/usePalette";
import type { AppTheme } from "../styles/designTokens";

type Props = {
  title: string;
  /** Shown with spinner when `busy` (e.g. "Signing in…") */
  pendingTitle?: string;
  onPress: () => void;
  /** e.g. request in flight: shows spinner and pending label */
  busy: boolean;
  /** Block taps without busy styling (e.g. other auth action running) */
  disabled?: boolean;
};

/**
 * Solid, non-glass primary for auth: no Skia, no blur, no mesh gradients.
 */
export default function AuthCtaButton({
  title,
  pendingTitle = "Please wait…",
  onPress,
  busy,
  disabled = false,
}: Props) {
  const { palette, isDark } = usePalette();
  const typo = useAppTypography();
  const styles = useMemo(() => createStyles(palette, isDark, typo.minTouch), [palette, isDark, typo.minTouch]);
  const busyLabel = pendingTitle;

  const blocked = busy || disabled;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: blocked }}
      accessibilityLabel={title}
      disabled={blocked}
      onPress={onPress}
      android_ripple={Platform.select({
        android: { color: isDark ? "rgba(255,255,255,0.24)" : "rgba(0,0,0,0.1)" },
        default: undefined,
      })}
      style={({ pressed }) => [
        styles.outset,
        pressed && !blocked && styles.pressed,
        busy && styles.busyOutset,
        disabled && !busy && styles.pressDisabled,
      ]}
    >
      {busy ? (
        <ActivityIndicator
          color={palette.semantic.primaryForeground}
          style={styles.spinner}
        />
      ) : null}
      <Text
        numberOfLines={1}
        style={[
          styles.text,
          { fontSize: Math.round(16 * typo.scale) },
        ]}
      >
        {busy ? busyLabel : title}
      </Text>
    </Pressable>
  );
}

function createStyles(p: AppTheme, isDark: boolean, minTouch: number) {
  const baseBorder = isDark ? "rgba(255,255,255,0.14)" : p.outline.color;
  return StyleSheet.create({
    outset: {
      minHeight: minTouch,
      borderRadius: p.radius.button,
      paddingHorizontal: p.space.lg,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: 10,
      backgroundColor: p.accent.pink,
      borderWidth: p.outline.width,
      borderColor: baseBorder,
    },
    pressed: {
      opacity: 0.92,
      transform: [{ scale: 0.985 }],
    },
    busyOutset: {
      opacity: 0.95,
    },
    pressDisabled: {
      opacity: 0.8,
    },
    spinner: {
      marginRight: 2,
    },
    text: {
      color: p.semantic.primaryForeground,
      fontWeight: "800",
      letterSpacing: 0.2,
    },
  });
}
