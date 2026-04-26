import { Platform, StyleSheet, View } from "react-native";
import {
  Canvas,
  LinearGradient,
  RoundedRect,
  vec,
} from "@shopify/react-native-skia";

import { usePalette } from "../hooks/usePalette";

type Props = {
  width: number;
  height: number;
  borderRadius?: number;
  emphasis?: boolean;
  /** Smaller organic gloss for theme thumb / chips */
  variant?: "panel" | "thumb";
};

/** Iridescent liquid specular layer (Y2K pharmacy — rose / aqua / lavender) */
export default function SkiaLiquidChrome({
  width,
  height,
  borderRadius: borderRadiusProp,
  emphasis = false,
  variant = "panel",
}: Props) {
  const { isDark } = usePalette();
  const borderRadius = borderRadiusProp ?? 16;

  if (Platform.OS === "web" || width < 6 || height < 6) {
    return null;
  }

  const thumb = variant === "thumb";
  const cPanel = emphasis
    ? isDark
      ? [
          "rgba(240,200,230,0.32)",
          "rgba(200,160,210,0.18)",
          "rgba(140,120,180,0.12)",
          "rgba(255,255,255,0)",
        ]
      : [
          "rgba(255,248,255,0.5)",
          "rgba(255,160,210,0.22)",
          "rgba(120,210,240,0.12)",
          "rgba(255,255,255,0)",
        ]
    : isDark
      ? [
          "rgba(200,210,240,0.16)",
          "rgba(180,150,200,0.1)",
          "rgba(255,255,255,0)",
        ]
      : [
          "rgba(255,235,250,0.28)",
          "rgba(180,230,255,0.12)",
          "rgba(255,255,255,0)",
        ];

  const cThumb = isDark
    ? [
        "rgba(255,230,248,0.38)",
        "rgba(200,170,230,0.2)",
        "rgba(120,200,230,0.12)",
        "rgba(255,255,255,0)",
      ]
    : [
        "rgba(255,255,255,0.65)",
        "rgba(255,200,230,0.35)",
        "rgba(180,220,255,0.2)",
        "rgba(255,255,255,0)",
      ];

  const colors = thumb ? cThumb : cPanel;
  const endX = thumb ? width * 0.85 : width * 0.92;
  const endY = thumb ? height * 0.75 : height * 0.88;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Canvas style={{ width, height }}>
        <RoundedRect x={0} y={0} width={width} height={height} r={borderRadius}>
          <LinearGradient start={vec(0, 0)} end={vec(endX, endY)} colors={colors} />
        </RoundedRect>
      </Canvas>
    </View>
  );
}
