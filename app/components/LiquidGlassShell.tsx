import { type BlurTint } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { ReactNode, useMemo } from "react";
import {
  Platform,
  StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";

import { useLiquidGlassSurface } from "../context/LiquidGlassAccess";
import { usePalette } from "../hooks/usePalette";
import LiquidBlurView from "./LiquidBlurView";

/** Kept for `GlassCard` solid variant — glass shell uses a single radius for reliable clipping */
export type LiquidGlassRadii = {
  topLeft: number;
  topRight: number;
  bottomLeft: number;
  bottomRight: number;
};

export type LiquidGlassSheenVariant = "crisp" | "diffuse";
export type LiquidGlassRimVariant = "default" | "airy";

type Props = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Single radius — asymmetric corners break BlurView clipping on Android */
  borderRadius?: number;
  intensity?: number;
  tintOpacity?: number;
  sheenHeight?: number;
  sheenOpacity?: number;
  blur?: boolean;
  /** Foreground fills height (flex regions e.g. board) */
  fill?: boolean;
  /** Override blur tint (e.g. tab dock uses `default` in light mode to avoid a harsh white sheet). */
  blurTint?: BlurTint;
  /**
   * Top highlight: `crisp` = legacy narrow band; `diffuse` = longer, multi-stop falloff
   * (softer “liquid” edge, less harsh under bright light).
   */
  sheenVariant?: LiquidGlassSheenVariant;
  /**
   * Soft corner “pool” of light (circular clip) — avoids a visible rectangular sheen on large sheets.
   * Omit on very large `fill` canvases if you want only the diffuse band + wash.
   */
  liquidHighlight?: boolean;
  /** Bottom depth — triple-stop so it never reads as a flat square band */
  ambientFloor?: boolean;
  /** `airy` = lighter rim, reads more like fused glass than a stamped plate. */
  rim?: LiquidGlassRimVariant;
};

const DEFAULT_RADIUS = 20;

/**
 * Shared “liquid” stack: blur + tri-tint wash + optional diffuse sheen / organic highlight / floor.
 * Uses one `borderRadius` so expo-blur + gradients clip cleanly on iOS/Android.
 */
