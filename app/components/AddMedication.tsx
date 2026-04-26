import { useState } from "react";
import {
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
  ImpactFeedbackStyle,
  NotificationFeedbackType,
} from "expo-haptics";
import { appHaptics } from "@/lib/appHaptics";

import GlassCard from "./GlassCard";
import AppButton from "./AppButton";
import type {
  MedicationTemplate,
  RecurrenceSpec,
  RepeatMode,
  Regimen,
} from "../store/pharmacyTypes";
import { defaultRegimenReminder } from "../store/pharmacyTypes";
import { theme } from "../styles/theme";
import {
  HRT_MED_KIND_CHIPS,
  type HrtMedKind,
} from "../../lib/hrtMedKind";

const REPEAT_OPTIONS: { mode: RepeatMode; label: string; hint: string }[] = [
  { mode: "once", label: "This day", hint: "once" },
  { mode: "week7", label: "7 days", hint: "daily row" },
  { mode: "daily14", label: "14 days", hint: "two weeks" },
  { mode: "weekdays10", label: "10 weekdays", hint: "Mon–Fri" },
];

type SmartKey =
  | "off"
  | "every_3_days"
  | "every_14_days"
  | "every_28_days"
  | "daily"
  | "weekdays"
  | "first_monday_monthly";

const SMART_OPTIONS: { key: SmartKey; label: string; hint: string }[] = [
  { key: "off", label: "Off", hint: "use repeat row" },
  { key: "every_3_days", label: "Every 3 days", hint: "interval" },
  { key: "every_14_days", label: "Every 14 days", hint: "injection" },
  { key: "every_28_days", label: "Every 28 days", hint: "4-week" },
  { key: "daily", label: "Daily", hint: "pill" },
  { key: "weekdays", label: "Weekdays", hint: "Mon–Fri" },
  { key: "first_monday_monthly", label: "1st Monday", hint: "monthly" },
];

function specForSmart(key: SmartKey): RecurrenceSpec | null {
  switch (key) {
    case "off":
      return null;
    case "every_3_days":
      return { kind: "every_n_days", intervalDays: 3 };
    case "every_14_days":
      return { kind: "every_n_days", intervalDays: 14 };
    case "every_28_days":
      return { kind: "every_n_days", intervalDays: 28 };
    case "daily":
      return { kind: "daily" };
    case "weekdays":
      return { kind: "weekdays" };
    case "first_monday_monthly":
      return { kind: "monthly_nth_weekday", nth: 1, weekday: 1 };
    default:
      return null;
  }
}

type Props = {
  templates: MedicationTemplate[];
  selectedDate: string;
  addMedWithRepeat: (
    name: string,
    time: string,
    dosage: string | undefined,
    repeat: RepeatMode,
    opts?: { hrtMedKind?: HrtMedKind },
  ) => void;
  addRegimen: (
    input: Omit<Regimen, "id" | "createdAt" | "excludedDates">,
  ) => void;
  addTemplate: (
    name: string,
    time: string,
    dosage?: string,
    hrtMedKind?: HrtMedKind,
  ) => void;
  removeTemplate: (id: string) => void;
};

