import { BlurView, type BlurTint } from "expo-blur";
import { useMemo } from "react";
import { Platform, StyleProp, View, type ViewStyle } from "react-native";

import { useLiquidGlassSurface } from "../context/LiquidGlassAccess";
import { usePalette } from "../hooks/usePalette";

type Props = {
  intensity: number;
  tint: BlurTint;
  style?: StyleProp<ViewStyle>;
  /** When blur is skipped, use this instead of the default frosted fill */
  fallbackBackgroundColor?: string;
};

/**
 * Centralized blur: scales intensity on Android, respects Reduce Transparency,
 * and opts into GPU texture compositing on Android per liquid-glass perf guidance.
 */
export default function LiquidBlurView({
  intensity,
  tint,
  style,
  fallbackBackgroundColor,
}: Props) {
  const { palette } = usePalette();
  const { reduceTransparency } = useLiquidGlassSurface();

  const scaledIntensity = useMemo(() => {
    const mul = palette.liquidGlass.androidBlurMul;
    const m = Platform.OS === "android" ? mul : 1;
    return Math.max(6, Math.round(intensity * m));
  }, [intensity, palette.liquidGlass.androidBlurMul]);

  if (Platform.OS === "web" || reduceTransparency) {
    return (
      <View
        style={[
          style,
          {
            backgroundColor:
              fallbackBackgroundColor ?? palette.glass.frostStrong,
          },
        ]}
      />
    );
  }

  return (
    <BlurView
      intensity={scaledIntensity}
      tint={tint}
      style={style}
      {...(Platform.OS === "android"
        ? { renderToHardwareTextureAndroid: true as const }
        : {})}
    />
  );
}