export default function LiquidGlassShell({
  children,
  style,
  borderRadius = DEFAULT_RADIUS,
  intensity,
  tintOpacity = 0.48,
  sheenHeight = 14,
  sheenOpacity = 0.45,
  blur = true,
  fill = false,
  blurTint: blurTintProp,
  sheenVariant = "crisp",
  liquidHighlight = false,
  ambientFloor = false,
  rim = "default",
}: Props) {
  const { palette, isDark } = usePalette();
  const { reduceTransparency } = useLiquidGlassSurface();
  const web = Platform.OS === "web";
  const r = useMemo(
    () => ({ borderRadius }),
    [borderRadius],
  );
  const blurTint: BlurTint =
    blurTintProp ?? (isDark ? "dark" : "light");
  const blurIntensity =
    intensity ??
    (isDark ? palette.liquidGlass.shell.dark : palette.liquidGlass.shell.light);
  const washOpacity =
    reduceTransparency && !web ? Math.min(0.58, tintOpacity + 0.08) : tintOpacity;

  const rimBorder =
    rim === "airy"
      ? {
          borderWidth: StyleSheet.hairlineWidth * 2,
          borderColor: palette.glass.strokeAiry,
        }
      : {
          borderWidth: 1,
          borderColor: palette.glass.stroke,
        };

  const sheenBandH =
    sheenVariant === "diffuse"
      ? Math.min(36, Math.max(18, sheenHeight * 2.05))
      : sheenHeight;
  const sheenPeak =
    sheenVariant === "diffuse"
      ? Math.min(0.36, sheenOpacity * 0.65)
      : sheenOpacity;

  const diffuseSheenColors = isDark
    ? ([
        "rgba(255,255,255,0.06)",
        "rgba(255,255,255,0.035)",
        "rgba(255,255,255,0.01)",
        "transparent",
      ] as const)
    : ([
        "rgba(255,255,255,0.38)",
        "rgba(255,255,255,0.16)",
        "rgba(255,255,255,0.04)",
        "transparent",
      ] as const);

  /** Corner light: circular mask + diagonal wash — reads liquid, not a box */
  const orbColors = isDark
    ? (["rgba(255,255,255,0.14)", "rgba(255,255,255,0.04)", "transparent"] as const)
    : (["rgba(255,255,255,0.42)", "rgba(255,255,255,0.1)", "transparent"] as const);

  const floorColors = isDark
    ? (["transparent", "rgba(0,0,0,0.055)", "transparent"] as const)
    : (["transparent", "rgba(255, 190, 220, 0.055)", "transparent"] as const);

  return (
    <View
      style={[
        styles.outer,
        {
          ...rimBorder,
          backgroundColor: web ? palette.glass.frostStrong : "transparent",
        },
        style,
        r,
      ]}
    >
      {blur ? (
        <View style={[styles.clipFill, r]} collapsable={false}>
          <LiquidBlurView
            intensity={blurIntensity}
            tint={blurTint}
            style={StyleSheet.absoluteFillObject}
            fallbackBackgroundColor={
              web ? palette.glass.frostStrong : undefined
            }
          />
        </View>
      ) : null}
      <LinearGradient
        colors={[
          palette.glass.tintBlue,
          palette.glass.tintLavender,
          palette.glass.tintPink,
        ]}
        style={[
          StyleSheet.absoluteFill,
          styles.tintWash,
          r,
          { opacity: washOpacity },
        ]}
        start={{ x: 0.08, y: 0 }}
        end={{ x: 0.92, y: 1 }}
        pointerEvents="none"
      />
      {ambientFloor ? (
        <LinearGradient
          colors={[...floorColors]}
          locations={[0, 0.58, 1]}
          style={[styles.floor, r]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          pointerEvents="none"
        />
      ) : null}
      {liquidHighlight ? (
        <View
          pointerEvents="none"
          style={[
            styles.orbClip,
            {
              opacity: isDark ? 0.42 : 0.36,
            },
          ]}
        >
          <LinearGradient
            colors={[...orbColors]}
            locations={[0, 0.38, 1]}
            start={{ x: 0.2, y: 0.15 }}
            end={{ x: 0.95, y: 0.9 }}
            style={StyleSheet.absoluteFillObject}
          />
        </View>
      ) : null}
      {sheenVariant === "diffuse" ? (
        <LinearGradient
          colors={[...diffuseSheenColors]}
          locations={[0, 0.22, 0.48, 1]}
          style={[
            styles.sheen,
            r,
            {
              height: sheenBandH,
              opacity: sheenPeak,
            },
          ]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          pointerEvents="none"
        />
      ) : (
        <LinearGradient
          colors={[palette.glass.sheenTop, "transparent"]}
          style={[
            styles.sheen,
            r,
            { height: sheenHeight, opacity: sheenOpacity },
          ]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          pointerEvents="none"
        />
      )}
      <View style={[styles.fore, r, fill ? styles.foreFill : null]}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    overflow: "hidden",
  },
  clipFill: {
    ...StyleSheet.absoluteFillObject,
    overflow: "hidden",
  },
  tintWash: {
    pointerEvents: "none",
  },
  floor: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: "26%",
    pointerEvents: "none",
  },
  /** Oversized circle — only the corner arc survives `outer` clip → soft liquid catch-light */
  orbClip: {
    position: "absolute",
    top: "-18%",
    left: "-14%",
    width: "56%",
    aspectRatio: 1,
    borderRadius: 9999,
    overflow: "hidden",
  },
  sheen: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    pointerEvents: "none",
  },
  fore: {
    position: "relative",
    zIndex: 2,
    width: "100%",
    overflow: "hidden",
  },
  /** Only when `fill` — avoids collapsing/expanding cards, chrome, etc. */
  foreFill: {
    flex: 1,
    minHeight: 0,
    alignSelf: "stretch",
  },
});
