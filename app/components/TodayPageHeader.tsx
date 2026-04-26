import { MaterialIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { getBrowseDayIconInfo, getDaypartForDate } from "../lib/todayHeaderDaypart";
import type { AppTheme } from "../styles/designTokens";
import { useAppTypography } from "../hooks/useAppTypography";
import { usePalette } from "../hooks/usePalette";

/** Trailing Plan control — fixed width so the hero does not jump when the day changes. */
const PLAN_RAIL_W = 82;

type Props = {
  /** Main word: “Today” or a short date when browsing other days */
  headline: string;
  /** Long calendar line, e.g. “Tuesday, April 21” */
  calendarLine: string;
  /** Signed-in user display name, optional */
  userLine?: string;
  /** Selected calendar day is “today” (device) */
  isViewingToday: boolean;
};

/**
 * Date hero for the Today tab (brand chrome lives in `AppShellTabHeader` above).
 */
export default function TodayPageHeader({
  headline,
  calendarLine,
  userLine,
  isViewingToday,
}: Props) {
  const typo = useAppTypography();
  const { palette, isDark } = usePalette();
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);

  const headSize = Math.round(32 * typo.scale);
  const headLh = Math.round(headSize * 1.08);
  const heroSurface = isDark ? "rgba(32, 28, 48, 0.98)" : "rgba(255, 250, 252, 0.99)";
  const borderHero = isDark ? "rgba(255, 255, 255, 0.11)" : "rgba(220, 170, 200, 0.4)";
  const headColor = isDark ? "rgba(255, 248, 252, 0.98)" : palette.ink;
  const userColor = isDark ? "rgba(220, 210, 240, 0.82)" : palette.inkMuted;
  const calColor = isDark ? "rgba(255, 248, 252, 0.96)" : palette.ink;
  const planIcon = isDark ? "rgba(255,248,252,0.92)" : palette.accent.pinkDark;
  const planTxt = isDark ? "rgba(255, 245, 252, 0.92)" : palette.accent.pinkDark;
  /** Bumps on the minute so sunrise / day / night icons track device local time. */
  const [daypartTick, setDaypartTick] = useState(0);
  useEffect(() => {
    if (!isViewingToday) return;
    const id = setInterval(() => setDaypartTick((n) => n + 1), 60_000);
    return () => clearInterval(id);
  }, [isViewingToday]);

  const { Icon: DaypartIcon, a11yLabel: daypartA11y } = useMemo(
    () => (isViewingToday ? getDaypartForDate(new Date()) : getBrowseDayIconInfo()),
    [isViewingToday, daypartTick],
  );
  const iconSize = Math.round(26 * typo.scale);
  const daypartIconTint = headColor;
  const daypartChipBg = isDark
    ? "rgba(255, 255, 255, 0.09)"
    : "rgba(240, 100, 150, 0.12)";

  return (
    <View
      style={[
        styles.outer,
        { backgroundColor: heroSurface, borderColor: borderHero },
      ]}
    >
      <View style={styles.accentStripe} />
      <View style={styles.inner}>
        <View style={styles.topLineRow}>
          <View
            style={[
              styles.headlineSlot,
              { minWidth: 0, flex: 1 },
            ]}
          >
            <Text
              style={[
                styles.headline,
                {
                  fontSize: headSize,
                  lineHeight: headLh,
                  color: headColor,
                },
              ]}
              numberOfLines={1}
              ellipsizeMode="tail"
              maxFontSizeMultiplier={1.2}
            >
              {headline}
            </Text>
          </View>
          <View
            style={[
              styles.daypartChip,
              { width: 44, height: 44, backgroundColor: daypartChipBg, borderColor: borderHero },
            ]}
            accessibilityRole="image"
            accessibilityLabel={daypartA11y}
            accessible
          >
            <DaypartIcon
              size={iconSize}
              color={daypartIconTint}
              strokeWidth={2.15}
            />
          </View>
        </View>
        {userLine ? (
          <Text
            style={[
              styles.userLine,
              {
                fontSize: Math.round(15 * typo.scale),
                color: userColor,
              },
            ]}
            numberOfLines={1}
          >
            {userLine}
          </Text>
        ) : null}
        <View style={styles.dateRow}>
          <Text
            style={[
              styles.calendarLine,
              {
                fontSize: Math.round(16 * typo.scale),
                color: calColor,
              },
            ]}
            numberOfLines={2}
          >
            {calendarLine}
          </Text>
          <View style={[styles.planRail, { width: PLAN_RAIL_W }]}>
            <Pressable
              onPress={() => router.push("/calendar")}
              accessibilityRole="button"
              accessibilityLabel="Open Plan calendar"
              accessibilityHint="Pick a day on the month calendar"
              style={({ pressed }) => [
                styles.planPill,
                isViewingToday ? styles.planPillIdle : styles.planPillAway,
                pressed && styles.planPillPressed,
              ]}
            >
              <MaterialIcons name="calendar-month" size={15} color={planIcon} />
              <Text style={[styles.planPillTxt, { color: planTxt }]}>Plan</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

function createStyles(p: AppTheme, isDark: boolean) {
  return StyleSheet.create({
    outer: {
      borderRadius: p.radius.card + 2,
      overflow: "hidden",
      marginBottom: 18,
      borderWidth: p.outline.width,
      ...p.shadowSoft,
    },
    accentStripe: {
      position: "absolute",
      left: 0,
      top: 0,
      bottom: 0,
      width: 5,
      backgroundColor: p.accent.pink,
      borderTopLeftRadius: p.radius.card + 2,
      borderBottomLeftRadius: p.radius.card + 2,
    },
    inner: {
      marginLeft: 3,
      paddingHorizontal: p.space.lg,
      paddingVertical: 20,
      paddingBottom: 18,
    },
    topLineRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: 10,
      marginBottom: 4,
      width: "100%",
    },
    daypartChip: {
      borderRadius: 14,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    },
    headlineSlot: {
      minWidth: 0,
    },
    headline: {
      fontWeight: "900",
      letterSpacing: -0.8,
    },
    userLine: {
      fontWeight: "600",
      marginBottom: 12,
    },
    dateRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: 10,
    },
    calendarLine: {
      flex: 1,
      minWidth: 0,
      fontWeight: "700",
      letterSpacing: -0.2,
      lineHeight: 22,
    },
    planRail: {
      flexShrink: 0,
      alignItems: "stretch",
      justifyContent: "flex-start",
      paddingTop: 1,
    },
    planPill: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
      minHeight: 34,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: p.radius.round,
      borderWidth: p.outline.width,
    },
    planPillIdle: {
      backgroundColor: isDark ? "transparent" : "rgba(255, 255, 255, 0.72)",
      borderColor: isDark
        ? "rgba(255, 255, 255, 0.26)"
        : "rgba(200, 120, 160, 0.38)",
    },
    planPillAway: {
      backgroundColor: isDark ? "rgba(255, 255, 255, 0.12)" : "rgba(255, 200, 220, 0.4)",
      borderColor: isDark
        ? "rgba(255, 255, 255, 0.34)"
        : "rgba(200, 120, 160, 0.48)",
    },
    planPillPressed: {
      opacity: 0.82,
    },
    planPillTxt: {
      fontSize: 11,
      fontWeight: "900",
      textTransform: "uppercase",
      letterSpacing: 0.45,
    },
  });
}
