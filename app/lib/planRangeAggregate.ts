import { addDaysIso } from "./scheduleHelpers";
import type { Medication } from "../store/pharmacyTypes";

/** Inclusive local calendar dates from `start` through `end` (YYYY-MM-DD). */
export function enumerateDatesInclusive(start: string, end: string): string[] {
  if (end < start) return [];
  const out: string[] = [];
  let d = start;
  while (d <= end) {
    out.push(d);
    d = addDaysIso(d, 1);
  }
  return out;
}

/** `dayCount` days starting at `startIso` (inclusive). */
export function datesStartingFrom(startIso: string, dayCount: number): string[] {
  if (dayCount < 1) return [];
  const end = addDaysIso(startIso, dayCount - 1);
  return enumerateDatesInclusive(startIso, end);
}

export type MedAggregateRow = {
  name: string;
  dosage?: string;
  count: number;
};

export type PharmacyRangeSummary = {
  rows: MedAggregateRow[];
  totalDoses: number;
  daysInRange: number;
  daysWithDoses: number;
};

/**
 * Sums scheduled dose rows across the given dates (same storage as Plan / Today).
 * Regimen materialized rows are included when present in `data`.
 */
export function aggregateMedicationsForDates(
  data: Record<string, Medication[]>,
  dates: string[],
): PharmacyRangeSummary {
  const map = new Map<
    string,
    { name: string; dosage?: string; count: number }
  >();
  let daysWithDoses = 0;

  for (const iso of dates) {
    const list = data[iso];
    if (!list?.length) continue;
    daysWithDoses += 1;
    for (const m of list) {
      const dosage = m.dosage?.trim() || undefined;
      const key = `${m.name.trim().toLowerCase()}\u0000${dosage ?? ""}`;
      const cur = map.get(key) ?? {
        name: m.name.trim(),
        dosage,
        count: 0,
      };
      cur.count += 1;
      map.set(key, cur);
    }
  }

  const rows = [...map.values()].sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name),
  );
  const totalDoses = rows.reduce((s, r) => s + r.count, 0);

  return {
    rows,
    totalDoses,
    daysInRange: dates.length,
    daysWithDoses,
  };
}
