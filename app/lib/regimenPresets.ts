import type { HrtMedKind } from "../../lib/hrtMedKind";
import type {
  RecurrenceSpec,
  Regimen,
  RegimenReminder,
  SupplyItem,
} from "../store/pharmacyTypes";
import { defaultRegimenReminder } from "../store/pharmacyTypes";

export type RegimenPresetId =
  | "hrt_weekly_injection"
  | "hrt_biweekly_injection"
  | "labs_90d"
  | "morning_night_meds"
  | "supplement_daily";

export type RegimenPresetDefinition = {
  id: RegimenPresetId;
  title: string;
  description: string;
  regimens: {
    name: string;
    time: string;
    dosage?: string;
    hrtMedKind?: HrtMedKind;
    recurrence: RecurrenceSpec;
    promptLogAfterDose: boolean;
    reminder: Partial<RegimenReminder>;
  }[];
  supplies?: {
    name: string;
    unitsOnHand: number;
    unitsPerDose: number;
    reorderLeadDays: number;
  }[];
};

function rid(): string {
  return `preset-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function mergeReminder(partial?: Partial<RegimenReminder>): RegimenReminder {
  const d = defaultRegimenReminder();
  return { ...d, ...partial, enabled: partial?.enabled ?? d.enabled };
}

export const REGIMEN_PRESETS: RegimenPresetDefinition[] = [
  {
    id: "hrt_weekly_injection",
    title: "Weekly injection",
    description: "Same weekday each week, with optional mood check-in after.",
    regimens: [
      {
        name: "Injection",
        time: "20:00",
        dosage: "per prescription",
        hrtMedKind: "testosterone",
        recurrence: { kind: "every_n_weeks", intervalWeeks: 1 },
        promptLogAfterDose: true,
        reminder: { snoozeMinutes: 10, maxSnoozes: 3, missedPolicy: "preserve_interval" },
      },
    ],
    supplies: [
      { name: "Syringes / needles", unitsOnHand: 4, unitsPerDose: 1, reorderLeadDays: 7 },
    ],
  },
  {
    id: "hrt_biweekly_injection",
    title: "Every 2 weeks (14 days)",
    description: "Common IM / SQ cadence from a fixed anchor day.",
    regimens: [
      {
        name: "Injection",
        time: "20:00",
        hrtMedKind: "testosterone",
        recurrence: { kind: "every_n_days", intervalDays: 14 },
        promptLogAfterDose: true,
        reminder: { snoozeMinutes: 10, maxSnoozes: 3, missedPolicy: "preserve_interval" },
      },
    ],
    supplies: [
      { name: "Injection supplies", unitsOnHand: 4, unitsPerDose: 1, reorderLeadDays: 14 },
    ],
  },
  {
    id: "labs_90d",
    title: "Labs every 90 days",
    description: "Reminder to book or attend lab work on a rolling quarter.",
    regimens: [
      {
        name: "Lab draw",
        time: "09:00",
        recurrence: { kind: "every_n_days", intervalDays: 90 },
        promptLogAfterDose: false,
        reminder: { enabled: true, snoozeMinutes: 1440, maxSnoozes: 1, missedPolicy: "roll_next_day" },
      },
    ],
  },
  {
    id: "morning_night_meds",
    title: "Morning + night meds",
    description: "Two daily anchors (adjust times in Regimens after applying).",
    regimens: [
      {
        name: "Morning medication",
        time: "08:00",
        recurrence: { kind: "daily" },
        promptLogAfterDose: false,
        reminder: { snoozeMinutes: 15, maxSnoozes: 2, missedPolicy: "roll_next_day" },
      },
      {
        name: "Evening medication",
        time: "21:00",
        recurrence: { kind: "daily" },
        promptLogAfterDose: false,
        reminder: { snoozeMinutes: 15, maxSnoozes: 2, missedPolicy: "roll_next_day" },
      },
    ],
  },
  {
    id: "supplement_daily",
    title: "Daily supplement",
    description: "Once per day, any time window.",
    regimens: [
      {
        name: "Supplement",
        time: "12:00",
        recurrence: { kind: "daily" },
        promptLogAfterDose: false,
        reminder: { enabled: false },
      },
    ],
  },
];

export type PresetApplyResult = {
  regimens: Regimen[];
  supplies: SupplyItem[];
};

export function buildPresetPayload(
  presetId: RegimenPresetId,
  anchorDate: string,
): PresetApplyResult {
  const def = REGIMEN_PRESETS.find((p) => p.id === presetId);
  if (!def) return { regimens: [], supplies: [] };

  const regimens: Regimen[] = def.regimens.map((r) => ({
    id: rid(),
    name: r.name,
    time: r.time,
    dosage: r.dosage,
    ...(r.hrtMedKind ? { hrtMedKind: r.hrtMedKind } : {}),
    anchorDate,
    recurrence: r.recurrence,
    excludedDates: [],
    reminder: mergeReminder(r.reminder),
    promptLogAfterDose: r.promptLogAfterDose,
    createdAt: new Date().toISOString(),
  }));

  const supplies: SupplyItem[] = (def.supplies ?? []).map((s, i) => {
    const linked = regimens[i] ? regimens[i]!.id : regimens[0]?.id;
    return {
      id: rid(),
      name: s.name,
      unitsOnHand: s.unitsOnHand,
      unitsPerDose: s.unitsPerDose,
      reorderLeadDays: s.reorderLeadDays,
      linkedRegimenId: linked,
      createdAt: new Date().toISOString(),
    };
  });

  return { regimens, supplies };
}
