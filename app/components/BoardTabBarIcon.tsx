import { LinearGradient } from "expo-linear-gradient";
import { LayoutGrid } from "lucide-react-native";
import { memo } from "react";
import { Platform, StyleSheet, View } from "react-native";

import { usePalette } from "../hooks/usePalette";

type Props = {
  color: string;
  focused: boolean;
  size?: number;
};

/**
 * Board tab — compact “liquid glass” disc so the dock icon matches the app’s glass UI.
 */
function BoardTabBarIcon({ color, focused, size = 20 }: Props) {
  const { palette, isDark } = usePalette();
  const ring = focused ? 32 : 28;
  const web = Platform.OS === "web";

  return (
    <View style={[styles.wrap, { width: ring + 8, height: ring + 8 }]}>
      <View
        style={[
          styles.ring,
          {
            width: ring,
            height: ring,
            borderRadius: ring / 2,
            borderColor: focused ? palette.accent.pink : palette.outline.soft,
            ...(web ? { backgroundColor: palette.glass.frost } : null),
          },
          focused ? styles.ringGlow : null,
        ]}
      >
        {!web ? (
          <LinearGradient
            colors={
              isDark
                ? ["rgba(72,66,92,0.92)", "rgba(38,34,52,0.78)"]
                : ["rgba(255,255,255,0.96)", "rgba(232,248,255,0.5)"]
            }
            style={[StyleSheet.absoluteFill, { borderRadius: ring / 2 }]}
            start={{ x: 0.15, y: 0 }}
            end={{ x: 0.9, y: 1 }}
          />
        ) : (
          <LinearGradient
            colors={
              isDark
                ? ["rgba(56,52,72,0.88)", "rgba(32,30,44,0.72)"]
                : ["rgba(255,255,255,0.92)", "rgba(240,252,255,0.45)"]
            }
            style={[StyleSheet.absoluteFill, { borderRadius: ring / 2 }]}
            start={{ x: 0.2, y: 0 }}
            end={{ x: 0.85, y: 1 }}
          />
        )}
        <View
          style={[
            styles.innerRim,
            {
              borderRadius: ring / 2,
              borderColor: palette.glass.stroke,
            },
          ]}
        />
        <LayoutGrid
          size={Math.round(size * (focused ? 0.92 : 0.85))}
          color={color}
          strokeWidth={2.35}
        />
      </View>
    </View>
  );
}

export default memo(BoardTabBarIcon);

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  ring: {
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  ringGlow: {
    shadowColor: "#e91e8c",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 4,
  },
  innerRim: {
    ...StyleSheet.absoluteFillObject,
    margin: 2,
    borderWidth: StyleSheet.hairlineWidth,
    pointerEvents: "none",
  },
});
