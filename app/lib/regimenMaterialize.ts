import type { Medication, Regimen } from "../store/pharmacyTypes";
import { listOccurrenceDates } from "./recurrence";

export const MATERIALIZE_PAST_DAYS = 30;
export const MATERIALIZE_FUTURE_DAYS = 120;

export function materializationWindow(centerIso: string): {
  start: string;
  end: string;
} {
  const c = new Date(`${centerIso}T12:00:00`);
  const start = new Date(c);
  start.setDate(start.getDate() - MATERIALIZE_PAST_DAYS);
  const end = new Date(c);
  end.setDate(end.getDate() + MATERIALIZE_FUTURE_DAYS);
  return {
    start: start.toISOString().split("T")[0],
    end: end.toISOString().split("T")[0],
  };
}

export function stableRegimenMedId(regimenId: string, occurrenceDate: string): string {
  return `reg-${regimenId}-${occurrenceDate}`;
}

export function medFromRegimen(reg: Regimen, occurrenceDate: string): Medication {
  return {
    id: stableRegimenMedId(reg.id, occurrenceDate),
    name: reg.name.trim(),
    time: reg.time.trim(),
    taken: false,
    dosage: reg.dosage?.trim() || undefined,
    notes: reg.notes?.trim() || undefined,
    ...(reg.hrtMedKind ? { hrtMedKind: reg.hrtMedKind } : {}),
    createdAt: new Date().toISOString(),
    regimenId: reg.id,
    occurrenceDate,
  };
}

/**
 * Ensures each regimen has Medication rows for all occurrences in the window,
 * prunes removed occurrences, and refreshes display fields from the Regimen
 * while preserving `taken` and user overrides where appropriate.
 */
export function mergeRegimenOccurrences(
  regimens: Regimen[],
  data: Record<string, Medication[]>,
  windowStart: string,
  windowEnd: string,
): Record<string, Medication[]> {
  if (!regimens.length) return data;

  let next: Record<string, Medication[]> = {};
  for (const [day, list] of Object.entries(data)) {
    next[day] = [...list];
  }

  for (const reg of regimens) {
    const rawDates = listOccurrenceDates(
      reg.recurrence,
      reg.anchorDate,
      windowStart,
      windowEnd,
    );
    const keep = new Set(
      rawDates.filter((d) => !reg.excludedDates.includes(d)),
    );

    for (const day of Object.keys(next)) {
      const list = next[day] ?? [];
      next[day] = list.filter((m) => {
        if (m.regimenId !== reg.id) return true;
        const occ = m.occurrenceDate ?? day;
        return keep.has(occ);
      });
    }

    for (const d of keep) {
      const list = [...(next[d] ?? [])];
      const idx = list.findIndex(
        (m) => m.regimenId === reg.id && m.occurrenceDate === d,
      );
      if (idx >= 0) {
        const prev = list[idx]!;
        const merged: Medication = {
          ...prev,
          id: stableRegimenMedId(reg.id, d),
          name: reg.name.trim(),
          time: reg.time.trim(),
          dosage: reg.dosage?.trim() || undefined,
          notes: reg.notes?.trim() || undefined,
          regimenId: reg.id,
          occurrenceDate: d,
        };
        if (reg.hrtMedKind) merged.hrtMedKind = reg.hrtMedKind;
        else delete merged.hrtMedKind;
        list[idx] = merged;
        next[d] = list;
      } else {
        next[d] = [...list, medFromRegimen(reg, d)];
      }
    }
  }

  return next;
}
