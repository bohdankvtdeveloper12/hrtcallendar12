import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { BookOpen } from "lucide-react-native";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  AccessibilityInfo,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { usePalette } from "../hooks/usePalette";
import { withAlpha } from "../styles/designTokens";
import LiquidBlurView from "./LiquidBlurView";
import LiquidGlassShell from "./LiquidGlassShell";

function storageKey(userId: string | null) {
  return `mycalendar-board-micro-onboard:${userId ?? "guest"}`;
}

type Props = {
  eligible: boolean;
  userId: string | null;
  reduceMotion: boolean;
};

/** One-time on-canvas tip — soft ocean + mint, no harsh pink. */
function BoardMicroOnboarding({ eligible, userId, reduceMotion }: Props) {
  const { palette, isDark } = usePalette();
  const [dismissed, setDismissed] = useState<boolean | null>(null);
  const opacity = useSharedValue(0);

  const learning = useMemo(() => {
    const mint = palette.surface.mint;
    const sky = palette.surface.sky;
    /** Soft ocean — chip “Learning tip” */
    const chipBg = isDark ? "rgba(140, 200, 220, 0.16)" : "rgba(210, 238, 250, 0.92)";
    const chipBorder = isDark ? "rgba(150, 210, 228, 0.35)" : "rgba(150, 200, 220, 0.45)";
    const chipInk = isDark ? "#b8e8f2" : "#4a7d92";
    /** Card border + wash — mint / sky only */
    const sageBorder = isDark
      ? withAlpha(palette.accent.mint, 0.35)
      : withAlpha(sky, 0.4);
    const ctaBg = isDark ? "rgba(150, 230, 200, 0.2)" : "rgba(220, 248, 235, 0.95)";
    const ctaBorder = isDark ? "rgba(160, 220, 195, 0.4)" : "rgba(140, 210, 180, 0.5)";
    const ctaInk = isDark ? "#dff8ef" : "#3d7560";
    const cardGradient = isDark
      ? ([
          withAlpha(mint, 0.12),
          withAlpha(sky, 0.1),
          withAlpha(mint, 0.08),
        ] as const)
      : (["#f2fbf8", "#eef8fb", "#f0faf7"] as const);
    const scrim = isDark
      ? withAlpha(sky, 0.07)
      : withAlpha(sky, 0.05);
    /** Inline + / Today — soft ocean, not aggressive pink */
    const accentWord = isDark ? "#9ee0f0" : "#4a8fab";
    return {
      sageBorder,
      chipBg,
      chipBorder,
      chipInk,
      ctaBg,
      ctaBorder,
      ctaInk,
      cardGradient,
      scrim,
      accentWord,
    };
  }, [isDark, palette]);

  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem(storageKey(userId)).then((v) => {
      if (alive) setDismissed(v === "1");
    });
    return () => {
      alive = false;
    };
  }, [userId]);

  const show = eligible && dismissed === false;

  useEffect(() => {
    if (!show) {
      opacity.value = 0;
      return;
    }
    if (reduceMotion) {
      opacity.value = 1;
      return;
    }
    opacity.value = withTiming(1, { duration: 220 });
  }, [opacity, reduceMotion, show]);

  useEffect(() => {
    if (!show) return;
    const t = requestAnimationFrame(() => {
      const ann = AccessibilityInfo.announceForAccessibility;
      if (typeof ann === "function") {
        ann(
          "Learning tip: double-tap the board or use plus to add bubbles and link them by dragging close. Your day will be generated in the Today tab. Tap Got it to close.",
        );
      }
    });
    return () => cancelAnimationFrame(t);
  }, [show]);

  const onDismiss = useCallback(() => {
    setDismissed(true);
    void AsyncStorage.setItem(storageKey(userId), "1").catch(() => {});
  }, [userId]);

  const fadeStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  if (dismissed === null) return null;
  if (!show) return null;

  const web = Platform.OS === "web";

  return (
    <Animated.View
      style={[StyleSheet.absoluteFillObject, styles.layer, fadeStyle]}
      pointerEvents="box-none"
      accessibilityViewIsModal
    >
      <View
        style={[StyleSheet.absoluteFillObject, { backgroundColor: learning.scrim }]}
        pointerEvents="auto"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      <View
        style={[StyleSheet.absoluteFillObject, styles.centerSheet]}
        pointerEvents="box-none"
      >
        <LiquidGlassShell
          borderRadius={20}
          blur={!web}
          intensity={isDark ? 48 : 54}
          tintOpacity={0.2}
          sheenHeight={12}
          sheenOpacity={0.22}
          sheenVariant="diffuse"
          rim="airy"
          style={[
            styles.card,
            palette.shadowGlassAmbient,
            {
              borderColor: learning.sageBorder,
              borderWidth: 1.5,
            },
            web && { backgroundColor: learning.cardGradient[0] },
          ]}
        >
          {!web ? (
            <LiquidBlurView
              intensity={isDark ? 48 : 54}
              tint="light"
              style={StyleSheet.absoluteFillObject}
            />
          ) : null}
          <LinearGradient
            colors={[...learning.cardGradient]}
            locations={isDark ? [0, 0.55, 1] : [0, 0.45, 1]}
            style={[StyleSheet.absoluteFill, { borderRadius: 20 }]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          />
          <View style={styles.cardInner}>
            <View
              style={[
                styles.chip,
                {
                  backgroundColor: learning.chipBg,
                  borderColor: learning.chipBorder,
                },
              ]}
            >
              <BookOpen size={15} color={learning.chipInk} strokeWidth={2.4} />
              <Text style={[styles.chipLabel, { color: learning.chipInk }]}>
                Learning tip
              </Text>
            </View>

            <Text style={[styles.body, { color: palette.ink }]}>
              Double-tap the board or tap{" "}
              <Text style={{ fontWeight: "900", color: learning.accentWord }}>+</Text> to add
              bubbles, then drag them close to link.{" "}
              <Text style={{ fontWeight: "700", color: palette.inkMuted }}>
                Your day will be generated in the{" "}
                <Text style={{ fontWeight: "900", color: learning.accentWord }}>Today</Text> tab.
              </Text>
            </Text>

            <Pressable
              onPress={onDismiss}
              accessibilityRole="button"
              accessibilityLabel="Got it! — dismiss tip"
              style={({ pressed }) => [
                styles.cta,
                {
                  borderColor: learning.ctaBorder,
                  backgroundColor: pressed
                    ? isDark
                      ? "rgba(150, 230, 200, 0.32)"
                      : "rgba(200, 240, 218, 0.98)"
                    : learning.ctaBg,
                },
              ]}
            >
              <Text style={[styles.ctaLabel, { color: learning.ctaInk }]}>Got it!</Text>
            </Pressable>
          </View>
        </LiquidGlassShell>
      </View>
    </Animated.View>
  );
}

export default memo(BoardMicroOnboarding);

const styles = StyleSheet.create({
  layer: { zIndex: 56 },
  centerSheet: {
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 18,
  },
  card: {
    maxWidth: 318,
    width: "100%",
    overflow: "hidden",
  },
  cardInner: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 15,
    gap: 14,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  chipLabel: {
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.35,
    textTransform: "uppercase",
  },
  body: {
    fontSize: 16,
    fontWeight: "600",
    lineHeight: 24,
    letterSpacing: -0.08,
  },
  cta: {
    alignSelf: "center",
    marginTop: 2,
    paddingVertical: 11,
    paddingHorizontal: 26,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  ctaLabel: {
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
});
