import { useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { CloudRain, Frown } from "lucide-react-native";

import { boardGlyphHex } from "../styles/boardGlyphPalette";
import { usePalette } from "../hooks/usePalette";

const LEVELS: { value: 1 | 2 | 3 | 4 | 5; label: string }[] = [
  { value: 1, label: "1 — calmest (lowest intensity)" },
  { value: 2, label: "2 — light" },
  { value: 3, label: "3 — moderate" },
  { value: 4, label: "4 — strong" },
  { value: 5, label: "5 — peak (highest intensity)" },
];

/** Left / right tints for each level row — “weather band” for the check-in panel. */
const ROW_GRADIENT: readonly [string, string][] = [
  ["#3D7DD9", "#5EC8E8"],
  ["#4F6BD8", "#7B6AE8"],
  ["#6B4FC8", "#9B78D8"],
  ["#8B48B0", "#C978B8"],
  ["#B83888", "#E06088"],
] as const;

const BG = {
  light: ["#FFF8FF", "#F0E8FF", "#E0F0FF"] as [string, string, string],
  dark: ["#0D0618", "#140A22", "#12082A"] as [string, string, string],
};

type Props = {
  visible: boolean;
  initialRating?: 1 | 2 | 3 | 4 | 5;
  onClose: () => void;
  onSave: (rating: 1 | 2 | 3 | 4 | 5) => void;
};

export default function BoardDysphoriaModal({
  visible,
  initialRating,
  onClose,
  onSave,
}: Props) {
  const insets = useSafeAreaInsets();
  const { palette, isDark } = usePalette();
  const { width } = useWindowDimensions();
  const [pick, setPick] = useState<1 | 2 | 3 | 4 | 5>(3);
  const acc = boardGlyphHex("dysphoria", isDark);

  useEffect(() => {
    if (!visible) {
      return;
    }
    setPick(initialRating ?? 3);
  }, [visible, initialRating]);

  const maxRowW = Math.min(width - 32, 400);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <LinearGradient
        colors={isDark ? BG.dark : BG.light}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.6, y: 1 }}
        style={{ flex: 1, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }}
      >
        <View style={styles.topRow}>
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={{ color: palette.inkMuted, fontSize: 16 }}>Cancel</Text>
          </Pressable>
          <Text
            style={{ color: palette.ink, fontSize: 17, fontWeight: "800" }}
          >
            Dysphoria
          </Text>
          <Pressable
            onPress={() => {
              onSave(pick);
              onClose();
            }}
            hitSlop={12}
          >
            <Text
              style={{
                color: palette.accent.teal,
                fontSize: 16,
                fontWeight: "700",
              }}
            >
              Save
            </Text>
          </Pressable>
        </View>

        <View style={styles.alignCenter}>
          <LinearGradient
            colors={["#5B4FE0", "#B050C8", "#E07098"] as [string, string, string]}
            start={{ x: 0, y: 0.2 }}
            end={{ x: 1, y: 0.8 }}
            style={styles.heroRing}
          >
            <View
              style={[
                styles.heroInner,
                { backgroundColor: isDark ? "rgba(16,8,32,0.95)" : "rgba(255,252,255,0.98)" },
              ]}
            >
              <View style={styles.heroRow}>
                <Frown size={32} color={acc} strokeWidth={2.5} />
                <CloudRain size={32} color={acc} strokeWidth={2.5} />
              </View>
              <Text
                style={[styles.heroKicker, { color: palette.inkMuted }]}
                numberOfLines={2}
              >
                How intense is it right now?
              </Text>
            </View>
          </LinearGradient>
        </View>

        <Text
          style={[styles.hint, { color: palette.inkMuted }]}
        >
          1 = lowest, 5 = most dysphoria. Save adds this to Today — use the checkmark
          on the smart schedule to mark the row done.
        </Text>

        {LEVELS.map((row) => {
          const on = pick === row.value;
          const g = ROW_GRADIENT[row.value - 1] ?? ROW_GRADIENT[2]!;
          return (
            <Pressable
              key={row.value}
              onPress={() => setPick(row.value)}
              style={({ pressed }) => [
                styles.cardWrap,
                { maxWidth: maxRowW, alignSelf: "center", width: "100%" },
                pressed && { opacity: 0.9 },
              ]}
            >
              <LinearGradient
                colors={g as unknown as [string, string]}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={styles.cardEdge}
              >
                <View
                  style={[
                    styles.cardInner,
                    {
                      backgroundColor: on
                        ? isDark
                          ? "rgba(22, 14, 40, 0.96)"
                          : "rgba(255, 255, 255, 0.98)"
                        : isDark
                          ? "rgba(18, 10, 30, 0.88)"
                          : "rgba(255, 255, 255, 0.88)",
                    },
                  ]}
                >
                  <Text
                    allowFontScaling={false}
                    style={[
                      styles.stars,
                      { color: palette.ink, opacity: 0.3 + row.value * 0.12 },
                    ]}
                  >
                    {`${"★".repeat(row.value)}${"☆".repeat(5 - row.value)}`}
                  </Text>
                  <View style={styles.labelCol}>
                    <Text
                      style={[
                        styles.labelMain,
                        { color: palette.ink, fontWeight: on ? "800" : "600" },
                      ]}
                      numberOfLines={2}
                    >
                      {row.label}
                    </Text>
                    <Text
                      style={{
                        color: on ? g[0]! : palette.inkMuted,
                        fontSize: 12,
                        fontWeight: "700",
                        marginTop: 2,
                        opacity: on ? 0.9 : 0.65,
                      }}
                    >
                      {on ? "Selected" : "Tap to choose"}
                    </Text>
                  </View>
                </View>
              </LinearGradient>
            </Pressable>
          );
        })}
      </LinearGradient>
    </Modal>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
    paddingHorizontal: 20,
  },
  alignCenter: { alignItems: "center", marginBottom: 6 },
  heroRing: {
    borderRadius: 20,
    padding: 2,
  },
  heroInner: {
    borderRadius: 18,
    paddingVertical: 16,
    paddingHorizontal: 20,
    alignItems: "center",
  },
  heroRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  heroKicker: {
    marginTop: 8,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
    maxWidth: 300,
  },
  hint: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
    textAlign: "center",
    paddingHorizontal: 20,
  },
  cardWrap: { marginBottom: 10, paddingHorizontal: 20 },
  cardEdge: {
    borderRadius: 16,
    padding: 2,
  },
  cardInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  labelCol: { flex: 1, minWidth: 0 },
  labelMain: {
    fontSize: 15,
    lineHeight: 21,
  },
  stars: {
    fontSize: 20,
    fontWeight: "800",
    minWidth: 100,
  },
});
