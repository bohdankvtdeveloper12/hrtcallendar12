import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import {
  HRT_MED_KIND_CHIPS,
  type HrtMedKind,
} from "../../lib/hrtMedKind";
import type { Medication } from "../store/pharmacyTypes";
import { theme } from "../styles/theme";

type Props = {
  visible: boolean;
  onClose: () => void;
  date: string;
  med: Medication | null;
  onSave: (
    id: string,
    patch: Partial<
      Pick<Medication, "name" | "time" | "dosage" | "notes" | "hrtMedKind">
    >,
  ) => void;
  onDelete: (id: string) => void;
};

export default function EditMedicationModal({
  visible,
  onClose,
  date,
  med,
  onSave,
  onDelete,
}: Props) {
  const [name, setName] = useState("");
  const [dosage, setDosage] = useState("");
  const [notes, setNotes] = useState("");
  const [hrtDraft, setHrtDraft] = useState<HrtMedKind | undefined>();

  useEffect(() => {
    if (med) {
      setName(med.name);
      setDosage(med.dosage ?? "");
      setNotes(med.notes ?? "");
      setHrtDraft(med.hrtMedKind);
    }
  }, [med]);

  if (!med) return null;

  const save = () => {
    if (!name.trim()) return;
    onSave(med.id, {
      name: name.trim(),
      dosage: dosage.trim() || undefined,
      notes: notes.trim() || undefined,
      hrtMedKind: hrtDraft,
    });
    onClose();
  };

  const del = () => {
    onDelete(med.id);
    onClose();
  };

  const labelDate = new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.header}>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button">
            <Text style={styles.cancel}>Cancel</Text>
          </Pressable>
          <Text style={styles.headerTitle}>Edit medication</Text>
          <Pressable onPress={save} hitSlop={12} accessibilityRole="button">
            <Text style={styles.save}>Save</Text>
          </Pressable>
        </View>
        <Text style={styles.meta}>{labelDate}</Text>

        <ScrollView
          style={styles.body}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.bodyContent}
        >
          <Text style={styles.label}>Name</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            style={styles.input}
            placeholder="Medication"
            placeholderTextColor={theme.inkFaint}
          />

          <Text style={styles.label}>Dosage (optional)</Text>
          <TextInput
            value={dosage}
            onChangeText={setDosage}
            style={styles.input}
            placeholder="e.g. 1 tablet"
            placeholderTextColor={theme.inkFaint}
          />

          <Text style={styles.label}>Category (optional)</Text>
          <Text style={styles.hintLine}>
            Private tag for Today — not medical advice.
          </Text>
          <View style={styles.chipRow}>
            <Pressable
              onPress={() => setHrtDraft(undefined)}
              style={[styles.chip, hrtDraft === undefined && styles.chipOn]}
            >
              <Text style={[styles.chipTxt, hrtDraft === undefined && styles.chipTxtOn]}>
                None
              </Text>
            </Pressable>
            {HRT_MED_KIND_CHIPS.map((c) => {
              const on = hrtDraft === c.id;
              return (
                <Pressable
                  key={c.id}
                  onPress={() => setHrtDraft(c.id)}
                  style={[styles.chip, on && styles.chipOn]}
                >
                  <Text style={[styles.chipTxt, on && styles.chipTxtOn]}>
                    {c.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>Notes (optional)</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            style={[styles.input, styles.notes]}
            placeholder="Anything your future self should know"
            placeholderTextColor={theme.inkFaint}
            multiline
          />

          <Pressable
            style={styles.deleteBtn}
            onPress={del}
            accessibilityRole="button"
            accessibilityLabel="Delete medication"
          >
            <MaterialIcons name="delete-outline" size={22} color="#b91c1c" />
            <Text style={styles.deleteTxt}>Delete this medication</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg.screen },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: theme.outline.width,
    borderColor: theme.outline.color,
    backgroundColor: theme.surface.white,
  },
  cancel: { fontSize: 16, fontWeight: "700", color: theme.inkMuted },
  save: { fontSize: 16, fontWeight: "900", color: theme.accent.pinkDark },
  headerTitle: { fontSize: 17, fontWeight: "900", color: theme.ink },
  meta: {
    paddingHorizontal: 16,
    paddingTop: 10,
    fontSize: 13,
    fontWeight: "700",
    color: theme.inkMuted,
  },
  body: { flex: 1 },
  bodyContent: { padding: 16, paddingBottom: 40 },
  label: {
    fontSize: 12,
    fontWeight: "900",
    color: theme.inkMuted,
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  input: {
    borderWidth: theme.outline.width,
    borderColor: theme.outline.color,
    borderRadius: theme.radius.input,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    fontWeight: "700",
    color: theme.ink,
    backgroundColor: theme.surface.white,
    marginBottom: 16,
  },
  notes: { minHeight: 88, textAlignVertical: "top" },
  hintLine: {
    fontSize: 12,
    fontWeight: "600",
    color: theme.inkMuted,
    marginTop: -10,
    marginBottom: 10,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 16,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: theme.outline.width,
    borderColor: theme.outline.color,
    backgroundColor: theme.surface.white,
  },
  chipOn: {
    borderColor: theme.accent.pinkDark,
    backgroundColor: theme.surface.pinkSoft,
  },
  chipTxt: { fontSize: 12, fontWeight: "800", color: theme.ink },
  chipTxtOn: { color: theme.accent.pinkDark },
  deleteBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 8,
    paddingVertical: 12,
  },
  deleteTxt: {
    fontSize: 16,
    fontWeight: "800",
    color: "#b91c1c",
  },
});
