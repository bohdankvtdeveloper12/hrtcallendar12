import { MaterialIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import { useAppTypography } from "../hooks/useAppTypography";
import { usePalette } from "../hooks/usePalette";

type Props = {
  medTotal: number;
  medTaken: number;
  /** Consecutive days (from today) with every dose taken */
  completionStreakDays: number;
  /** Rolling 7-day adherence from `insights.weeklyAdherence` */
  weekAdherencePct: number;
  /** Scheduled doses in that 7-day window (0 = hide percentage) */
  weekScheduled: number;
  reduceMotion?: boolean;
};

/** Dose progress plus compact streak / 7-day adherence */
export default function UnifiedTodayOverview({
  medTotal,
  medTaken,
  completionStreakDays,
  weekAdherencePct,
  weekScheduled,
  reduceMotion,
}: Props) {
  const typo = useAppTypography();
  const { palette, isDark } = usePalette();
  const cardStyle = useMemo(
    () => ({
      borderRadius: palette.radius.card,
      marginBottom: 14,
      borderWidth: palette.outline.width,
      backgroundColor: isDark ? "rgba(36, 32, 50, 0.55)" : "rgba(255, 255, 255, 0.9)",
      overflow: "hidden" as const,
    }),
    [isDark, palette.outline.width, palette.radius.card],
  );
  const pct = medTotal === 0 ? 0 : Math.round((medTaken / medTotal) * 100);
  const pending = medTotal - medTaken;

  const entering = reduceMotion ? undefined : FadeIn.duration(380);

  return (
    <Animated.View
      entering={entering}
      style={[cardStyle, { borderColor: palette.outline.soft }, palette.shadowSoft]}
    >
      <View style={styles.inner}>
        <View style={styles.topRow}>
          <Text
            style={[
              styles.title,
              { fontSize: Math.round(15 * typo.scale), color: palette.ink },
            ]}
          >
            Hormone doses
          </Text>
          <Pressable
            style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
            onPress={() => router.push("/calendar")}
            accessibilityRole="button"
            accessibilityLabel="Open Plan"
          >
            <MaterialIcons name="chevron-right" size={22} color={palette.inkMuted} />
          </Pressable>
        </View>

        <View
          style={[
            styles.track,
            {
              backgroundColor: isDark
                ? "rgba(0,0,0,0.2)"
                : "rgba(240, 200, 220, 0.2)",
              borderColor: palette.outline.soft,
              borderWidth: palette.outline.width,
            },
          ]}
        >
          <View
            style={[
              styles.fill,
              {
                width: `${medTotal === 0 ? 0 : Math.max(pct, 4)}%`,
                backgroundColor: palette.accent.pink,
              },
            ]}
          />
        </View>

        <Text
          style={[
            styles.stat,
            { fontSize: Math.round(13 * typo.scale), color: palette.inkMuted },
          ]}
        >
          {medTotal === 0
            ? "Nothing scheduled this day — add on Care or Plan"
            : `${medTaken}/${medTotal} taken${pending > 0 ? ` · ${pending} left` : ""}`}
        </Text>

        <View
          style={[
            styles.metaRow,
            { borderTopColor: palette.outline.soft },
          ]}
        >
          <MaterialIcons
            name="local-fire-department"
            size={17}
            color={palette.hrt.rhythm.doseAccent}
            style={styles.metaIcon}
          />
          <Text
            style={[
              styles.metaTxt,
              {
                fontSize: Math.round(12 * typo.scale),
                color: palette.hrt.clinical.ink,
              },
            ]}
          >
            {weekScheduled === 0
              ? "7-day window: log doses to see adherence"
              : `Last 7 days: ${weekAdherencePct}% on time`}
            {completionStreakDays > 0
              ? ` · ${completionStreakDays}-day perfect streak`
              : ""}
          </Text>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  inner: {
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  title: {
    fontWeight: "900",
    letterSpacing: -0.2,
  },
  iconBtn: {
    padding: 4,
    marginRight: -4,
  },
  pressed: { opacity: 0.88 },
  track: {
    height: 8,
    borderRadius: 8,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 6,
  },
  stat: {
    marginTop: 8,
    fontWeight: "700",
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  metaIcon: { marginTop: 1 },
  metaTxt: { flex: 1, fontWeight: "700", lineHeight: 17 },
});
