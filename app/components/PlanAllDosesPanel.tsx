import { MaterialIcons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import EditMedicationModal from "./EditMedicationModal";
import GlassCard from "./GlassCard";
import ScreenHeader from "./ScreenHeader";
import { usePalette } from "../hooks/usePalette";
import type { Medication } from "../store/pharmacyTypes";
import { usePharmacyStore } from "../store/usePharmacyStore";

type Row = { med: Medication; date: string };

/**
 * Searchable list of every scheduled dose (formerly the hidden Meds tab).
 * Lives under Plan so planning stays one calm place.
 */
export default function PlanAllDosesPanel() {
  const insets = useSafeAreaInsets();
  const { palette } = usePalette();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<{
    date: string;
    med: Medication;
  } | null>(null);

  const {
    getAllMedicationsFlat,
    updateMed,
    deleteMed,
    toggleMedOnDate,
  } = usePharmacyStore();

  const rows = useMemo(() => {
    const flat = getAllMedicationsFlat();
    const query = q.trim().toLowerCase();
    if (!query) return flat;
    return flat.filter(
      ({ med, date }) =>
        med.name.toLowerCase().includes(query) ||
        (med.time || "").toLowerCase().includes(query) ||
        date.includes(query) ||
        (med.dosage?.toLowerCase().includes(query) ?? false),
    );
  }, [getAllMedicationsFlat, q]);

  const formatShort = (iso: string) => {
    const d = new Date(`${iso}T12:00:00`);
    return d.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  };

  const renderItem = ({ item }: { item: Row }) => (
    <GlassCard variant="white" smallShadow style={styles.card}>
      <View style={styles.cardTop}>
        <View
          style={[
            styles.pill,
            {
              backgroundColor: palette.surface.yellow,
              borderWidth: palette.outline.width,
              borderColor: palette.outline.soft,
            },
          ]}
        >
          <Text style={[styles.pillTxt, { color: palette.ink }]}>
            {formatShort(item.date)}
          </Text>
        </View>
        <Pressable
          onPress={() => toggleMedOnDate(item.date, item.med.id)}
          style={[
            styles.check,
            {
              borderWidth: palette.outline.width,
              borderColor: palette.outline.soft,
              backgroundColor: palette.surface.cream,
            },
            item.med.taken && { backgroundColor: palette.accent.mint },
          ]}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: item.med.taken }}
        >
          <Text style={[styles.checkTxt, { color: palette.ink }]}>
            {item.med.taken ? "Taken" : "To do"}
          </Text>
        </Pressable>
      </View>
      <Text style={[styles.name, { color: palette.ink }]}>{item.med.name}</Text>
      <Text style={[styles.meta, { color: palette.inkMuted }]}>
        {item.med.time?.trim()
          ? `${item.med.time}${item.med.dosage ? ` · ${item.med.dosage}` : ""}`
          : item.med.dosage
            ? item.med.dosage
            : "No set time"}
      </Text>
      <View style={styles.actions}>
        <Pressable
          onPress={() => setEditing({ date: item.date, med: item.med })}
          style={[
            styles.smallBtn,
            {
              borderWidth: palette.outline.width,
              borderColor: palette.outline.soft,
              backgroundColor: palette.surface.white,
            },
          ]}
        >
          <MaterialIcons name="edit" size={18} color={palette.ink} />
          <Text style={[styles.smallBtnTxt, { color: palette.ink }]}>Edit</Text>
        </Pressable>
      </View>
    </GlassCard>
  );

  return (
    <View style={styles.root}>
      <ScreenHeader
        badge="Plan"
        title="All doses"
        subtitle="One gentle list — search by name or date. No pressure, just clarity."
      />

      <View
        style={[
          styles.searchWrap,
          {
            borderWidth: palette.outline.width,
            borderColor: palette.outline.soft,
            backgroundColor: palette.surface.white,
          },
        ]}
      >
        <MaterialIcons name="search" size={20} color={palette.inkMuted} />
        <TextInput
          style={[styles.search, { color: palette.ink }]}
          placeholder="Search…"
          placeholderTextColor={palette.inkFaint}
          value={q}
          onChangeText={setQ}
          accessibilityLabel="Search medications"
        />
        {q.length > 0 ? (
          <Pressable onPress={() => setQ("")} hitSlop={8}>
            <MaterialIcons name="close" size={20} color={palette.inkMuted} />
          </Pressable>
        ) : null}
      </View>

      <Text style={[styles.count, { color: palette.inkMuted }]}>
        {rows.length} {rows.length === 1 ? "dose" : "doses"}
      </Text>

      <FlatList
        data={rows}
        keyExtractor={(item) => `${item.date}-${item.med.id}`}
        renderItem={renderItem}
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        contentContainerStyle={[
          styles.list,
          { paddingBottom: insets.bottom + 88 },
        ]}
        ListEmptyComponent={
          <GlassCard variant="cream">
            <Text style={[styles.empty, { color: palette.inkMuted }]}>
              {q.trim()
                ? "No matches — try another word or clear search."
                : "Nothing scheduled yet. Add a dose from the calendar view above."}
            </Text>
          </GlassCard>
        }
        showsVerticalScrollIndicator={false}
      />

      <EditMedicationModal
        visible={editing != null}
        med={editing?.med ?? null}
        date={editing?.date ?? ""}
        onClose={() => setEditing(null)}
        onSave={(id, patch) => {
          if (!editing) return;
          updateMed(editing.date, id, patch);
        }}
        onDelete={(id) => {
          if (!editing) return;
          deleteMed(editing.date, id);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 14,
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  search: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: "600",
  },
  count: {
    fontSize: 11,
    fontWeight: "800",
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  list: { gap: 0, paddingTop: 4 },
  card: { marginBottom: 0 },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  pillTxt: { fontWeight: "900", fontSize: 11 },
  check: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  checkTxt: { fontWeight: "900", fontSize: 11 },
  name: { fontSize: 17, fontWeight: "900" },
  meta: {
    marginTop: 2,
    fontSize: 13,
    fontWeight: "700",
  },
  actions: { marginTop: 8, flexDirection: "row" },
  smallBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  smallBtnTxt: { fontWeight: "800", fontSize: 13 },
  empty: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
  },
});
