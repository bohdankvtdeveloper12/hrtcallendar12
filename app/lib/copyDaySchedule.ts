import { addDaysIso } from "./scheduleHelpers";
import type { Medication } from "../store/pharmacyTypes";

export type CopyDayStrategy =
  | { type: "single"; targetDate: string }
  | { type: "daily_through"; endDate: string }
  | { type: "weekdays_through"; endDate: string; weekdays: number[] }
  | {
      type: "every_n_weeks";
      intervalWeeks: number;
      weekdays: number[];
      endDate: string;
    };

export type CopyDayScheduleOptions = {
  strategy: CopyDayStrategy;
  /** When true (default), the source day is never a paste target */
  excludeSource?: boolean;
  /** When true, removes existing one-off doses on each target day before pasting (keeps regimen rows) */
  replaceTargetDay?: boolean;
};

export type CopyDayScheduleResult = {
  targetDates: number;
  dosesAdded: number;
  dosesSkipped: number;
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function isValidYmd(s: string): boolean {
  if (!ISO.test(s.trim())) return false;
  const d = new Date(`${s.trim()}T12:00:00`);
  return !Number.isNaN(d.getTime());
}

function weekdaySun0(iso: string): number {
  return new Date(`${iso}T12:00:00`).getDay();
}

function firstWeekdayStrictlyAfter(
  sourceIso: string,
  weekday: number,
): string | null {
  let d = addDaysIso(sourceIso, 1);
  for (let guard = 0; guard < 4000; guard++) {
    if (weekdaySun0(d) === weekday) return d;
    d = addDaysIso(d, 1);
  }
  return null;
}

function datesDailyInclusive(start: string, end: string): string[] {
  if (end < start) return [];
  const out: string[] = [];
  let d = start;
  while (d <= end) {
    out.push(d);
    d = addDaysIso(d, 1);
  }
  return out;
}

function datesWeekdaysInRange(
  start: string,
  end: string,
  weekdays: Set<number>,
): string[] {
  if (weekdays.size === 0 || end < start) return [];
  const out: string[] = [];
  let d = start;
  while (d <= end) {
    if (weekdays.has(weekdaySun0(d))) out.push(d);
    d = addDaysIso(d, 1);
  }
  return out;
}

function datesEveryNWeeksOnWeekdays(
  sourceIso: string,
  intervalWeeks: number,
  weekdays: number[],
  endDate: string,
): string[] {
  const step = 7 * Math.max(1, intervalWeeks);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const w of weekdays) {
    let d = firstWeekdayStrictlyAfter(sourceIso, w);
    if (!d || d > endDate) continue;
    while (d <= endDate) {
      if (!seen.has(d)) {
        seen.add(d);
        out.push(d);
      }
      d = addDaysIso(d, step);
    }
  }
  out.sort((a, b) => a.localeCompare(b));
  return out;
}

/** Human-readable validation before applying copy (explains empty targets). */
export function validateCopyPlan(
  sourceDate: string,
  options: CopyDayScheduleOptions,
):
  | { ok: true; targetDates: string[] }
  | { ok: false; targetDates: string[]; message: string } {
  const s = options.strategy;
  const dayAfter = addDaysIso(sourceDate, 1);

  if (s.type === "single") {
    if (!isValidYmd(s.targetDate)) {
      return {
        ok: false,
        targetDates: [],
        message: "Choose a valid target date.",
      };
    }
    if (s.targetDate === sourceDate) {
      return {
        ok: false,
        targetDates: [],
        message: "Pick a day other than the one you are copying from.",
      };
    }
  }

  if (s.type === "daily_through" || s.type === "weekdays_through") {
    if (!isValidYmd(s.endDate)) {
      return {
        ok: false,
        targetDates: [],
        message: "Choose a valid end date.",
      };
    }
    if (s.endDate < dayAfter) {
      return {
        ok: false,
        targetDates: [],
        message:
          "End date must be the day after your source day or later (ranges never include the source day).",
      };
    }
  }

  if (s.type === "weekdays_through" && s.weekdays.length === 0) {
    return {
      ok: false,
      targetDates: [],
      message: "Turn on at least one weekday.",
    };
  }

  if (s.type === "every_n_weeks") {
    if (!isValidYmd(s.endDate)) {
      return {
        ok: false,
        targetDates: [],
        message: "Choose a valid end date.",
      };
    }
    if (s.weekdays.length === 0) {
      return {
        ok: false,
        targetDates: [],
        message: "Turn on at least one weekday.",
      };
    }
    if (s.endDate < dayAfter) {
      return {
        ok: false,
        targetDates: [],
        message: "End date is too early — move it forward.",
      };
    }
  }

  const targetDates = expandCopyTargetDates(sourceDate, options);
  if (targetDates.length === 0) {
    return {
      ok: false,
      targetDates: [],
      message:
        "No calendar days match — try a wider date range or different weekdays.",
    };
  }
  return { ok: true, targetDates };
}

/**
 * Dates that will receive pasted copies (sorted, unique). Does not include `sourceDate` when `excludeSource` is true.
 */
export function expandCopyTargetDates(
  sourceDate: string,
  options: CopyDayScheduleOptions,
): string[] {
  const excludeSource = options.excludeSource !== false;
  const { strategy: s } = options;

  if (s.type === "single") {
    if (!isValidYmd(s.targetDate)) return [];
    if (excludeSource && s.targetDate === sourceDate) return [];
    return [s.targetDate];
  }

  const start = addDaysIso(sourceDate, 1);

  if (s.type === "daily_through") {
    if (!isValidYmd(s.endDate)) return [];
    return datesDailyInclusive(start, s.endDate);
  }

  if (s.type === "weekdays_through") {
    if (!isValidYmd(s.endDate) || s.weekdays.length === 0) return [];
    const set = new Set(s.weekdays);
    return datesWeekdaysInRange(start, s.endDate, set);
  }

  if (s.type === "every_n_weeks") {
    if (!isValidYmd(s.endDate) || s.weekdays.length === 0) return [];
    return datesEveryNWeeksOnWeekdays(
      sourceDate,
      s.intervalWeeks,
      s.weekdays,
      s.endDate,
    );
  }

  return [];
}

export function cloneMedicationForDayCopy(
  m: Medication,
  idSuffix: string,
): Medication {
  const t = Date.now();
  return {
    id: `med-${t}-${idSuffix}-${Math.random().toString(36).slice(2, 10)}`,
    name: m.name,
    time: m.time,
    taken: false,
    dosage: m.dosage,
    notes: m.notes,
    ...(m.hrtMedKind ? { hrtMedKind: m.hrtMedKind } : {}),
    createdAt: new Date().toISOString(),
  };
}