export default function AddMedication({
  templates,
  selectedDate,
  addMedWithRepeat,
  addRegimen,
  addTemplate,
  removeTemplate,
}: Props) {
  const [name, setName] = useState("");
  const [dosage, setDosage] = useState("");
  const [repeat, setRepeat] = useState<RepeatMode>("once");
  const [smart, setSmart] = useState<SmartKey>("off");
  const [doseTime, setDoseTime] = useState("20:00");
  const [hrtMedKind, setHrtMedKind] = useState<HrtMedKind | undefined>();

  const submit = () => {
    if (!name.trim()) return;

    void appHaptics.notificationAsync(NotificationFeedbackType.Success);

    const spec = specForSmart(smart);
    if (spec) {
      addRegimen({
        name: name.trim(),
        time: doseTime.trim() || "12:00",
        dosage: dosage.trim() || undefined,
        ...(hrtMedKind ? { hrtMedKind } : {}),
        anchorDate: selectedDate,
        recurrence: spec,
        reminder: defaultRegimenReminder(),
        promptLogAfterDose:
          spec.kind === "every_n_days" && spec.intervalDays >= 7,
        notes: undefined,
      });
    } else {
      addMedWithRepeat(
        name.trim(),
        "",
        dosage.trim() || undefined,
        repeat,
        hrtMedKind ? { hrtMedKind } : undefined,
      );
    }

    setName("");
    setDosage("");
    setHrtMedKind(undefined);
    setRepeat("once");
    setSmart("off");
    setDoseTime("20:00");
  };

  const saveFavorite = () => {
    if (!name.trim()) return;

    addTemplate(
      name.trim(),
      doseTime.trim() || "",
      dosage.trim() || undefined,
      hrtMedKind,
    );

    void appHaptics.impactAsync(ImpactFeedbackStyle.Medium);
  };

  const applyTemplate = (t: MedicationTemplate) => {
    setName(t.name);
    setDosage(t.dosage ?? "");
    setHrtMedKind(t.hrtMedKind);
    if (t.time?.trim()) setDoseTime(t.time.trim());

    void appHaptics.selectionAsync();
  };

  const canSubmit = name.trim().length > 0;

  return (
    <GlassCard variant="mint" elevation="soft" style={styles.card}>
      <Text style={styles.title}>Add medication</Text>
      <Text style={styles.hint}>
        Simple repeat stamps fixed days. Smart repeat keeps a regimen in sync
        across the calendar (injections, labs, daily pills).
      </Text>

      <Text style={styles.tplLabel}>Category (optional)</Text>
      <View style={styles.hrtRow}>
        <Pressable
          onPress={() => setHrtMedKind(undefined)}
          style={[styles.hrtChip, hrtMedKind === undefined && styles.hrtChipOn]}
        >
          <Text
            style={[styles.hrtChipTxt, hrtMedKind === undefined && styles.hrtChipTxtOn]}
          >
            None
          </Text>
        </Pressable>
        {HRT_MED_KIND_CHIPS.map((c) => {
          const on = hrtMedKind === c.id;
          return (
            <Pressable
              key={c.id}
              onPress={() => setHrtMedKind(c.id)}
              style={[styles.hrtChip, on && styles.hrtChipOn]}
            >
              <Text style={[styles.hrtChipTxt, on && styles.hrtChipTxtOn]}>
                {c.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {templates.length > 0 && (
        <View style={styles.tplBlock}>
          <Text style={styles.tplLabel}>Favorites</Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {templates.map((t) => (
              <View key={t.id} style={styles.tplWrap}>
                <Pressable
                  style={styles.tplChip}
                  onPress={() => applyTemplate(t)}
                >
                  <Text style={styles.tplName}>{t.name}</Text>
                  {t.time?.trim() ? (
                    <Text style={styles.tplTime}>{t.time}</Text>
                  ) : t.dosage ? (
                    <Text style={styles.tplTime}>{t.dosage}</Text>
                  ) : null}
                </Pressable>

                <Pressable
                  onPress={() => removeTemplate(t.id)}
                  style={styles.tplX}
                >
                  <MaterialIcons name="close" size={16} color={theme.inkMuted} />
                </Pressable>
              </View>
            ))}
          </ScrollView>
        </View>
      )}

      <View style={styles.field}>
        <Text style={styles.label}>Medication</Text>
        <View style={styles.inputRow}>
          <MaterialIcons name="medication" size={22} color={theme.accent.pink} />
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Name"
            placeholderTextColor={theme.inkFaint}
            style={styles.input}
          />
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Dosage (optional)</Text>
        <View style={styles.inputRow}>
          <MaterialIcons name="straighten" size={22} color={theme.accent.lilac} />
          <TextInput
            value={dosage}
            onChangeText={setDosage}
            placeholder="1 tablet"
            placeholderTextColor={theme.inkFaint}
            style={styles.input}
          />
        </View>
      </View>

      <Text style={styles.label}>Smart repeat (anchored to selected day)</Text>
      <View style={styles.repeatGrid}>
        {SMART_OPTIONS.map((opt) => {
          const on = smart === opt.key;
          return (
            <Pressable
              key={opt.key}
              onPress={() => setSmart(opt.key)}
              style={[styles.repeatChip, on && styles.repeatChipOn]}
            >
              <Text style={[styles.repeatTxt, on && styles.repeatTxtOn]}>
                {opt.label}
              </Text>
              <Text style={[styles.repeatHint, on && styles.repeatHintOn]}>
                {opt.hint}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {smart !== "off" ? (
        <View style={styles.field}>
          <Text style={styles.label}>Dose time (HH:MM)</Text>
          <View style={styles.inputRow}>
            <MaterialIcons name="schedule" size={22} color={theme.accent.teal} />
            <TextInput
              value={doseTime}
              onChangeText={setDoseTime}
              placeholder="20:00"
              placeholderTextColor={theme.inkFaint}
              style={styles.input}
            />
          </View>
        </View>
      ) : null}

      {smart === "off" ? (
        <>
          <Text style={styles.label}>Repeat (stamp days)</Text>
          <View style={styles.repeatGrid}>
            {REPEAT_OPTIONS.map((opt) => {
              const on = repeat === opt.mode;
              return (
                <Pressable
                  key={opt.mode}
                  onPress={() => setRepeat(opt.mode)}
                  style={[styles.repeatChip, on && styles.repeatChipOn]}
                >
                  <Text style={[styles.repeatTxt, on && styles.repeatTxtOn]}>
                    {opt.label}
                  </Text>
                  <Text style={[styles.repeatHint, on && styles.repeatHintOn]}>
                    {opt.hint}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}

      <AppButton
        title={smart !== "off" ? "Add recurring regimen" : "Add to schedule"}
        onPress={submit}
        disabled={!canSubmit}
        icon={
          <MaterialIcons
            name="add-circle-outline"
            size={22}
            color={canSubmit ? theme.surface.white : theme.inkFaint}
          />
        }
      />

      <Pressable
        onPress={saveFavorite}
        disabled={!canSubmit}
        style={({ pressed }) => [
          styles.favRow,
          !canSubmit && { opacity: 0.4 },
          pressed && canSubmit && { opacity: 0.8 },
        ]}
      >
        <MaterialIcons name="star-outline" size={20} color={theme.accent.lilac} />
        <Text style={styles.favTxt}>Save as favorite</Text>
      </Pressable>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: theme.space.md },

  title: {
    fontSize: 20,
    fontWeight: "900",
    color: theme.ink,
    marginBottom: theme.space.sm,
  },

  hint: {
    fontSize: 13,
    color: theme.inkMuted,
    marginBottom: theme.space.lg,
  },

  hrtRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: theme.space.lg,
  },
  hrtChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: theme.outline.width,
    borderColor: theme.outline.soft,
    backgroundColor: theme.surface.white,
  },
  hrtChipOn: {
    borderColor: theme.accent.pinkDark,
    backgroundColor: theme.surface.pinkSoft,
  },
  hrtChipTxt: { fontSize: 12, fontWeight: "800", color: theme.ink },
  hrtChipTxtOn: { color: theme.accent.pinkDark },

  tplBlock: { marginBottom: theme.space.lg },
  tplLabel: {
    fontSize: 11,
    fontWeight: "900",
    color: theme.inkMuted,
    marginBottom: theme.space.sm,
    textTransform: "uppercase",
  },

  tplWrap: { position: "relative", marginRight: 10 },
  tplChip: {
    padding: 10,
    borderRadius: 14,
    borderWidth: theme.outline.width,
    borderColor: theme.outline.soft,
    backgroundColor: theme.surface.white,
  },
  tplName: { fontWeight: "900", color: theme.ink },
  tplTime: { fontWeight: "700", color: theme.accent.teal, fontSize: 12 },
  tplX: { position: "absolute", top: 2, right: 2 },

  field: { marginBottom: theme.space.md },

  label: {
    fontSize: 12,
    fontWeight: "900",
    color: theme.inkMuted,
    marginBottom: theme.space.sm,
    textTransform: "uppercase",
  },

  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: theme.radius.input,
    borderWidth: theme.outline.width,
    borderColor: theme.outline.soft,
    backgroundColor: theme.surface.white,
    paddingHorizontal: 12,
    minHeight: 52,
  },

  input: {
    flex: 1,
    fontSize: 16,
    fontWeight: "700",
    color: theme.ink,
  },

  repeatGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: theme.space.lg,
  },

  repeatChip: {
    width: "47%",
    padding: 12,
    borderRadius: 14,
    borderWidth: theme.outline.width,
    borderColor: theme.outline.soft,
    backgroundColor: theme.surface.white,
  },

  repeatChipOn: {
    borderColor: theme.accent.pink,
    backgroundColor: theme.surface.pinkSoft,
  },

  repeatTxt: { fontWeight: "900", color: theme.ink },
  repeatTxtOn: { color: theme.accent.pinkDark },
  repeatHint: { fontSize: 11, color: theme.inkMuted, fontWeight: "600" },
  repeatHintOn: { color: theme.accent.pinkDark },

  favRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
  },

  favTxt: {
    fontWeight: "800",
    color: theme.accent.lilac,
  },
});
