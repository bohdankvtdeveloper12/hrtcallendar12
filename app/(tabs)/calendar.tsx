import { LinearGradient } from "expo-linear-gradient";
import { MaterialIcons } from "@expo/vector-icons";
import { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import AppShellTabHeader from "../components/AppShellTabHeader";
import CalendarView from "../components/CalendarView";
import LiquidScreenBackground from "../components/LiquidScreenBackground";
import PlanCopyDayPanel from "../components/PlanCopyDayPanel";
import PlanPharmacyRangeCard from "../components/PlanPharmacyRangeCard";
import PlanSectionLabel from "../components/PlanSectionLabel";
import TabSceneSlide from "../components/TabSceneSlide";
import { formatBoardDateReadable, formatYmdLocal } from "../lib/boardDateYmd";
import { usePalette } from "../hooks/usePalette";
import { usePharmacyStore } from "../store/usePharmacyStore";

export default function CalendarTab() {
  const insets = useSafeAreaInsets();
  const { palette, isDark } = usePalette();
  const { selectedDate, setSelectedDate, medicationDates, preferences } =
    usePharmacyStore();
  const weekFirstDay: 0 | 1 =
    preferences.weekStartsOn === "monday" ? 1 : 0;

  const todayIso = useMemo(() => formatYmdLocal(new Date()), []);

  const selectedLabel = useMemo(
    () => formatBoardDateReadable(selectedDate),
    [selectedDate],
  );

  const isToday = selectedDate === todayIso;

  const padH = palette.layout.tabScreenPadH;
  const padTopExtra = palette.layout.tabScreenPadTopExtra;

  return (
    <LiquidScreenBackground>
      <TabSceneSlide>
        <View style={styles.root}>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={{
              paddingHorizontal: padH,
              paddingTop: insets.top + padTopExtra,
              paddingBottom: insets.bottom + 32,
            }}
            showsVerticalScrollIndicator={false}
          >
            <AppShellTabHeader
              paddingTop={0}
              subtitle="Pick a day, then copy it to other dates or a range"
            />

            <View style={styles.dateRow}>
              <View
                style={[
                  styles.datePill,
                  {
                    backgroundColor: palette.surface.pinkSoft,
                    borderColor: palette.outline.soft,
                  },
                ]}
              >
                <MaterialIcons
                  name="calendar-today"
                  size={18}
                  color={palette.accent.pinkDark}
                />
                <Text
                  style={[styles.datePillTxt, { color: palette.ink }]}
                  numberOfLines={1}
                >
                  {selectedLabel}
                </Text>
              </View>
              <View style={styles.todayTrail}>
                {!isToday ? (
                  <Pressable
                    onPress={() => setSelectedDate(todayIso)}
                    accessibilityRole="button"
                    accessibilityLabel="Jump to today"
                    style={styles.todayTrailBtn}
                  >
                    <LinearGradient
                      colors={
                        isDark
                          ? [palette.accent.teal, palette.accent.lilac]
                          : ["#5CC8F0", "#E8B8F8"]
                      }
                      start={{ x: 0, y: 0.5 }}
                      end={{ x: 1, y: 0.5 }}
                      style={styles.todayGrad}
                    >
                      <MaterialIcons name="bolt" size={16} color="#FFFFFF" />
                      <Text style={styles.todayGradTxt}>Today</Text>
                    </LinearGradient>
                  </Pressable>
                ) : (
                  <View
                    style={[
                      styles.todayBadge,
                      { backgroundColor: palette.surface.mint },
                    ]}
                  >
                    <Text
                      style={[styles.todayBadgeTxt, { color: palette.ink }]}
                      numberOfLines={1}
                    >
                      On today
                    </Text>
                  </View>
                )}
              </View>
            </View>

            <PlanSectionLabel
              palette={palette}
              icon="calendar-month"
              label="Calendar"
              accentColor={palette.accent.pinkDark}
            />
            <CalendarView
              selected={selectedDate}
              onSelect={setSelectedDate}
              medicationDates={medicationDates}
              firstDay={weekFirstDay}
            />

            <View style={{ height: 14 }} />

            <PlanCopyDayPanel sourceDate={selectedDate} />

            <View style={{ height: 20 }} />

            <PlanSectionLabel
              palette={palette}
              icon="medication"
              label="Meds this week"
              accentColor={palette.accent.mint}
            />
            <PlanPharmacyRangeCard anchorDate={selectedDate} />
          </ScrollView>
        </View>
      </TabSceneSlide>
    </LiquidScreenBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  dateRow: {
    flexDirection: "row",
    alignItems: "stretch",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 18,
  },
  /** Fixed width so “Today” vs “On today” never shifts the date pill. */
  todayTrail: {
    width: 128,
    flexShrink: 0,
    justifyContent: "center",
  },
  todayTrailBtn: {
    width: "100%",
    borderRadius: 16,
    overflow: "hidden",
  },
  datePill: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  datePillTxt: {
    fontSize: 15,
    fontWeight: "800",
    flex: 1,
  },
  todayGrad: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  todayGradTxt: {
    color: "#FFFFFF",
    fontWeight: "900",
    fontSize: 14,
  },
  todayBadge: {
    flex: 1,
    width: "100%",
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  todayBadgeTxt: {
    fontSize: 13,
    fontWeight: "800",
  },
});
