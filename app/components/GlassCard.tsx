import type { BlurTint } from "expo-blur";
import { ReactNode, useMemo } from "react";
import {
  Platform,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";

import type { LiquidGlassRadii } from "./LiquidGlassShell";
import LiquidGlassShell from "./LiquidGlassShell";
import { usePalette } from "../hooks/usePalette";

type Variant = "white" | "cream" | "pink" | "yellow" | "mint" | "sky";

type Props = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  vibrant?: boolean;
  contentPadding?: number;
  variant?: Variant;
  /** soft = default comfortable shadow; sticker = bold offset */
  elevation?: "soft" | "sticker" | "none";
  smallShadow?: boolean;
  /** Frosted liquid-glass panel (blur + chrome edge + sheen) */
  glass?: boolean;
  /** Blur strength when glass is true */
  intensity?: number;
  /** Passed to `LiquidGlassShell` when `glass` — softer light-mode chrome, etc. */
  blurTint?: BlurTint;
  tintOpacity?: number;
  sheenHeight?: number;
  sheenOpacity?: number;
  /** Asymmetric corners for glass (and solid) cards */
  radii?: number | Partial<LiquidGlassRadii>;
};

export default function GlassCard({
  children,
  style,
  vibrant,
  contentPadding = 16,
  variant: variantProp,
  elevation = "soft",
  smallShadow,
  glass = false,
  intensity = 46,
  blurTint,
  tintOpacity: tintOpacityProp,
  sheenHeight: sheenHeightProp,
  sheenOpacity: sheenOpacityProp,
  radii,
}: Props) {
  const { palette, isDark } = usePalette();

  const bg = useMemo(
    () =>
      ({
        white: palette.surface.white,
        cream: palette.surface.cream,
        pink: palette.surface.pinkSoft,
        yellow: palette.surface.yellow,
        mint: palette.surface.mint,
        sky: palette.surface.sky,
      }) as Record<Variant, string>,
    [palette],
  );

  const variant = variantProp ?? (vibrant ? "pink" : "white");
  const shadowStyle =
    elevation === "none"
      ? {}
      : elevation === "sticker"
        ? smallShadow
          ? palette.stickerShadowSm
          : palette.stickerShadow
        : smallShadow
          ? palette.shadowSoft
          : palette.shadowMd;

  const baseColor = bg[variant];
  const cornerSpec = radii ?? palette.radius.card;

  if (glass) {
    const webFallback = Platform.OS === "web";
    const tintOpacity = tintOpacityProp ?? 0.46;
    const sheenHeight = sheenHeightProp ?? 15;
    const sheenOpacity = sheenOpacityProp ?? 0.44;
    return (
      <LiquidGlassShell
        borderRadius={
          typeof cornerSpec === "number" ? cornerSpec : palette.radius.card
        }
        intensity={isDark ? intensity - 6 : intensity}
        tintOpacity={tintOpacity}
        sheenHeight={sheenHeight}
        sheenOpacity={sheenOpacity * 0.88}
        sheenVariant="diffuse"
        liquidHighlight
        blurTint={blurTint}
        blur={!webFallback}
        style={[
          styles.wrapBase,
          shadowStyle,
          {
            padding: 0,
            overflow: "hidden",
            borderColor: palette.outline.soft,
            backgroundColor: webFallback ? palette.glass.frostStrong : undefined,
          },
          style,
        ]}
      >
        <View
          style={{
            padding: contentPadding,
            backgroundColor: `${baseColor}99`,
          }}
        >
          {children}
        </View>
      </LiquidGlassShell>
    );
  }

  const flatRadius =
    typeof cornerSpec === "number"
      ? cornerSpec
      : {
          borderTopLeftRadius: cornerSpec.topLeft ?? palette.radius.card,
          borderTopRightRadius: cornerSpec.topRight ?? palette.radius.card,
          borderBottomLeftRadius: cornerSpec.bottomLeft ?? palette.radius.card,
          borderBottomRightRadius: cornerSpec.bottomRight ?? palette.radius.card,
        };

  return (
    <View
      style={[
        styles.wrapBase,
        typeof flatRadius === "number"
          ? { borderRadius: flatRadius }
          : flatRadius,
        {
          borderWidth: palette.outline.width,
        },
        {
          backgroundColor: baseColor,
          padding: contentPadding,
          borderColor: palette.outline.soft,
        },
        shadowStyle,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapBase: {
    overflow: "hidden",
  },
});
