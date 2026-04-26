import { ReactNode, useMemo } from "react";
import {
  StyleSheet,
  Text,
  ViewStyle,
  StyleProp,
} from "react-native";
import type { AppTheme } from "../styles/designTokens";
import { useAppTypography } from "../hooks/useAppTypography";
import { usePalette } from "../hooks/usePalette";
import { usePharmacy } from "../store/PharmacyContext";
import { LiquidGlassButton } from "./LiquidGlassButton";

type Variant = "primary" | "secondary" | "ghost" | "danger";

type Props = {
  title: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

export default function AppButton({
  title,
  onPress,
  variant = "primary",
  disabled,
  icon,
  style,
  accessibilityLabel,
}: Props) {
  const { preferences } = usePharmacy();
  const typo = useAppTypography();
  const { palette, isDark } = usePalette();
  const styles = useMemo(() => createAppButtonStyles(palette, isDark), [palette, isDark]);
  const intensity = variant === "primary" ? 55 : variant === "secondary" ? 42 : 30;
  const tint =
    variant === "danger"
      ? ("default" as const)
      : isDark
        ? ("dark" as const)
        : ("light" as const);

  return (
    <LiquidGlassButton
      onPress={() => onPress()}
      disabled={disabled}
      style={[
        styles.base,
        styles[variant],
        disabled && styles.disabled,
        { minHeight: typo.minTouch, paddingHorizontal: palette.space.lg },
        style,
      ]}
      intensity={intensity}
      tint={tint}
      chromeEmphasis={variant === "primary"}
      disableScaleAnimation={preferences.reduceMotion === true}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
    >
      {icon}
      <Text
        style={[
          styles.text,
          styles[`text_${variant}`],
          disabled && styles.textDisabled,
          { fontSize: Math.round(16 * typo.scale) },
        ]}
      >
        {title}
      </Text>
    </LiquidGlassButton>
  );
}

function createAppButtonStyles(p: AppTheme, isDark: boolean) {
  return StyleSheet.create({
    base: {
      minHeight: 52,
      borderRadius: p.radius.button,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: p.space.sm,
      borderWidth: p.outline.width,
    },
    primary: {
      backgroundColor: p.accent.pink,
      borderColor: p.outline.color,
      ...p.shadowSoft,
    },
    secondary: {
      backgroundColor: p.surface.white,
      borderColor: p.outline.color,
      ...p.shadowSoft,
    },
    ghost: {
      backgroundColor: p.surface.cream,
      borderColor: p.outline.soft,
    },
    danger: {
      backgroundColor: isDark ? "rgba(208, 112, 144, 0.22)" : "#fef2f2",
      borderColor: "#f87171",
    },
    disabled: {
      opacity: 0.45,
    },
    text: {
      fontSize: 16,
      fontWeight: "800",
      letterSpacing: 0.2,
    },
    text_primary: { color: p.semantic.primaryForeground },
    text_secondary: { color: p.ink },
    text_ghost: { color: p.ink },
    text_danger: { color: isDark ? "#fca5a5" : "#b91c1c" },
    textDisabled: { color: p.inkFaint },
  });
}
