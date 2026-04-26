import { LinearGradient } from "expo-linear-gradient";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import GlassCard from "./GlassCard";
import {
  aggregateMedicationsForDates,
  datesStartingFrom,
} from "../lib/planRangeAggregate";
import { formatBoardDateReadable } from "../lib/boardDateYmd";
import { usePalette } from "../hooks/usePalette";
import { usePharmacy } from "../store/PharmacyContext";
import { withAlpha } from "../styles/designTokens";

const PRESETS = [
  { days: 7 as const, label: "7d", surface: "mint" as const },
  { days: 14 as const, label: "14d", surface: "sky" as const },
  { days: 30 as const, label: "30d", surface: "lilac" as const },
];

type Props = {
  anchorDate: string;
};

function pickAccent(name: string, colors: readonly string[]): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return colors[h % colors.length]!;
}

export default function PlanPharmacyRangeCard({ anchorDate }: Props) {
  const { palette, isDark } = usePalette();
  const router = useRouter();
  const { data } = usePharmacy();
  const [rangeDays, setRangeDays] = useState<(typeof PRESETS)[number]["days"]>(
    7,
  );

  const rowAccentColors = useMemo(
    () => [
      palette.accent.mint,
      palette.accent.teal,
      palette.accent.lilac,
      palette.accent.pink,
    ],
    [palette.accent.lilac, palette.accent.mint, palette.accent.pink, palette.accent.teal],
  );

  const dates = useMemo(
    () => datesStartingFrom(anchorDate, rangeDays),
    [anchorDate, rangeDays],
  );

  const summary = useMemo(() => {
    return aggregateMedicationsForDates(data, dates);
  }, [data, dates]);

  const rangeShort = useMemo(() => {
    if (dates.length === 0) return "";
    const a = formatBoardDateReadable(dates[0]!);
    const b = formatBoardDateReadable(dates[dates.length - 1]!);
    return `${a} — ${b}`;
  }, [dates]);

  const topRows = summary.rows.slice(0, 10);

  const fillRatio =
    summary.daysInRange > 0
      ? summary.daysWithDoses / summary.daysInRange
      : 0;

  return (
    <GlassCard variant="cream" elevation="soft" glass intensity={38} style={styles.card}>
      <LinearGradient
        colors={
          isDark
            ? [withAlpha(palette.accent.mint, 0.35), withAlpha(palette.accent.teal, 0.2)]
            : [withAlpha(palette.accent.mint, 0.45), withAlpha(palette.accent.teal, 0.15)]
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.topBand}
      />

      <Text style={[styles.kicker, { color: palette.accent.pinkDark }]}>
        From selected day
      </Text>

      <View style={styles.presetRow}>
        {PRESETS.map((p) => {
          const on = rangeDays === p.days;
          const bg =
            p.surface === "mint"
              ? palette.surface.mint
              : p.surface === "sky"
                ? palette.surface.sky
                : palette.surface.lilac;
          return (
            <Pressable
              key={p.days}
              onPress={() => setRangeDays(p.days)}
              style={[
                styles.preset,
                {
                  borderColor: on ? palette.accent.pink : palette.outline.soft,
                  backgroundColor: on ? withAlpha(bg, isDark ? 0.55 : 0.85) : palette.surface.white,
                  borderWidth: on ? 2 : 1,
                },
              ]}
            >
              <Text
                style={[
                  styles.presetTxt,
                  {
                    color: on ? palette.accent.pinkDark : palette.inkMuted,
                    fontWeight: on ? "900" : "700",
                  },
                ]}
              >
                {p.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.rangeLine, { color: palette.inkMuted }]} numberOfLines={2}>
        {rangeShort}
      </Text>

      <View
        style={[
          styles.heroBox,
          {
            backgroundColor: palette.surface.white,
            borderColor: palette.outline.soft,
          },
        ]}
      >
        <LinearGradient
          colors={[
            withAlpha(palette.accent.pink, isDark ? 0.22 : 0.28),
            withAlpha(palette.accent.teal, isDark ? 0.14 : 0.2),
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroGrad}
        >
          <Text style={[styles.heroNum, { color: palette.ink }]}>
            {summary.totalDoses}
          </Text>
          <Text style={[styles.heroLbl, { color: palette.inkMuted }]}>
            doses in window
          </Text>
        </LinearGradient>
      </View>

      <View
        style={[
          styles.barTrack,
          { backgroundColor: withAlpha(palette.ink, isDark ? 0.12 : 0.07) },
        ]}
      >
        <View
          style={[
            styles.barFill,
            {
              width: `${Math.round(fillRatio * 100)}%`,
              backgroundColor: palette.accent.mint,
            },
          ]}
        />
      </View>
      <Text style={[styles.meta, { color: palette.inkMuted }]}>
        {summary.daysWithDoses}/{summary.daysInRange} days with items
      </Text>

      {topRows.length === 0 ? (
        <Text style={[styles.empty, { color: palette.inkMuted }]}>
          Nothing in this window — add on Today or Board.
        </Text>
      ) : (
        <View style={styles.list}>
          {topRows.map((row, i) => {
            const accent = pickAccent(row.name, rowAccentColors);
            return (
              <View
                key={`${row.name}-${row.dosage ?? ""}-${i}`}
                style={[
                  styles.row,
                  {
                    backgroundColor: withAlpha(accent, isDark ? 0.12 : 0.2),
                    borderColor: withAlpha(accent, 0.45),
                  },
                ]}
              >
                <View style={[styles.rowStripe, { backgroundColor: accent }]} />
                <View style={styles.rowText}>
                  <Text
                    style={[styles.rowName, { color: palette.ink }]}
                    numberOfLines={2}
                  >
                    {row.name}
                  </Text>
                  {row.dosage ? (
                    <Text style={[styles.rowDosage, { color: palette.inkMuted }]}>
                      {row.dosage}
                    </Text>
                  ) : null}
                </View>
                <View
                  style={[
                    styles.countPill,
                    { backgroundColor: palette.surface.pinkSoft },
                  ]}
                >
                  <Text style={[styles.rowCount, { color: palette.accent.pinkDark }]}>
                    {row.count}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      )}

      <Pressable
        style={({ pressed }) => [
          styles.boardBtn,
          {
            opacity: pressed ? 0.88 : 1,
            borderColor: palette.outline.soft,
          },
        ]}
        onPress={() => router.push("/main")}
        accessibilityRole="button"
        accessibilityLabel="Open Board"
      >
        <LinearGradient
          colors={[palette.surface.sky, palette.surface.lilac]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={styles.boardGrad}
        >
          <MaterialIcons name="view-quilt" size={22} color={palette.ink} />
        </LinearGradient>
        <View style={styles.boardTxtCol}>
          <Text style={[styles.boardTitle, { color: palette.ink }]}>
            Board layout
          </Text>
          <Text style={[styles.boardSub, { color: palette.inkMuted }]}>
            Same smart order as Today
          </Text>
        </View>
        <MaterialIcons name="chevron-right" size={24} color={palette.accent.teal} />
      </Pressable>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 14, overflow: "hidden" },
  topBand: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    height: 4,
  },
  kicker: {
    fontSize: 11,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 10,
    marginTop: 6,
  },
  presetRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 10,
  },
  preset: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  presetTxt: { fontSize: 15 },
  rangeLine: { fontSize: 12, fontWeight: "700", marginBottom: 12 },
  heroBox: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 10,
  },
  heroGrad: {
    paddingVertical: 18,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  heroNum: { fontSize: 40, fontWeight: "900" },
  heroLbl: { fontSize: 14, fontWeight: "700", marginTop: 2 },
  barTrack: {
    height: 6,
    borderRadius: 4,
    overflow: "hidden",
    marginBottom: 6,
  },
  barFill: { height: "100%", borderRadius: 4 },
  meta: { fontSize: 12, fontWeight: "700", marginBottom: 12 },
  empty: { fontSize: 14, fontWeight: "600", lineHeight: 20 },
  list: { gap: 8, marginBottom: 4 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    overflow: "hidden",
    minHeight: 52,
  },
  rowStripe: { width: 5, alignSelf: "stretch" },
  rowText: { flex: 1, paddingVertical: 10, paddingHorizontal: 10, minWidth: 0 },
  rowName: { fontSize: 14, fontWeight: "800" },
  rowDosage: { fontSize: 12, fontWeight: "600", marginTop: 2 },
  countPill: {
    marginRight: 10,
    minWidth: 36,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 12,
    alignItems: "center",
  },
  rowCount: { fontSize: 16, fontWeight: "900" },
  boardBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  boardGrad: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  boardTxtCol: { flex: 1, minWidth: 0 },
  boardTitle: { fontSize: 15, fontWeight: "900" },
  boardSub: { fontSize: 12, fontWeight: "600", marginTop: 2 },
});
