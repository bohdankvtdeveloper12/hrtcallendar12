import { useEffect, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";

import { usePalette } from "../hooks/usePalette";
import LiquidGlassShell from "./LiquidGlassShell";
import LiquidGlassThemeSwitch from "./LiquidGlassThemeSwitch";

type Props = {
  /** Safe-area top inset */
  paddingTop: number;
  /** Tighter spacing under bar (e.g. Board tab stack) */
  dense?: boolean;
};

/** Live clock + liquid-glass light/dark segment switch. */
export default function UniversalChromeBar({ paddingTop, dense }: Props) {
  const { palette } = usePalette();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const timeStr = now.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  });

  return (
    <View
      style={[
        dense ? styles.wrapDense : styles.wrap,
        { paddingTop },
      ]}
    >
      <LiquidGlassShell
        borderRadius={22}
        blur={Platform.OS !== "web"}
        tintOpacity={0.5}
        sheenHeight={16}
        sheenOpacity={0.48}
        style={[palette.shadowSoft, styles.bar]}
      >
        <View style={styles.barInner}>
          <Text
            style={[styles.time, { color: palette.ink }]}
            accessibilityLabel={`Current time ${timeStr}`}
          >
            {timeStr}
          </Text>
          <View style={styles.themeSlot}>
            <LiquidGlassThemeSwitch />
          </View>
        </View>
      </LiquidGlassShell>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  wrapDense: {
    marginBottom: 3,
    paddingHorizontal: 0,
  },
  bar: {
    minHeight: 56,
  },
  barInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 12,
  },
  time: {
    flex: 1,
    minWidth: 0,
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: -0.4,
    fontVariant: ["tabular-nums"],
  },
  themeSlot: {
    justifyContent: "center",
    alignItems: "center",
  },
});
