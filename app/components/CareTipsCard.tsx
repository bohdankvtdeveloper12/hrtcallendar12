import { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { appHaptics } from "@/lib/appHaptics";

import type { AppTheme } from "../styles/designTokens";
import { useAppTypography } from "../hooks/useAppTypography";
import { usePalette } from "../hooks/usePalette";
import GlassCard from "./GlassCard";

const TIPS: { title: string; body: string; icon: keyof typeof MaterialIcons.glyphMap }[] = [
  {
    title: "Your pace is valid",
    body: "Dose changes and appointment cadence differ for everyone — use notes so patterns stay visible to you.",
    icon: "favorite-border",
  },
  {
    title: "Labs are part of the rhythm",
    body: "When lab day approaches, add it on Plan with a date pin and a gentle reminder — one less thing to hold in your head.",
    icon: "science",
  },
  {
    title: "Same time, same habit",
    body: "Pair doses with a daily anchor (breakfast, bedtime) so your routine sticks.",
    icon: "schedule",
  },
  {
    title: "Hydration helps",
    body: "A full glass of water with meds can be easier on your stomach.",
    icon: "local-drink",
  },
  {
    title: "Food labels matter",
    body: "Some meds work best with food; others need an empty stomach. Ask your clinician if unsure.",
    icon: "restaurant",
  },
  {
    title: "Refill before empty",
    body: "When you open a new bottle, note the day you’ll need a refill on your calendar.",
    icon: "inventory",
  },
  {
    title: "Track how you feel",
    body: "A one-line note after dose changes helps you and your care team spot patterns.",
    icon: "favorite-border",
  },
];

export default function CareTipsCard() {
  const typo = useAppTypography();
  const { palette } = usePalette();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const [i, setI] = useState(0);
  const tip = TIPS[i % TIPS.length];

  const next = useCallback(() => {
    setI((x) => (x + 1) % TIPS.length);
    appHaptics.selectionAsync().catch(() => {});
  }, []);

  const kickerSize = useMemo(() => Math.round(11 * typo.scale), [typo.scale]);

  return (
    <GlassCard variant="sky" glass intensity={48} style={styles.card}>
      <View style={styles.top}>
        <View style={styles.badge}>
          <MaterialIcons name="spa" size={18} color={palette.accent.pinkDark} />
          <Text style={[styles.kicker, { fontSize: kickerSize }]}>Care tips</Text>
        </View>
        <Pressable
          onPress={next}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Next care tip"
          style={styles.nextBtn}
        >
          <MaterialIcons name="navigate-next" size={22} color={palette.ink} />
        </Pressable>
      </View>
      <View style={styles.row}>
        <View style={styles.iconBubble}>
          <MaterialIcons name={tip.icon} size={26} color={palette.accent.teal} />
        </View>
        <View style={styles.txt}>
          <Text style={[styles.title, { fontSize: Math.round(16 * typo.scale) }]}>{tip.title}</Text>
          <Text style={[styles.body, { fontSize: Math.round(13 * typo.scale) }]}>{tip.body}</Text>
        </View>
      </View>
    </GlassCard>
  );
}

function createStyles(p: AppTheme) {
  return StyleSheet.create({
    card: { marginBottom: p.space.lg },
    top: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 10,
    },
    badge: { flexDirection: "row", alignItems: "center", gap: 8 },
    kicker: {
      fontWeight: "900",
      color: p.inkMuted,
      textTransform: "uppercase",
      letterSpacing: 0.8,
    },
    nextBtn: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: p.glass.frostStrong,
      borderWidth: 1,
      borderColor: p.glass.stroke,
    },
    row: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
    iconBubble: {
      width: 48,
      height: 48,
      borderRadius: 16,
      backgroundColor: p.surface.white,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: p.outline.width,
      borderColor: p.outline.soft,
    },
    txt: { flex: 1 },
    title: {
      fontWeight: "900",
      color: p.ink,
      marginBottom: 6,
    },
    body: {
      fontWeight: "600",
      color: p.inkMuted,
      lineHeight: 20,
    },
  });
}
