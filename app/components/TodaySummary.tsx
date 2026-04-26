import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import type { AppTheme } from "../styles/designTokens";
import { useAppTypography } from "../hooks/useAppTypography";
import { usePalette } from "../hooks/usePalette";
import GlassCard from "./GlassCard";

type Props = {
  dateLabel: string;
  total: number;
  taken: number;
};

export default function TodaySummary({ dateLabel, total, taken }: Props) {
  const typo = useAppTypography();
  const { palette } = usePalette();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const pct = total === 0 ? 0 : Math.round((taken / total) * 100);
  const pending = total - taken;

  return (
    <GlassCard variant="pink" glass intensity={44} elevation="soft" style={styles.card}>
      <Text style={[styles.kicker, { fontSize: Math.round(12 * typo.scale) }]}>Day snapshot</Text>
      <Text style={[styles.date, { fontSize: Math.round(20 * typo.scale) }]}>{dateLabel}</Text>

      <View style={styles.stats}>
        <View style={styles.statBox}>
          <Text style={[styles.statVal, { fontSize: Math.round(22 * typo.scale) }]}>{total}</Text>
          <Text style={[styles.statLbl, { fontSize: Math.round(11 * typo.scale) }]}>total</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={[styles.statVal, { color: palette.accent.mint, fontSize: Math.round(22 * typo.scale) }]}>
            {taken}
          </Text>
          <Text style={[styles.statLbl, { fontSize: Math.round(11 * typo.scale) }]}>done</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={[styles.statVal, { color: palette.accent.teal, fontSize: Math.round(22 * typo.scale) }]}>
            {pending}
          </Text>
          <Text style={[styles.statLbl, { fontSize: Math.round(11 * typo.scale) }]}>left</Text>
        </View>
      </View>

      <View style={styles.track}>
        <LinearGradient
          colors={[palette.accent.pink, palette.accent.lilac]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={[styles.fill, { width: `${pct}%` }]}
        />
      </View>
      <Text style={[styles.pct, { fontSize: Math.round(13 * typo.scale) }]}>
        {total === 0
          ? "Add doses — we will fill this bar!"
          : `${pct}% done · keep going!`}
      </Text>
    </GlassCard>
  );
}

function createStyles(p: AppTheme) {
  return StyleSheet.create({
    card: { marginBottom: 16 },
    kicker: {
      color: p.inkMuted,
      fontWeight: "900",
      textTransform: "uppercase",
      letterSpacing: 1,
    },
    date: {
      color: p.ink,
      fontWeight: "900",
      marginTop: 4,
      marginBottom: 14,
    },
    stats: {
      flexDirection: "row",
      gap: 10,
      marginBottom: 14,
    },
    statBox: {
      flex: 1,
      backgroundColor: p.surface.white,
      borderRadius: 12,
      borderWidth: p.outline.width,
      borderColor: p.outline.soft,
      paddingVertical: 10,
      alignItems: "center",
    },
    statVal: {
      color: p.ink,
      fontWeight: "900",
    },
    statLbl: {
      color: p.inkMuted,
      marginTop: 2,
      fontWeight: "800",
      textTransform: "uppercase",
    },
    track: {
      height: 16,
      borderRadius: 10,
      backgroundColor: p.surface.white,
      borderWidth: p.outline.width,
      borderColor: p.outline.soft,
      overflow: "hidden",
    },
    fill: {
      height: "100%",
      borderRightWidth: p.outline.width,
      borderColor: p.outline.soft,
    },
    pct: {
      color: p.inkMuted,
      marginTop: 10,
      fontWeight: "700",
    },
  });
}
