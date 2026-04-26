import type { HrtMedKind } from "../../lib/hrtMedKind";

export type Medication = {
  id: string;
  name: string;
  time: string;
  taken: boolean;
  dosage?: string;
  notes?: string;
  /** Optional category for HRT Calendar sorting and coach copy */
  hrtMedKind?: HrtMedKind;
  createdAt: string;
  /** When set, this row is materialized from a recurring regimen */
  regimenId?: string;
  /** Calendar day this occurrence belongs to (matches `data` bucket key) */
  occurrenceDate?: string;
};

export type SortBy = "time" | "added";

/** Larger type + spacing for comfort / accessibility */
export type TextScalePreset = "standard" | "comfortable" | "easy";

/** Saved favorite for one-tap fill */
export type MedicationTemplate = {
  id: string;
  name: string;
  time: string;
  dosage?: string;
  hrtMedKind?: HrtMedKind;
  createdAt: string;
};

/** How to expand a single add across days (legacy copy-on-add) */
export type RepeatMode = "once" | "week7" | "daily14" | "weekdays10";

export type MissedPolicy = "roll_next_day" | "preserve_interval";

export type RecurrenceSpec =
  | { kind: "every_n_days"; intervalDays: number }
  | { kind: "every_n_weeks"; intervalWeeks: number }
  | { kind: "daily" }
  | { kind: "weekdays" }
  | {
      kind: "monthly_nth_weekday";
      nth: 1 | 2 | 3 | 4 | -1;
      weekday: 0 | 1 | 2 | 3 | 4 | 5 | 6;
    };

export type RegimenReminder = {
  enabled: boolean;
  snoozeMinutes: number;
  maxSnoozes: number;
  missedPolicy: MissedPolicy;
};

export type Regimen = {
  id: string;
  name: string;
  time: string;
  dosage?: string;
  notes?: string;
  hrtMedKind?: HrtMedKind;
  anchorDate: string;
  recurrence: RecurrenceSpec;
  /** Occurrence calendar days the user removed explicitly */
  excludedDates: string[];
  reminder: RegimenReminder;
  promptLogAfterDose: boolean;
  createdAt: string;
};

export type HealthLogKind = "mood" | "energy" | "side_effect" | "measurement" | "note";

export type HealthLogEntry = {
  id: string;
  date: string;
  createdAt: string;
  kind: HealthLogKind;
  /** 1–5 for mood/energy */
  value?: number;
  /** Mood emoji glyph chosen in mood check-in (optional) */
  emoji?: string;
  /** Free text (side effect, note) */
  text?: string;
  /** e.g. "weight_kg", "sleep_h" */
  measurementKey?: string;
  measurementValue?: string;
  regimenId?: string;
  medId?: string;
};

export type SupplyItem = {
  id: string;
  name: string;
  unitsOnHand: number;
  unitsPerDose: number;
  reorderLeadDays: number;
  linkedRegimenId?: string;
  lastRestockDate?: string;
  createdAt: string;
};

export function defaultRegimenReminder(): RegimenReminder {
  return {
    enabled: true,
    snoozeMinutes: 10,
    maxSnoozes: 3,
    missedPolicy: "preserve_interval",
  };
}

export default function PharmacyTypesRouteStub() {
  return null;
}
