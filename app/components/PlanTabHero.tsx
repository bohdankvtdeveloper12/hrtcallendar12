import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, Text, View } from "react-native";

import { usePalette } from "../hooks/usePalette";

type Props = {
  /** Very short warm line (one line) */
  tagline: string;
};

export default function PlanTabHero({ tagline }: Props) {
  const { palette, isDark } = usePalette();

  return (
    <View style={styles.wrap}>
      <LinearGradient
        colors={
          isDark
            ? [palette.accent.pink, palette.accent.lilac, palette.accent.teal]
            : [palette.accent.pink, "#FFB8E8", palette.accent.teal]
        }
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.stripe}
      />
      <Text style={[styles.title, { color: palette.ink }]}>Plan</Text>
      <Text style={[styles.tag, { color: palette.inkMuted }]}>{tagline}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 14 },
  stripe: {
    height: 5,
    borderRadius: 5,
    marginBottom: 12,
    opacity: 0.95,
  },
  title: {
    fontSize: 28,
    fontWeight: "900",
    letterSpacing: -0.5,
  },
  tag: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
    marginTop: 4,
    maxWidth: "100%",
  },
});
