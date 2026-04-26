import { LinearGradient } from "expo-linear-gradient";
import { MaterialIcons } from "@expo/vector-icons";
import { ImpactFeedbackStyle } from "expo-haptics";
import { appHaptics } from "@/lib/appHaptics";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type ListRenderItemInfo,
} from "react-native";
import { Calendar } from "react-native-calendars";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import type { DayActivity } from "../../lib/dayActivity";
import type { AppTheme } from "../styles/designTokens";
import { useAppTypography } from "../hooks/useAppTypography";
import { usePalette } from "../hooks/usePalette";
import LiquidBlurView from "./LiquidBlurView";
import LiquidGlassShell from "./LiquidGlassShell";

const MS_DAY = 86400000;

function addDays(base: Date, offset: number) {
  const d = new Date(base);
  d.setDate(d.getDate() + offset);
  return d;
}

function toISO(d: Date) {
  return d.toISOString().split("T")[0];
}

function parseISODate(iso: string): Date {
  return new Date(`${iso}T12:00:00`);
}

/** Index of iso in [rangeStart, …]; clamped */
function dayIndexFor(iso: string, rangeStart: Date, dayCount: number): number {
  const t = parseISODate(iso).getTime();
  const t0 = rangeStart.getTime();
  const idx = Math.round((t - t0) / MS_DAY);
  return Math.max(0, Math.min(dayCount - 1, idx));
}

function firstOfMonth(y: number, m0: number) {
  return new Date(y, m0, 1, 12, 0, 0);
}

function monthYearLabel(y: number, m0: number) {
  return firstOfMonth(y, m0).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
}

type Props = {
  selected: string;
  onSelect: (date: string) => void;
  activityByDate?: Record<string, DayActivity>;
  reduceMotion?: boolean;
  showActivityDots?: boolean;
  /** Advanced: wide range, month controls, calendar picker, liquid shell */
  variant?: "board" | "minimal";
};

export type DateStripMetrics = {
  chipW: number;
  chipGap: number;
  padH: number;
  shellRadius: number;
  compact: boolean;
};

