import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { ImpactFeedbackStyle } from "expo-haptics";
import { appHaptics } from "@/lib/appHaptics";
import { useAppTypography } from "../hooks/useAppTypography";
import type { Medication } from "../store/pharmacyTypes";
import { theme } from "../styles/theme";

type Props = {
  item: Medication;
  date: string;
  onToggle: () => void;
  onEdit: () => void;
};

export default function MedicationCard({
  item,
  date: _date,
  onToggle,
  onEdit,
}: Props) {
  const typo = useAppTypography();
  const handleToggle = () => {
    void appHaptics.impactAsync(ImpactFeedbackStyle.Light);
    onToggle();
  };

  return (
    <View style={styles.row}>
      <View
        style={[
          styles.strip,
          {
            backgroundColor: item.taken ? theme.accent.mint : theme.accent.pink,
          },
        ]}
      />
      <View style={styles.body}>
        <TouchableOpacity
          style={styles.mainTap}
          onPress={onEdit}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${item.name}`}
        >
          <View style={styles.textCol}>
            <Text
              style={[
                styles.name,
                { fontSize: Math.round(17 * typo.scale) },
                item.taken && {
                  color: theme.inkMuted,
                  textDecorationLine: "line-through",
                },
              ]}
            >
              {item.name}
            </Text>
            {item.dosage ? (
              <Text style={[styles.dosage, { fontSize: Math.round(12 * typo.scale) }]}>
                {item.dosage}
              </Text>
            ) : null}
            {item.time?.trim() ? (
              <View style={styles.timeRow}>
                <MaterialIcons name="schedule" size={16} color={theme.inkMuted} />
                <Text style={[styles.time, { fontSize: Math.round(14 * typo.scale) }]}>
                  {item.time}
                </Text>
              </View>
            ) : null}
          </View>
          <MaterialIcons
            name="edit"
            size={20}
            color={theme.inkMuted}
            style={styles.editHint}
          />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleToggle}
          activeOpacity={0.88}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: item.taken }}
          accessibilityLabel={
            item.taken ? "Mark as not taken" : "Mark as taken"
          }
          style={[
            styles.check,
            { minWidth: typo.minTouch, minHeight: typo.minTouch },
            item.taken && styles.checkOn,
          ]}
        >
          <Text style={[styles.checkMark, { fontSize: Math.round(15 * typo.scale) }]}>
            {item.taken ? "OK!" : "○"}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    borderRadius: theme.radius.card,
    overflow: "hidden",
    marginBottom: 12,
    backgroundColor: theme.surface.white,
    borderWidth: theme.outline.width,
    borderColor: theme.outline.soft,
    ...theme.shadowSoft,
  },
  strip: {
    width: 10,
  },
  body: {
    flex: 1,
    flexDirection: "row",
    alignItems: "stretch",
  },
  mainTap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingLeft: 12,
    paddingRight: 4,
  },
  textCol: { flex: 1, paddingRight: 8 },
  name: {
    color: theme.ink,
    fontWeight: "900",
  },
  dosage: {
    marginTop: 2,
    fontWeight: "800",
    color: theme.accent.pinkDark,
  },
  timeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  time: {
    color: theme.inkMuted,
    fontWeight: "800",
  },
  editHint: { alignSelf: "center" },
  check: {
    alignSelf: "center",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
    backgroundColor: theme.surface.cream,
    borderWidth: theme.outline.width,
    borderColor: theme.outline.soft,
  },
  checkOn: {
    backgroundColor: theme.accent.yellow,
  },
  checkMark: {
    fontWeight: "900",
    color: theme.ink,
  },
});
