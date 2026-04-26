import { StyleSheet, Text, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { useMemo } from "react";

import type { AppTheme } from "../styles/designTokens";
import { useAppTypography } from "../hooks/useAppTypography";
import { usePalette } from "../hooks/usePalette";
import type { Medication } from "../store/pharmacyTypes";
import GlassCard from "./GlassCard";

type Props = {
  next: Medication | null;
  /** e.g. "You're all caught up" */
  allDoneMessage?: boolean;
};

export default function NextDoseCard({ next, allDoneMessage }: Props) {
  const typo = useAppTypography();
  const { palette } = usePalette();
  const styles = useMemo(() => createStyles(palette), [palette]);

  if (allDoneMessage || !next) {
    return (
      <GlassCard variant="mint" glass intensity={42} style={styles.card}>
        <View style={styles.row}>
          <Text style={[styles.emoji, { fontSize: Math.round(28 * typo.scale) }]}>✓</Text>
          <View style={styles.txt}>
            <Text style={[styles.title, { fontSize: Math.round(17 * typo.scale) }]}>All caught up</Text>
            <Text style={[styles.sub, { fontSize: Math.round(14 * typo.scale) }]}>
              No pending doses left for this day. Nice work.
            </Text>
          </View>
        </View>
      </GlassCard>
    );
  }

  const hasClock = Boolean(next.time?.trim());

  return (
    <GlassCard variant="sky" glass intensity={46} style={styles.card}>
      <View style={styles.row}>
        <View style={styles.iconWrap}>
          <MaterialIcons
            name={hasClock ? "schedule" : "medication"}
            size={26}
            color={palette.accent.teal}
          />
        </View>
        <View style={styles.txt}>
          <Text style={[styles.kicker, { fontSize: Math.round(11 * typo.scale) }]}>Next up</Text>
          <Text style={[styles.drug, { fontSize: Math.round(18 * typo.scale) }]}>{next.name}</Text>
          <Text style={[styles.time, { fontSize: Math.round(15 * typo.scale) }]}>
            {hasClock
              ? `${next.time}${next.dosage ? ` · ${next.dosage}` : ""}`
              : next.dosage
                ? next.dosage
                : "Anytime today"}
          </Text>
        </View>
      </View>
    </GlassCard>
  );
}

function createStyles(p: AppTheme) {
  return StyleSheet.create({
    card: { marginBottom: p.space.lg },
    row: { flexDirection: "row", alignItems: "center", gap: p.space.md },
    emoji: {
      fontWeight: "900",
      color: p.accent.mint,
    },
    iconWrap: {
      width: 48,
      height: 48,
      borderRadius: 14,
      backgroundColor: p.surface.white,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: p.outline.width,
      borderColor: p.outline.soft,
    },
    txt: { flex: 1 },
    kicker: {
      fontWeight: "900",
      color: p.inkMuted,
      textTransform: "uppercase",
      letterSpacing: 1,
      marginBottom: 2,
    },
    title: {
      fontWeight: "900",
      color: p.ink,
    },
    sub: {
      marginTop: 4,
      fontWeight: "600",
      color: p.inkMuted,
      lineHeight: 20,
    },
    drug: {
      fontWeight: "900",
      color: p.ink,
    },
    time: {
      marginTop: 4,
      fontWeight: "700",
      color: p.accent.teal,
    },
  });
}
