import { Platform, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

import AppBrandMark from "./AppBrandMark";
import { useAppTypography } from "../hooks/useAppTypography";
import { usePalette } from "../hooks/usePalette";

type Props = {
  /** Line under “HRT Calendar” (tab context). */
  subtitle: string;
  /** Safe-area + top inset for first content under status bar. */
  paddingTop: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Shared top-of-tab chrome: app mark + “HRT Calendar” + subtitle (used on Today, Plan, Account).
 */
export default function AppShellTabHeader({ subtitle, paddingTop, style }: Props) {
  const { palette } = usePalette();
  const typo = useAppTypography();

  return (
    <View style={[styles.row, { paddingTop }, style]}>
      <AppBrandMark
        size={Math.round(50 * typo.scale)}
        opticalOffsetY={-Math.round(50 * typo.scale * 0.08)}
      />
      <View style={styles.textCol}>
        <Text
          selectable={false}
          style={[
            styles.title,
            {
              fontSize: Math.round(24 * typo.scale),
              color: palette.ink,
            },
            Platform.OS === "web" && ({ userSelect: "none" } as const),
          ]}
        >
          HRT Calendar
        </Text>
        <Text
          selectable={false}
          numberOfLines={2}
          style={[
            styles.sub,
            {
              fontSize: Math.round(14 * typo.scale),
              color: palette.inkMuted,
            },
            Platform.OS === "web" && ({ userSelect: "none" } as const),
          ]}
        >
          {subtitle}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    width: "100%",
    alignSelf: "stretch",
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 20,
    paddingBottom: 2,
  },
  textCol: { flex: 1, minWidth: 0 },
  title: {
    fontWeight: "900",
    letterSpacing: -0.3,
  },
  sub: {
    marginTop: 4,
    fontWeight: "600",
    lineHeight: 20,
    /** Keeps tab chrome height even when one subtitle wraps to two lines */
    minHeight: 46,
  },
});
