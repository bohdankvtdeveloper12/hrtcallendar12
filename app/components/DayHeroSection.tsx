import { LinearGradient } from "expo-linear-gradient";
import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";

import type { AppTheme } from "../styles/designTokens";
import { useAppTypography } from "../hooks/useAppTypography";
import { usePalette } from "../hooks/usePalette";

type Props = {
  dateLabel: string;
  selectedDate: string;
  /** Secondary line under the date (schedule + emotion copy from parent) */
  secondaryLine: string;
  /** Hide the “Today” chip when the screen header already says “Today”. */
  suppressTodayChip?: boolean;
  reduceMotion?: boolean;
};

export default function DayHeroSection({
  dateLabel,
  selectedDate,
  secondaryLine,
  suppressTodayChip,
  reduceMotion,
}: Props) {
  const typo = useAppTypography();
  const { palette, isDark } = usePalette();
  const styles = useMemo(() => createDayHeroStyles(palette), [palette]);
  const gradColors = useMemo(
    () =>
      isDark
        ? (["rgba(36,44,54,0.92)", "rgba(30,36,48,0.88)", "rgba(26,32,42,0.85)"] as const)
        : (["rgba(255,255,255,0.92)", "rgba(248,240,255,0.88)", "rgba(232,244,255,0.85)"] as const),
    [isDark],
  );
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const isToday = selectedDate === todayIso;

  const anim = reduceMotion ? undefined : FadeInDown.duration(450);

  return (
    <Animated.View entering={anim} style={styles.wrap}>
      <LinearGradient
        colors={[...gradColors]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.grad}
      >
        <View style={styles.headRow}>
          <Text
            style={[styles.date, { fontSize: Math.round(23 * typo.scale) }]}
            numberOfLines={2}
          >
            {dateLabel}
          </Text>
          {isToday && !suppressTodayChip ? (
            <View style={styles.todayPill}>
              <Text style={styles.todayTxt}>Today</Text>
            </View>
          ) : !isToday ? (
            <View style={styles.plannedPill}>
              <Text style={styles.plannedTxt}>Plan</Text>
            </View>
          ) : null}
        </View>
        {secondaryLine.trim().length > 0 ? (
          <Animated.Text
            entering={reduceMotion ? undefined : FadeIn.duration(500).delay(80)}
            style={[styles.mood, { fontSize: Math.round(13 * typo.scale) }]}
            numberOfLines={2}
          >
            {secondaryLine.trim()}
          </Animated.Text>
        ) : null}
      </LinearGradient>
    </Animated.View>
  );
}

function createDayHeroStyles(p: AppTheme) {
  return StyleSheet.create({
    wrap: {
      borderRadius: p.radius.card,
      overflow: "hidden",
      marginBottom: 14,
      borderWidth: p.outline.width,
      borderColor: p.outline.soft,
      ...p.shadowMd,
    },
    grad: {
      paddingVertical: 14,
      paddingHorizontal: 16,
    },
    headRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
      marginBottom: 2,
    },
    todayPill: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: p.radius.round,
      backgroundColor: "rgba(233, 26, 138, 0.12)",
      borderWidth: 1,
      borderColor: "rgba(233, 26, 138, 0.35)",
    },
    todayTxt: {
      fontSize: 11,
      fontWeight: "900",
      color: p.accent.pinkDark,
      textTransform: "uppercase",
      letterSpacing: 0.6,
    },
    plannedPill: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: p.radius.round,
      backgroundColor: p.surface.white,
      borderWidth: p.outline.width,
      borderColor: p.outline.soft,
    },
    plannedTxt: {
      fontSize: 11,
      fontWeight: "900",
      color: p.inkMuted,
      textTransform: "uppercase",
      letterSpacing: 0.6,
    },
    date: {
      flex: 1,
      minWidth: 0,
      fontWeight: "900",
      color: p.ink,
      letterSpacing: -0.45,
    },
    mood: {
      marginTop: 8,
      fontWeight: "600",
      color: p.inkMuted,
      lineHeight: 19,
    },
  });
}
