import type {
  HealthLogEntry,
  Medication,
  Regimen,
} from "@/app/store/pharmacyTypes";
import { listOccurrenceDates } from "@/app/lib/recurrence";

export function weeklyAdherence(data: Record<string, Medication[]>) {
  const days: string[] = [];
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().split("T")[0]);
  }
  let scheduled = 0;
  let done = 0;
  for (const iso of days) {
    const meds = data[iso] || [];
    scheduled += meds.length;
    done += meds.filter((m) => m.taken).length;
  }
  return {
    scheduled,
    done,
    pct: scheduled === 0 ? 0 : Math.round((done / scheduled) * 100),
  };
}

/** Days in a row (from today backward) where every dose that day is taken. */
export function completionStreak(data: Record<string, Medication[]>) {
  let streak = 0;
  for (let i = 0; i < 120; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const iso = d.toISOString().split("T")[0];
    const meds = data[iso] || [];
    if (meds.length === 0) {
      if (i === 0) continue;
      break;
    }
    if (meds.every((m) => m.taken)) streak += 1;
    else break;
  }
  return streak;
}

export function totalLifetimeDoses(data: Record<string, Medication[]>) {
  let n = 0;
  for (const k of Object.keys(data)) {
    n += data[k]?.length ?? 0;
  }
  return n;
}

export function totalTaken(data: Record<string, Medication[]>) {
  let n = 0;
  for (const k of Object.keys(data)) {
    n += (data[k] || []).filter((m) => m.taken).length;
  }
  return n;
}

export type IntervalRegimenStat = {
  regimenId: string;
  name: string;
  expected: number;
  taken: number;
  pct: number;
};

/** Rolling window: expected occurrences vs taken rows for each regimen. */
export function intervalRegimenSummary(
  regimens: Regimen[],
  data: Record<string, Medication[]>,
  windowDays = 90,
): IntervalRegimenStat[] {
  const end = new Date().toISOString().split("T")[0];
  const startD = new Date();
  startD.setDate(startD.getDate() - windowDays);
  const start = startD.toISOString().split("T")[0];

  return regimens.map((r) => {
    const dates = listOccurrenceDates(
      r.recurrence,
      r.anchorDate,
      start,
      end,
    ).filter((d) => !r.excludedDates.includes(d));
    const expected = dates.length;
    let taken = 0;
    for (const d of dates) {
      const med = (data[d] ?? []).find(
        (m) => m.regimenId === r.id && m.occurrenceDate === d,
      );
      if (med?.taken) taken += 1;
    }
    const pct = expected === 0 ? 0 : Math.round((taken / expected) * 100);
    return {
      regimenId: r.id,
      name: r.name.trim() || "Regimen",
      expected,
      taken,
      pct,
    };
  });
}

/** Plain-text export for lab-related measurements and notes (local copy / print). */
export function formatLabsExportText(
  healthLogs: HealthLogEntry[],
  fromIso: string,
  toIso: string,
): string {
  const lines = healthLogs
    .filter((l) => l.date >= fromIso && l.date <= toIso)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  const parts: string[] = [
    `Health log export (${fromIso} … ${toIso})`,
    "Not medical advice — for your records only.",
    "",
  ];
  for (const l of lines) {
    const head = `${l.date} · ${l.kind}`;
    const body =
      l.value != null
        ? `value ${l.value}/5`
        : l.measurementKey
          ? `${l.measurementKey}: ${l.measurementValue ?? ""}`
          : l.text?.trim() ?? "";
    parts.push(body ? `${head} — ${body}` : head);
  }
  if (lines.length === 0) parts.push("(no entries in this range)");
  return parts.join("\n");
}

export default function InsightsRouteStub() {
  return null;
}
