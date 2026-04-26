import { ReactNode } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { usePalette } from "../hooks/usePalette";

type Props = {
  children: ReactNode;
  padForTabBar?: boolean;
  /** Soft pink/aqua wash for auth screens (behind forms, no layout impact). */
  authAtmosphere?: boolean;
};

/** Calm mesh + holographic wash; optional auth-only pastel layer. */
export default function LiquidScreenBackground({
  children,
  padForTabBar,
  authAtmosphere,
}: Props) {
  const { palette, isDark } = usePalette();

  const holoColors = isDark
    ? ([
        "rgba(200, 160, 230, 0.14)",
        "transparent",
        "rgba(110, 200, 220, 0.12)",
      ] as const)
    : ([
        "rgba(255, 200, 230, 0.35)",
        "transparent",
        "rgba(190, 230, 248, 0.28)",
      ] as const);

  return (
    <View
      style={[
        styles.root,
        padForTabBar && styles.rootTab,
        { backgroundColor: palette.bg.screen },
      ]}
    >
      <LinearGradient
        colors={[palette.bg.meshTop, palette.bg.meshMid, palette.bg.meshBottom]}
        style={StyleSheet.absoluteFill}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />
      <LinearGradient
        colors={[...holoColors]}
        style={[StyleSheet.absoluteFill, styles.holo]}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.9, y: 1 }}
      />
      {authAtmosphere && !isDark ? (
        <>
          <LinearGradient
            colors={["rgba(255, 218, 235, 0.82)", "rgba(255, 252, 254, 0.45)", "transparent"]}
            locations={[0, 0.38, 1]}
            style={[StyleSheet.absoluteFill, styles.authWash]}
            start={{ x: 0.15, y: 0 }}
            end={{ x: 0.88, y: 0.52 }}
            pointerEvents="none"
          />
          <LinearGradient
            colors={["transparent", "rgba(210, 236, 252, 0.62)", "rgba(175, 220, 245, 0.42)"]}
            locations={[0, 0.48, 1]}
            style={[StyleSheet.absoluteFill, styles.authWash]}
            start={{ x: 0.08, y: 0.48 }}
            end={{ x: 0.92, y: 1 }}
            pointerEvents="none"
          />
        </>
      ) : null}
      {authAtmosphere && isDark ? (
        <LinearGradient
          colors={["rgba(255, 155, 195, 0.1)", "transparent", "rgba(95, 185, 220, 0.12)"]}
          style={[StyleSheet.absoluteFill, styles.authWash]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          pointerEvents="none"
        />
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  rootTab: { paddingBottom: 0 },
  holo: { opacity: Platform.OS === "web" ? 0.38 : 0.48 },
  authWash: { opacity: 1 },
});
