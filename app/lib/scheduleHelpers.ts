import type { HrtMedKind } from "../../lib/hrtMedKind";
import type { Medication, RepeatMode } from "../store/pharmacyTypes";
import { formatYmdLocal } from "./boardDateYmd";

/** Local calendar add — avoids UTC `toISOString()` off-by-one in many timezones. */
export function addDaysIso(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return formatYmdLocal(d);
}

export function datesForRepeat(startIso: string, mode: RepeatMode): string[] {
  if (mode === "once") return [startIso];

  if (mode === "week7") {
    return Array.from({ length: 7 }, (_, i) => addDaysIso(startIso, i));
  }

  if (mode === "daily14") {
    return Array.from({ length: 14 }, (_, i) => addDaysIso(startIso, i));
  }

  if (mode === "weekdays10") {
    const dates: string[] = [];
    const cur = new Date(`${startIso}T12:00:00`);
    let guard = 0;
    while (dates.length < 10 && guard < 90) {
      const wd = cur.getDay();
      if (wd !== 0 && wd !== 6) {
        dates.push(formatYmdLocal(cur));
      }
      cur.setDate(cur.getDate() + 1);
      guard += 1;
    }
    return dates;
  }

  return [startIso];
}

export function isDuplicateSlot(
  list: Medication[],
  name: string,
  time: string,
): boolean {
  const n = name.trim().toLowerCase();
  const t = time.trim();
  if (!t) {
    return list.some(
      (m) => m.name.trim().toLowerCase() === n && !m.time.trim(),
    );
  }
  return list.some(
    (m) => m.name.trim().toLowerCase() === n && m.time.trim() === t,
  );
}

export function createMedication(
  name: string,
  time: string,
  dosage?: string,
  opts?: { hrtMedKind?: HrtMedKind },
): Medication {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    name: name.trim(),
    time: time.trim(),
    taken: false,
    dosage: dosage?.trim() || undefined,
    ...(opts?.hrtMedKind ? { hrtMedKind: opts.hrtMedKind } : {}),
    createdAt: new Date().toISOString(),
  };
}

/** Next untaken dose by clock time for a day list */
export function nextPendingDose(meds: Medication[]): Medication | null {
  const pending = meds.filter((m) => !m.taken);
  if (pending.length === 0) return null;
  const parse = (t: string) => {
    const m = t.trim().match(/^(\d{1,2}):(\d{2})/);
    if (!m) return 9999;
    return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  };
  return [...pending].sort((a, b) => parse(a.time) - parse(b.time))[0];
}

export default function ScheduleHelpersRouteStub() {
  return null;
}
