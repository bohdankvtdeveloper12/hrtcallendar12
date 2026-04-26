import { MaterialIcons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { StyleSheet, Text, View } from "react-native";

import type { AppTheme } from "../styles/designTokens";

type IconName = ComponentProps<typeof MaterialIcons>["name"];

type Props = {
  palette: AppTheme;
  icon: IconName;
  label: string;
  accentColor: string;
};

/**
 * Short section chrome for Plan tab — color bar + icon + label (minimal text).
 */
export default function PlanSectionLabel({
  palette,
  icon,
  label,
  accentColor,
}: Props) {
  return (
    <View style={styles.row}>
      <View style={[styles.bar, { backgroundColor: accentColor }]} />
      <MaterialIcons name={icon} size={20} color={accentColor} />
      <Text style={[styles.label, { color: palette.ink }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 10,
    marginTop: 4,
  },
  bar: {
    width: 4,
    height: 22,
    borderRadius: 3,
  },
  label: {
    fontSize: 15,
    fontWeight: "900",
    letterSpacing: 0.2,
  },
});
