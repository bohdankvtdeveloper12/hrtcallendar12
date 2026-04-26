import { ReactNode } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";

import { useAppTypography } from "../hooks/useAppTypography";
import { usePalette } from "../hooks/usePalette";
import LiquidGlassShell from "./LiquidGlassShell";

type Props = {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  /** Small chrome label above title */
  badge?: string;
};

/**
 * Top-of-screen title block. Eyebrow + title + subtitle use fixed vertical rhythm
 * so dynamic text does not shift layout.
 */
export default function ScreenHeader({ title, subtitle, right, badge }: Props) {
  const typo = useAppTypography();
  const { palette, isDark } = usePalette();

  const titleSize = Math.round(26 * typo.scale);
  const titleLineHeight = Math.round(titleSize * 1.12);
  const subSize = Math.round(14 * typo.scale);

  return (
    <View style={styles.row}>
      <LiquidGlassShell
        borderRadius={22}
        blur={Platform.OS !== "web"}
        intensity={isDark ? 38 : 46}
        tintOpacity={0.36}
        sheenHeight={14}
        sheenOpacity={0.28}
        sheenVariant="diffuse"
        liquidHighlight
        ambientFloor
        rim="airy"
        style={[styles.glassBlock, palette.shadowGlassAmbient]}
      >
        <View
          style={[
            styles.inner,
            { paddingHorizontal: palette.space.lg },
          ]}
        >
          {badge ? (
            <Text
              style={[
                styles.eyebrow,
                {
                  fontSize: Math.round(10 * typo.scale),
                  color: palette.inkMuted,
                },
              ]}
              numberOfLines={1}
            >
              {badge}
            </Text>
          ) : null}
          <Text
            style={[
              styles.title,
              {
                fontSize: titleSize,
                lineHeight: titleLineHeight,
                minHeight: titleLineHeight,
                color: palette.ink,
              },
            ]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.25}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              style={[
                styles.sub,
                {
                  fontSize: subSize,
                  lineHeight: Math.round(subSize * 1.35),
                  color: palette.inkMuted,
                },
              ]}
              numberOfLines={2}
              maxFontSizeMultiplier={1.25}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
      </LiquidGlassShell>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "stretch",
    justifyContent: "space-between",
    marginBottom: 16,
    gap: 12,
  },
  glassBlock: {
    flex: 1,
    minWidth: 0,
  },
  inner: {
    paddingVertical: 14,
    paddingBottom: 15,
  },
  eyebrow: {
    fontWeight: "800",
    letterSpacing: 1.25,
    textTransform: "uppercase",
    marginBottom: 6,
    opacity: 0.92,
  },
  title: {
    fontWeight: "900",
    letterSpacing: -0.55,
  },
  sub: {
    marginTop: 6,
    fontWeight: "600",
    maxWidth: "100%",
  },
  right: { justifyContent: "center", minHeight: 44, paddingTop: 2 },
});