export default function DateStrip({
  selected,
  onSelect,
  activityByDate,
  reduceMotion,
  showActivityDots = false,
  variant = "minimal",
}: Props) {
  const { palette, isDark } = usePalette();
  const stripMetrics = useMemo<DateStripMetrics>(
    () =>
      variant === "board"
        ? {
            chipW: 56,
            chipGap: 6,
            padH: 6,
            shellRadius: 20,
            compact: true,
          }
        : {
            chipW: 72,
            chipGap: 10,
            padH: 10,
            shellRadius: 24,
            compact: false,
          },
    [variant],
  );
  const stride = stripMetrics.chipW + stripMetrics.chipGap;
  const styles = useMemo(
    () => makeDateStripStyles(palette, isDark, stripMetrics),
    [palette, isDark, stripMetrics],
  );
  const listRef = useRef<FlatList<number>>(null);
  const typo = useAppTypography();
  const wkSize = Math.round((variant === "board" ? 9 : 10) * typo.scale);
  const daySize = Math.round((variant === "board" ? 17 : 20) * typo.scale);
  const [pickerOpen, setPickerOpen] = useState(false);

  const { rangeStart, dayCount } = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const start = new Date(y - 2, 0, 1, 12, 0, 0);
    const end = new Date(y + 6, 11, 31, 12, 0, 0);
    const count = Math.round((end.getTime() - start.getTime()) / MS_DAY) + 1;
    return { rangeStart: start, dayCount: count };
  }, []);

  const data = useMemo(
    () => Array.from({ length: dayCount }, (_, i) => i),
    [dayCount],
  );

  const todayIso = useMemo(() => new Date().toISOString().split("T")[0], []);

  const focusMonth = useMemo(() => {
    const d = parseISODate(selected);
    return { y: d.getFullYear(), m0: d.getMonth() };
  }, [selected]);

  const scrollToIndexSafe = useCallback(
    (index: number, animated: boolean) => {
      if (!listRef.current || index < 0 || index >= dayCount) return;
      try {
        listRef.current.scrollToIndex({
          index,
          viewPosition: 0.5,
          animated,
        });
      } catch {
        listRef.current.scrollToOffset({
          offset: Math.max(0, stripMetrics.padH + index * stride - 120),
          animated,
        });
      }
    },
    [dayCount, stride, stripMetrics.padH],
  );

  const scrollToSelected = useCallback(() => {
    const idx = dayIndexFor(selected, rangeStart, dayCount);
    requestAnimationFrame(() => scrollToIndexSafe(idx, !reduceMotion));
  }, [dayCount, rangeStart, reduceMotion, scrollToIndexSafe, selected]);

  useEffect(() => {
    const t = requestAnimationFrame(scrollToSelected);
    return () => cancelAnimationFrame(t);
  }, [scrollToSelected]);

  const goMonth = useCallback(
    (delta: -1 | 1) => {
      const d = firstOfMonth(focusMonth.y, focusMonth.m0);
      d.setMonth(d.getMonth() + delta);
      const iso = toISO(d);
      const idx = dayIndexFor(iso, rangeStart, dayCount);
      scrollToIndexSafe(idx, !reduceMotion);
      onSelect(iso);
      appHaptics.impactAsync(ImpactFeedbackStyle.Light).catch(() => {});
    },
    [dayCount, focusMonth.m0, focusMonth.y, onSelect, rangeStart, reduceMotion, scrollToIndexSafe],
  );

  const getItemLayout = useCallback(
    (_: unknown, index: number) => ({
      length: stride,
      offset: stripMetrics.padH + index * stride,
      index,
    }),
    [stride, stripMetrics.padH],
  );

  const renderItem = useCallback(
    ({ item: index }: ListRenderItemInfo<number>) => {
      const item = addDays(rangeStart, index);
      const dateStr = toISO(item);
      const isSel = selected === dateStr;
      const isToday = dateStr === todayIso;
      const act = activityByDate?.[dateStr];
      return (
        <DateChip
          date={item}
          dateStr={dateStr}
          isSelected={isSel}
          isToday={isToday}
          activity={act}
          wkSize={wkSize}
          daySize={daySize}
          reduceMotion={reduceMotion}
          showActivityDots={showActivityDots}
          glassEnhanced={variant === "board"}
          palette={palette}
          styles={styles}
          isDark={isDark}
          onPress={() => onSelect(dateStr)}
        />
      );
    },
    [
      activityByDate,
      daySize,
      onSelect,
      rangeStart,
      reduceMotion,
      selected,
      showActivityDots,
      styles,
      todayIso,
      variant,
      wkSize,
      palette,
      isDark,
    ],
  );

  const markedPicker = useMemo(
    () => ({
      [selected]: {
        selected: true,
        selectedColor: palette.accent.pink,
        selectedTextColor: palette.semantic.primaryForeground,
      },
    }),
    [palette.accent.pink, palette.semantic.primaryForeground, selected],
  );

  const minDateStr = toISO(rangeStart);
  const maxDateStr = toISO(addDays(rangeStart, dayCount - 1));

  const listScrollProps =
    variant === "board"
      ? {
          snapToInterval: stride,
          snapToAlignment: "start" as const,
          disableIntervalMomentum: true,
          decelerationRate: "normal" as const,
          scrollEventThrottle: 16,
          ...(Platform.OS === "android"
            ? { overScrollMode: "never" as const }
            : {}),
        }
      : {
          decelerationRate: "normal" as const,
          scrollEventThrottle: 16,
        };

  const list = (
    <FlatList
      ref={listRef}
      data={data}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyExtractor={(i) => String(i)}
      renderItem={renderItem}
      getItemLayout={getItemLayout}
      initialNumToRender={18}
      maxToRenderPerBatch={12}
      windowSize={7}
      removeClippedSubviews={Platform.OS === "android"}
      contentContainerStyle={styles.row}
      {...listScrollProps}
      onScrollToIndexFailed={(info) => {
        const offset = Math.max(0, stripMetrics.padH + info.index * stride - 100);
        setTimeout(() => {
          listRef.current?.scrollToOffset({ offset, animated: !reduceMotion });
        }, 80);
      }}
    />
  );

  if (variant === "minimal") {
    return <View style={styles.wrapMinimal}>{list}</View>;
  }

  return (
    <View style={styles.boardOuter}>
      <LiquidGlassShell
        blur={Platform.OS !== "web"}
        borderRadius={stripMetrics.shellRadius}
        intensity={
          isDark
            ? palette.liquidGlass.dateStripShell.dark
            : palette.liquidGlass.dateStripShell.light
        }
        tintOpacity={0.4}
        sheenHeight={stripMetrics.compact ? 13 : 15}
        sheenOpacity={0.34}
        sheenVariant="diffuse"
        liquidHighlight
        ambientFloor
        rim="airy"
        style={[palette.shadowGlassAmbient, styles.glassShell]}
      >
        <View style={styles.shellInner}>
          <MonthToolbar
            label={monthYearLabel(focusMonth.y, focusMonth.m0)}
            onPrev={() => goMonth(-1)}
            onNext={() => goMonth(1)}
            onOpenCalendar={() => setPickerOpen(true)}
            palette={palette}
            styles={styles}
            isDark={isDark}
            compact={stripMetrics.compact}
          />
          {list}
          <Text style={styles.rangeHint} numberOfLines={1}>
            {minDateStr.slice(0, 4)}–{maxDateStr.slice(0, 4)} · scroll or pick any day
          </Text>
        </View>
      </LiquidGlassShell>

      <Modal transparent visible={pickerOpen} animationType="fade">
        <Pressable style={styles.pickerBackdrop} onPress={() => setPickerOpen(false)}>
          <Pressable style={styles.pickerSheet} onPress={() => undefined}>
            <Text style={styles.pickerTitle}>Go to date</Text>
            <Calendar
              current={selected}
              minDate={minDateStr}
              maxDate={maxDateStr}
              onDayPress={(day) => {
                onSelect(day.dateString);
                setPickerOpen(false);
                requestAnimationFrame(() => {
                  const idx = dayIndexFor(day.dateString, rangeStart, dayCount);
                  scrollToIndexSafe(idx, true);
                });
              }}
              markedDates={markedPicker}
              enableSwipeMonths
              theme={{
                calendarBackground: palette.surface.white,
                textSectionTitleColor: palette.ink,
                dayTextColor: palette.ink,
                textDisabledColor: palette.inkFaint,
                monthTextColor: palette.accent.pinkDark,
                arrowColor: palette.ink,
                todayTextColor: palette.ink,
                todayBackgroundColor: palette.surface.yellow,
                selectedDayBackgroundColor: palette.accent.pink,
                selectedDayTextColor: palette.semantic.primaryForeground,
                textDayFontWeight: "700",
                textMonthFontWeight: "900",
                textDayHeaderFontWeight: "800",
                textDayFontSize: 16,
                textMonthFontSize: 19,
                textDayHeaderFontSize: 12,
              }}
            />
            <Pressable style={styles.pickerClose} onPress={() => setPickerOpen(false)}>
              <Text style={styles.pickerCloseTxt}>Close</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function MonthToolbar({
  label,
  onPrev,
  onNext,
  onOpenCalendar,
  palette,
  styles,
  isDark,
  compact,
}: {
  label: string;
  onPrev: () => void;
  onNext: () => void;
  onOpenCalendar: () => void;
  palette: AppTheme;
  styles: ReturnType<typeof makeDateStripStyles>;
  isDark: boolean;
  compact: boolean;
}) {
  const chev = compact ? 22 : 26;
  const calIcon = compact ? 19 : 22;
  return (
    <View style={styles.toolbar}>
      <View style={styles.toolbarWing}>
        <TouchableOpacity
          onPress={onPrev}
          style={styles.toolHit}
          accessibilityRole="button"
          accessibilityLabel="Previous month"
        >
          <MaterialIcons name="chevron-left" size={chev} color={palette.ink} />
        </TouchableOpacity>
      </View>
      <View style={styles.toolbarCenter}>
        <Text style={styles.monthLabel}>{label}</Text>
      </View>
      <View style={[styles.toolbarWing, styles.toolbarWingEnd]}>
        <TouchableOpacity
          onPress={onNext}
          style={styles.toolHit}
          accessibilityRole="button"
          accessibilityLabel="Next month"
        >
          <MaterialIcons name="chevron-right" size={chev} color={palette.ink} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={onOpenCalendar}
          style={styles.calBtn}
          accessibilityRole="button"
          accessibilityLabel="Open calendar to pick any date"
        >
        {Platform.OS === "web" ? null : (
          <LiquidBlurView
            intensity={
              isDark
                ? palette.liquidGlass.calButton.dark
                : palette.liquidGlass.calButton.light
            }
            tint={isDark ? "dark" : "light"}
            style={StyleSheet.absoluteFillObject}
          />
        )}
        <LinearGradient
          colors={
            isDark
              ? ["rgba(44,52,62,0.85)", "rgba(36,40,52,0.55)"]
              : ["rgba(255,255,255,0.75)", "rgba(255,228,248,0.5)"]
          }
          style={StyleSheet.absoluteFill}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        />
        <View style={styles.calIcon}>
          <MaterialIcons
            name="calendar-month"
            size={calIcon}
            color={palette.accent.pinkDark}
          />
        </View>
      </TouchableOpacity>
      </View>
    </View>
  );
}

function DateChip({
  date,
  dateStr,
  isSelected,
  isToday,
  activity,
  wkSize,
  daySize,
  reduceMotion,
  showActivityDots,
  glassEnhanced,
  palette,
  styles,
  isDark,
  onPress,
}: {
  date: Date;
  dateStr: string;
  isSelected: boolean;
  isToday: boolean;
  activity?: DayActivity;
  wkSize: number;
  daySize: number;
  reduceMotion?: boolean;
  showActivityDots: boolean;
  glassEnhanced?: boolean;
  palette: AppTheme;
  styles: ReturnType<typeof makeDateStripStyles>;
  isDark: boolean;
  onPress: () => void;
}) {
  const scale = useSharedValue(isSelected ? 1 : 0.96);

  useEffect(() => {
    if (reduceMotion) {
      scale.value = isSelected ? 1 : 0.96;
      return;
    }
    scale.value = withSpring(isSelected ? 1.05 : 0.96, { damping: 17, stiffness: 220 });
  }, [isSelected, reduceMotion, scale]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const weekday = date.toLocaleDateString(undefined, { weekday: "short" });

  const chipBlur = glassEnhanced
    ? isDark
      ? palette.liquidGlass.dateChipGlass.dark
      : palette.liquidGlass.dateChipGlass.light
    : isDark
      ? palette.liquidGlass.dateChipIdle.dark
      : palette.liquidGlass.dateChipIdle.light;

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      accessibilityRole="button"
      accessibilityLabel={`${weekday} ${date.getDate()}${isToday ? ", today" : ""}`}
      accessibilityState={{ selected: isSelected }}
      onPress={onPress}
      style={styles.chipTouch}
    >
      <Animated.View
        style={[
          styles.chipOuter,
          glassEnhanced && styles.chipOuterBoard,
          isSelected && styles.chipOuterOn,
          animStyle,
        ]}
      >
        {isSelected ? (
          <LinearGradient
            colors={[
              palette.accent.pink,
              palette.accent.pinkDark,
              "#FFE4F2",
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.chip, styles.chipFill, showActivityDots && styles.chipTall]}
          >
            {isToday ? (
              <View style={styles.todayBadge}>
                <Text style={styles.todayBadgeTxt}>Now</Text>
              </View>
            ) : null}
            <Text style={[styles.wk, styles.wkOn, { fontSize: wkSize }]}>{weekday}</Text>
            <Text style={[styles.day, styles.dayOn, { fontSize: daySize }]}>{date.getDate()}</Text>
            {showActivityDots ? (
              <ActivityDots activity={activity} onLight palette={palette} styles={styles} />
            ) : null}
          </LinearGradient>
        ) : Platform.OS === "web" ? (
          <View style={[styles.chip, styles.chipGlassWeb, showActivityDots && styles.chipTall]}>
            {isToday ? (
              <View style={styles.todayBadgeMuted}>
                <Text style={styles.todayBadgeTxtMuted}>Now</Text>
              </View>
            ) : null}
            <Text style={[styles.wk, { fontSize: wkSize }]}>{weekday}</Text>
            <Text style={[styles.day, { fontSize: daySize }]}>{date.getDate()}</Text>
            {showActivityDots ? (
              <ActivityDots activity={activity} onLight={false} palette={palette} styles={styles} />
            ) : null}
          </View>
        ) : (
          <View style={[styles.chip, styles.chipGlass, showActivityDots && styles.chipTall]}>
            <LiquidBlurView
              intensity={chipBlur}
              tint={isDark ? "dark" : "light"}
              style={StyleSheet.absoluteFillObject}
            />
            <LinearGradient
              colors={
                isDark
                  ? glassEnhanced
                    ? ["rgba(44,50,60,0.92)", "rgba(36,40,50,0.65)", "rgba(30,36,46,0.6)"]
                    : ["rgba(40,46,56,0.88)", "rgba(34,38,48,0.58)"]
                  : glassEnhanced
                    ? ["rgba(255,255,255,0.88)", "rgba(255,248,255,0.5)", "rgba(236,252,255,0.45)"]
                    : ["rgba(255,255,255,0.82)", "rgba(255,245,252,0.45)"]
              }
              style={StyleSheet.absoluteFill}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            />
            {isToday ? (
              <View style={styles.todayBadgeMuted}>
                <Text style={styles.todayBadgeTxtMuted}>Now</Text>
              </View>
            ) : null}
            <Text style={[styles.wk, { fontSize: wkSize }]}>{weekday}</Text>
            <Text style={[styles.day, { fontSize: daySize }]}>{date.getDate()}</Text>
            {showActivityDots ? (
              <ActivityDots activity={activity} onLight={false} palette={palette} styles={styles} />
            ) : null}
          </View>
        )}
      </Animated.View>
    </TouchableOpacity>
  );
}

function ActivityDots({
  activity,
  onLight,
  palette,
  styles,
}: {
  activity?: DayActivity;
  onLight: boolean;
  palette: AppTheme;
  styles: ReturnType<typeof makeDateStripStyles>;
}) {
  const a = activity ?? { board: false, planner: false, meds: false };
  const base = onLight ? "rgba(255,255,255,0.35)" : "rgba(90,82,112,0.2)";
  const board = a.board ? palette.accent.lilac : base;
  const plan = a.planner ? palette.accent.teal : base;
  const meds = a.meds ? palette.accent.pink : base;
  return (
    <View style={styles.dots}>
      <View style={[styles.dot, { backgroundColor: board }]} />
      <View style={[styles.dot, { backgroundColor: plan }]} />
      <View style={[styles.dot, { backgroundColor: meds }]} />
    </View>
  );
}

function makeDateStripStyles(
  p: AppTheme,
  isDark: boolean,
  m: DateStripMetrics,
) {
  const chipR = m.compact ? 16 : 20;
  return StyleSheet.create({
  wrapMinimal: { marginBottom: 6 },
  boardOuter: {
    marginBottom: p.layout.dateRailToCanvas,
    marginHorizontal: 0,
  },
  glassShell: {
    overflow: "hidden",
  },
  shellInner: {
    paddingTop: m.compact ? 2 : 4,
    paddingBottom: m.compact ? 6 : 10,
  },
  toolbar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: m.compact ? 4 : 6,
    paddingTop: m.compact ? 5 : 8,
    paddingBottom: m.compact ? 5 : 8,
    gap: 0,
  },
  toolbarWing: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    minHeight: m.compact ? 36 : 40,
  },
  toolbarWingEnd: {
    justifyContent: "flex-end",
    gap: m.compact ? 2 : 4,
  },
  toolbarCenter: {
    flexShrink: 0,
    maxWidth: "52%",
    paddingHorizontal: m.compact ? 4 : 6,
    alignItems: "center",
    justifyContent: "center",
  },
  toolHit: {
    padding: m.compact ? 4 : 6,
    borderRadius: 12,
  },
  monthLabel: {
    textAlign: "center",
    fontSize: m.compact ? 13 : 15,
    fontWeight: "900",
    color: p.ink,
    letterSpacing: -0.2,
  },
  calBtn: {
    marginLeft: 0,
    width: m.compact ? 36 : 44,
    height: m.compact ? 32 : 40,
    borderRadius: m.compact ? 12 : 14,
    overflow: "hidden",
    borderWidth: p.outline.width,
    borderColor: p.outline.soft,
    alignItems: "center",
    justifyContent: "center",
    ...p.shadowSoft,
  },
  calIcon: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  rangeHint: {
    fontSize: m.compact ? 9 : 10,
    fontWeight: "700",
    color: p.inkMuted,
    textAlign: "center",
    paddingHorizontal: m.compact ? 8 : 12,
    paddingTop: m.compact ? 2 : 4,
    letterSpacing: 0.2,
  },
  pickerBackdrop: {
    flex: 1,
    backgroundColor: "rgba(20,16,40,0.4)",
    justifyContent: "center",
    padding: 20,
  },
  pickerSheet: {
    borderRadius: 20,
    backgroundColor: p.surface.white,
    padding: 12,
    borderWidth: p.outline.width,
    borderColor: p.outline.soft,
    ...p.shadowMd,
  },
  pickerTitle: {
    fontSize: 17,
    fontWeight: "900",
    color: p.ink,
    marginBottom: 8,
    textAlign: "center",
  },
  pickerClose: {
    marginTop: 12,
    alignSelf: "center",
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  pickerCloseTxt: {
    fontSize: 15,
    fontWeight: "800",
    color: p.accent.pinkDark,
  },
  row: {
    paddingVertical: m.compact ? 5 : 8,
    paddingHorizontal: m.padH,
  },
  chipTouch: {
    marginRight: m.chipGap,
    width: m.chipW,
  },
  chipOuter: {
    borderRadius: chipR,
    overflow: "hidden",
    borderWidth: p.outline.width,
    borderColor: p.glass.stroke,
    ...p.shadowSoft,
  },
  chipOuterBoard: {
    borderColor: isDark ? "rgba(236,232,236,0.2)" : "rgba(255,255,255,0.85)",
  },
  chipOuterOn: {
    borderColor: p.surface.white,
    ...p.glowPink,
  },
  chip: {
    minHeight: m.compact ? 56 : 68,
    paddingTop: m.compact ? 5 : 8,
    paddingBottom: m.compact ? 7 : 10,
    paddingHorizontal: m.compact ? 6 : 10,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  chipTall: {
    minHeight: m.compact ? 72 : 86,
  },
  chipFill: {
    borderRadius: chipR,
  },
  chipGlass: {
    backgroundColor: "transparent",
  },
  chipGlassWeb: {
    backgroundColor: p.glass.frostStrong,
    borderRadius: chipR,
  },
  todayBadge: {
    position: "absolute",
    top: 6,
    alignSelf: "center",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: "rgba(255,255,255,0.28)",
  },
  todayBadgeTxt: {
    fontSize: 9,
    fontWeight: "900",
    color: "#FFFFFF",
    letterSpacing: 0.6,
  },
  todayBadgeMuted: {
    position: "absolute",
    top: 6,
    alignSelf: "center",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: "rgba(233, 26, 138, 0.12)",
  },
  todayBadgeTxtMuted: {
    fontSize: 9,
    fontWeight: "900",
    color: p.accent.pinkDark,
    letterSpacing: 0.6,
  },
  wk: {
    color: p.inkMuted,
    fontWeight: "900",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    marginTop: m.compact ? 8 : 12,
  },
  wkOn: { color: "rgba(255,255,255,0.95)" },
  day: {
    color: p.ink,
    fontWeight: "900",
    marginTop: 2,
  },
  dayOn: { color: "#FFFFFF" },
  dots: {
    flexDirection: "row",
    gap: 4,
    marginTop: 6,
    alignItems: "center",
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  });
}
