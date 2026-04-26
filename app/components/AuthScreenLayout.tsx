import type { BlurTint } from "expo-blur";
import type { ReactNode } from "react";
import { useEffect, useMemo } from "react";
import { Platform, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import AppBrandMark from "./AppBrandMark";
import LiquidBlurView from "./LiquidBlurView";
import { useAppTypography } from "../hooks/useAppTypography";
import { usePalette } from "../hooks/usePalette";
import type { AppTheme } from "../styles/designTokens";

/** Soft auth palette — pastel-friendly */
export const AUTH_PALETTE = {
  aqua: "#74d7ec",
  aquaAlt: "#73d5ea",
  pink: "#ffafc7",
  pinkMid: "#ffb5cb",
  cream: "#fbf9f5",
  ink: "#1a1424",
  inkMuted: "#3d3648",
  sheet: "rgba(255,255,255,0.9)",
  sheetSolid: "#fffdfd",
} as const;

/** Soft transgender pride pastels (pink / white / blue) for auth chrome */
const TRANS = {
  pink: "#e8a4c8",
  blue: "#8ec4e8",
  pinkDeep: "#c97bab",
  blueDeep: "#5a9ec4",
  barPink: "rgba(255, 175, 205, 0.92)",
  barWhite: "rgba(255, 255, 255, 0.95)",
  barBlue: "rgba(150, 210, 245, 0.9)",
  barPinkDark: "rgba(255, 155, 195, 0.88)",
  barWhiteDark: "rgba(255, 255, 255, 0.55)",
  barBlueDark: "rgba(120, 200, 235, 0.85)",
} as const;

function authCardBlurTint(isDark: boolean): BlurTint {
  if (Platform.OS === "ios") {
    return isDark ? "systemChromeMaterialDark" : "systemChromeMaterialLight";
  }
  return isDark ? "dark" : "light";
}

function TransIconPulse({ active, children }: { active: boolean; children: React.ReactNode }) {
  const scale = useSharedValue(1);
  useEffect(() => {
    if (!active) {
      cancelAnimation(scale);
      scale.value = 1;
      return;
    }
    scale.value = withRepeat(
      withTiming(1.012, { duration: 2800, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
  }, [active, scale]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  if (!active) {
    return <>{children}</>;
  }
  return <Animated.View style={pulseStyle}>{children}</Animated.View>;
}

const CARD_MAX = 420;
const CARD_GUTTER = 20;
const CARD_H_PAD = 18;

export function authScreenCardWidth(winW: number) {
  return Math.min(CARD_MAX, Math.max(280, winW - CARD_GUTTER * 2));
}

export function authScreenContentWidth(winW: number) {
  return authScreenCardWidth(winW) - CARD_H_PAD * 2;
}

type Props = {
  reduceMotion: boolean;
  /** Softer chrome and typography — sign-in / register. */
  variant?: "default" | "minimal";
  omitTitle?: boolean;
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  footer: ReactNode;
};

/**
 * Centered auth card + Callstack Liquid Glass. No full-screen backdrop here —
 * use `LiquidScreenBackground authAtmosphere` on auth routes for the soft wash.
 */
export default function AuthScreenLayout({
  reduceMotion,
  variant = "default",
  omitTitle,
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}: Props) {
  const { width: winW } = useWindowDimensions();
  const { palette, isDark } = usePalette();
  const typo = useAppTypography();
  const styles = createStyles(palette);

  const cardWidth = authScreenCardWidth(winW);

  const brandEnter = reduceMotion ? undefined : FadeInDown.duration(520).delay(0);
  const heroEnter = reduceMotion ? undefined : FadeInDown.duration(440).delay(40);
  const cardEnter = reduceMotion ? undefined : FadeInDown.duration(620).delay(90);
  const footEnter = reduceMotion ? undefined : FadeIn.duration(480).delay(160);

  const minimal = variant === "minimal";
  const titleColor = isDark ? palette.ink : AUTH_PALETTE.ink;
  const subtitleColor = isDark ? "rgba(245,242,255,0.72)" : "rgba(61,54,72,0.52)";
  const eyebrowColor = minimal
    ? isDark
      ? palette.inkMuted
      : "rgba(61,54,72,0.55)"
    : isDark
      ? AUTH_PALETTE.pink
      : "#c75a88";

  const showTitle = !omitTitle && title && title.trim().length > 0;
  const showEyebrow = eyebrow != null && eyebrow.trim().length > 0;
  const showSubtitle = subtitle != null && subtitle.trim().length > 0;
  const showHero = showEyebrow || showTitle || showSubtitle;

  const glassTint = minimal
    ? isDark
      ? "rgba(140, 200, 235, 0.07)"
      : "rgba(255, 235, 245, 0.42)"
    : isDark
      ? "rgba(255,175,199,0.12)"
      : "rgba(255, 190, 210, 0.22)";
  const glassFallback = isDark ? "rgba(38, 34, 48, 0.94)" : "rgba(255, 252, 253, 0.94)";

  const wordmarkPink = isDark ? TRANS.pink : TRANS.pinkDeep;
  const wordmarkBlue = isDark ? TRANS.blue : TRANS.blueDeep;

  return (
    <View style={[styles.root, { width: "100%" }]}>
      {minimal ? (
        <Animated.View
          entering={brandEnter}
          style={[styles.minimalHeader, !showHero && styles.minimalHeaderNoHero]}
        >
          <TransIconPulse active={!reduceMotion}>
            <View style={styles.minimalHeaderIconMark}>
              <AppBrandMark size={58} opticalOffsetY={-3} />
            </View>
          </TransIconPulse>
          <View style={styles.minimalHeaderWordmarkCol}>
            <View style={styles.minimalHeaderWordmarkRow}>
              <Text
                style={[
                  styles.minimalHeaderWordmark,
                  { fontSize: Math.round(15 * typo.scale), color: wordmarkPink },
                ]}
              >
                HRT{" "}
              </Text>
              <Text
                style={[
                  styles.minimalHeaderWordmark,
                  { fontSize: Math.round(15 * typo.scale), color: wordmarkBlue },
                ]}
              >
                Calendar
              </Text>
            </View>
            <LinearGradient
              colors={
                isDark
                  ? [TRANS.barPinkDark, TRANS.barWhiteDark, TRANS.barBlueDark]
                  : [TRANS.barPink, TRANS.barWhite, TRANS.barBlue]
              }
              locations={[0, 0.48, 1]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={styles.minimalHeaderTransBar}
            />
          </View>
        </Animated.View>
      ) : (
        <Animated.View entering={brandEnter} style={styles.brandWrap}>
          <AppBrandMark size={52} opticalOffsetY={-4} />
        </Animated.View>
      )}
      {showHero ? (
        <Animated.View entering={heroEnter} style={[styles.hero, minimal && styles.heroMinimal]}>
          {showEyebrow ? (
            <Text
              style={[
                styles.eyebrow,
                minimal && styles.eyebrowMinimal,
                { fontSize: Math.round((minimal ? 12 : 13) * typo.scale), color: eyebrowColor },
              ]}
            >
              {eyebrow!.trim()}
            </Text>
          ) : null}
          {showTitle ? (
            <Text
              style={[
                styles.title,
                minimal && styles.titleMinimal,
                {
                  fontSize: Math.round((minimal ? 24 : 26) * typo.scale),
                  color: titleColor,
                },
              ]}
            >
              {title}
            </Text>
          ) : null}
          {showSubtitle ? (
            <Text
              style={[
                styles.subtitle,
                minimal && styles.subtitleMinimal,
                {
                  fontSize: Math.round((minimal ? 13 : 14) * typo.scale),
                  color: subtitleColor,
                },
              ]}
            >
              {subtitle!.trim()}
            </Text>
          ) : null}
        </Animated.View>
      ) : null}

      <Animated.View entering={cardEnter} style={[styles.cardOuter, { width: cardWidth }]}>
        <View
          style={[
            styles.glassCard,
            Platform.OS === "web" ? { backgroundColor: glassFallback } : null,
            {
              borderColor: minimal
                ? isDark
                  ? "rgba(255, 185, 205, 0.2)"
                  : "rgba(200, 170, 210, 0.35)"
                : isDark
                  ? "rgba(116, 215, 236, 0.28)"
                  : "rgba(255, 175, 199, 0.45)",
              borderWidth: minimal ? 1 : 1.5,
            },
            Platform.OS === "ios" &&
              minimal && {
                shadowColor: isDark ? "rgba(130, 200, 235, 0.35)" : "rgba(230, 150, 185, 0.28)",
                shadowOffset: { width: 0, height: 10 },
                shadowOpacity: isDark ? 0.28 : 0.2,
                shadowRadius: 20,
              },
            Platform.OS === "ios" &&
              !minimal && {
                shadowColor: AUTH_PALETTE.pinkMid,
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: isDark ? 0.22 : 0.14,
                shadowRadius: 16,
              },
            Platform.OS === "android" && {
              elevation: 3,
            },
          ]}
        >
          {Platform.OS !== "web" ? (
            <LiquidBlurView
              intensity={
                isDark ? palette.liquidGlass.shell.dark : palette.liquidGlass.shell.light
              }
              tint={authCardBlurTint(isDark)}
              style={StyleSheet.absoluteFill}
              fallbackBackgroundColor={glassFallback}
            />
          ) : null}
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: glassTint,
                opacity: minimal ? (isDark ? 0.42 : 0.5) : isDark ? 0.38 : 0.44,
              },
            ]}
          />
          <LinearGradient
            colors={
              minimal
                ? isDark
                  ? [TRANS.barPinkDark, TRANS.barWhiteDark, TRANS.barBlueDark]
                  : ["rgba(255, 185, 210, 0.55)", "rgba(255, 255, 255, 0.65)", "rgba(160, 210, 245, 0.5)"]
                : ["rgba(255,181,203,0.85)", "rgba(116,215,236,0.75)"]
            }
            {...(minimal ? { locations: [0, 0.5, 1] as const } : {})}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={[styles.accentBar, minimal && { height: 3, opacity: isDark ? 0.75 : 0.65 }]}
          />
          <View style={[styles.cardPad, minimal && { paddingTop: 16, paddingBottom: 18 }]}>
            {minimal && !reduceMotion ? (
              <Animated.View entering={FadeIn.duration(560).delay(120)}>{children}</Animated.View>
            ) : (
              children
            )}
          </View>
        </View>
      </Animated.View>

      <Animated.View entering={footEnter} style={[styles.footer, { width: cardWidth }]}>
        <View
          style={[
            styles.footerInner,
            {
              borderColor: minimal
                ? isDark
                  ? "rgba(255, 185, 205, 0.16)"
                  : "rgba(175, 200, 230, 0.45)"
                : isDark
                  ? "rgba(116,215,236,0.22)"
                  : "rgba(255, 181, 203, 0.55)",
              backgroundColor: minimal
                ? isDark
                  ? "rgba(38,34,48,0.78)"
                  : "rgba(255, 252, 254, 0.9)"
                : isDark
                  ? "rgba(38,34,48,0.85)"
                  : "rgba(255, 250, 252, 0.92)",
            },
          ]}
        >
          {footer}
        </View>
      </Animated.View>
    </View>
  );
}

export function authFieldShell(
  palette: AppTheme,
  typoScale: number,
  isDark?: boolean,
  opts?: { minimal?: boolean },
) {
  const minimal = opts?.minimal === true;
  const bg = isDark ? palette.surface.cream : AUTH_PALETTE.sheetSolid;
  const border = minimal
    ? isDark
      ? "rgba(255, 185, 205, 0.2)"
      : "rgba(195, 175, 215, 0.38)"
    : isDark
      ? palette.outline.soft
      : "rgba(116, 215, 236, 0.38)";
  return {
    borderWidth: 1,
    borderRadius: minimal ? 14 : 14,
    paddingHorizontal: palette.space.lg + (minimal ? 0 : 2),
    paddingVertical: minimal ? 13 : 14,
    fontSize: Math.round(16 * typoScale),
    fontWeight: (minimal ? "500" : "600") as "500" | "600",
    color: isDark ? palette.ink : AUTH_PALETTE.ink,
    backgroundColor: bg,
    borderColor: border,
    minHeight: minimal ? 50 : 52,
  };
}

function createStyles(palette: AppTheme) {
  return StyleSheet.create({
    root: {
      position: "relative",
    },
    brandWrap: {
      alignItems: "flex-start",
      alignSelf: "flex-start" as const,
      marginBottom: 10,
    },
    /** Top-left brand row: logo + wordmark (HRT Calendar for the trans community). */
    minimalHeader: {
      width: "100%",
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "flex-start",
      marginBottom: 20,
    },
    minimalHeaderNoHero: {
      marginBottom: 22,
    },
    minimalHeaderIconMark: {
      alignItems: "center",
      justifyContent: "center",
    },
    minimalHeaderWordmarkCol: {
      flex: 1,
      marginLeft: 14,
      minWidth: 0,
      alignItems: "flex-start",
    },
    minimalHeaderWordmarkRow: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap" as const,
    },
    minimalHeaderWordmark: {
      fontWeight: "700",
      letterSpacing: 2.1,
      textTransform: "uppercase" as const,
    },
    minimalHeaderTransBar: {
      marginTop: 9,
      height: 3,
      width: 84,
      borderRadius: 2,
    },
    hero: {
      marginBottom: 14,
    },
    heroMinimal: {
      marginBottom: 16,
      alignItems: "center",
    },
    eyebrow: {
      fontWeight: "900",
      letterSpacing: 0.4,
      marginBottom: 4,
    },
    eyebrowMinimal: {
      fontWeight: "600",
      letterSpacing: 0.8,
      textTransform: "uppercase" as const,
    },
    title: {
      fontWeight: "900",
      letterSpacing: -0.5,
      lineHeight: 32,
      marginBottom: 4,
    },
    titleMinimal: {
      fontWeight: "700",
      letterSpacing: -0.35,
      lineHeight: 30,
      textAlign: "center" as const,
    },
    subtitle: {
      fontWeight: "600",
      lineHeight: 20,
      maxWidth: 360,
    },
    subtitleMinimal: {
      fontWeight: "500",
      lineHeight: 19,
      textAlign: "center" as const,
      maxWidth: 320,
    },
    cardOuter: {
      alignSelf: "center",
    },
    glassCard: {
      borderRadius: 22,
      overflow: "hidden",
    },
    accentBar: {
      height: 3,
      width: "100%",
      opacity: 0.85,
    },
    cardPad: {
      paddingHorizontal: CARD_H_PAD,
      paddingTop: 16,
      paddingBottom: 18,
    },
    footer: {
      marginTop: 14,
      alignSelf: "center",
    },
    footerInner: {
      borderRadius: 16,
      borderWidth: 1,
      paddingVertical: 10,
      paddingHorizontal: 12,
    },
  });
}
