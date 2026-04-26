import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Calendar } from "react-native-calendars";

import { usePalette } from "../hooks/usePalette";
import { withAlpha } from "../styles/designTokens";
import GlassCard from "./GlassCard";

type Props = {
  selected: string;
  onSelect: (date: string) => void;
  medicationDates: string[];
  /** 0 = Sunday (US default), 1 = Monday */
  firstDay?: 0 | 1;
};

export default function CalendarView({
  selected,
  onSelect,
  medicationDates,
  firstDay = 0,
}: Props) {
  const { palette, isDark } = usePalette();

  const markedDates = useMemo(() => {
    const m: Record<string, object> = {};
    const dotColor = isDark ? "#7CF0D8" : palette.accent.mint;
    for (const d of medicationDates) {
      m[d] = {
        marked: true,
        dotColor,
      };
    }
    m[selected] = {
      ...(m[selected] as object | undefined),
      selected: true,
      selectedColor: palette.accent.pink,
      selectedTextColor: palette.semantic.primaryForeground,
    };
    return m;
  }, [
    isDark,
    medicationDates,
    palette.accent.pink,
    palette.accent.mint,
    palette.semantic.primaryForeground,
    selected,
  ]);

  /**
   * Light: solid card so grid separates from blush screen mesh.
   * Dark: muted panel + bright rim (see previous tweak).
   */
  /** Slightly above `semantic.muted` so day numerals read clearly in dark. */
  const cardSurface = isDark ? "#3A3448" : palette.semantic.card;
  const cardBorder = isDark
    ? "rgba(240, 232, 255, 0.32)"
    : withAlpha(palette.semantic.border, 0.85);

  const calendarTheme = useMemo(() => {
    if (!isDark) {
      return {
        calendarBackground: "transparent",
        textSectionTitleColor: "#4A3D58",
        dayTextColor: "#2C2438",
        textDisabledColor: "#A898B8",
        textInactiveColor: "#C4B8D0",
        monthTextColor: "#B03078",
        arrowColor: "#1A8AB0",
        /** `surface.yellow` in light is accent wash — too faint for “today”; use a real chip. */
        todayTextColor: "#4A3410",
        todayBackgroundColor: "rgba(255, 214, 120, 0.92)",
        selectedDayBackgroundColor: palette.accent.pink,
        selectedDayTextColor: palette.semantic.primaryForeground,
        textDayFontWeight: "800" as const,
        textMonthFontWeight: "900" as const,
        textDayHeaderFontWeight: "800" as const,
        textDayFontSize: 17,
        textMonthFontSize: 20,
        textDayHeaderFontSize: 12,
      };
    }
    return {
      calendarBackground: "transparent",
      textSectionTitleColor: "#F8F4FF",
      dayTextColor: "#FFFFFF",
      textDisabledColor: "#9A90B0",
      textInactiveColor: "#8A8298",
      monthTextColor: "#FFD0EC",
      arrowColor: "#B8F0FF",
      todayTextColor: "#1A1424",
      todayBackgroundColor: "rgba(255, 220, 150, 0.88)",
      selectedDayBackgroundColor: palette.accent.pink,
      selectedDayTextColor: palette.semantic.primaryForeground,
      textDayFontWeight: "800" as const,
      textMonthFontWeight: "900" as const,
      textDayHeaderFontWeight: "800" as const,
      textDayFontSize: 18,
      textMonthFontSize: 21,
      textDayHeaderFontSize: 13,
    };
  }, [isDark, palette]);

  return (
    <GlassCard
      contentPadding={0}
      variant="white"
      glass={false}
      elevation="soft"
      radii={palette.radius.glassLg}
      style={[
        styles.card,
        {
          backgroundColor: cardSurface,
          borderColor: cardBorder,
          borderWidth: 1,
        },
      ]}
    >
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View
            style={[
              styles.dot,
              { backgroundColor: isDark ? "#7CF0D8" : palette.accent.mint },
            ]}
          />
          <Text
            style={[
              styles.legendTxt,
              { color: isDark ? "#F0EAFF" : palette.inkMuted },
            ]}
          >
            Has doses
          </Text>
        </View>
        <View style={styles.legendItem}>
          <View
            style={[
              styles.dotRing,
              {
                borderColor: isDark ? "#FFB8E0" : palette.accent.pink,
                backgroundColor: isDark
                  ? "rgba(255, 170, 210, 0.22)"
                  : palette.surface.pinkSoft,
              },
            ]}
          />
          <Text
            style={[
              styles.legendTxt,
              { color: isDark ? "#F0EAFF" : palette.inkMuted },
            ]}
          >
            Selected
          </Text>
        </View>
      </View>
      <View style={styles.pad}>
        <Calendar
          key={isDark ? "cal-dark" : "cal-light"}
          firstDay={firstDay}
          onDayPress={(day) => onSelect(day.dateString)}
          markedDates={markedDates}
          enableSwipeMonths
          hideExtraDays
          theme={calendarTheme}
        />
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 6 },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 4,
  },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  dotRing: {
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
  },
  legendTxt: { fontSize: 12, fontWeight: "700" },
  pad: {
    marginHorizontal: 2,
    marginTop: 4,
    marginBottom: 10,
    paddingHorizontal: 6,
  },
});
