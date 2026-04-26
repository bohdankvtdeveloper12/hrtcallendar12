import { addDaysIso } from "./scheduleHelpers";
import type { RecurrenceSpec } from "../store/pharmacyTypes";

function isoCompare(a: string, b: string): number {
  return a.localeCompare(b);
}

function maxIso(a: string, b: string): string {
  return isoCompare(a, b) >= 0 ? a : b;
}

/** Nth weekday in month: nth 1–4 = first..fourth, -1 = last. weekday: 0 Sun .. 6 Sat */
function nthWeekdayInMonth(
  year: number,
  monthIndex: number,
  nth: 1 | 2 | 3 | 4 | -1,
  weekday: number,
): string | null {
  if (nth === -1) {
    const last = new Date(year, monthIndex + 1, 0, 12, 0, 0, 0);
    let d = last.getDate();
    while (d > 0) {
      const cur = new Date(year, monthIndex, d, 12, 0, 0, 0);
      if (cur.getDay() === weekday) {
        return cur.toISOString().split("T")[0];
      }
      d -= 1;
    }
    return null;
  }
  let found = 0;
  for (let dom = 1; dom <= 31; dom += 1) {
    const cur = new Date(year, monthIndex, dom, 12, 0, 0, 0);
    if (cur.getMonth() !== monthIndex) break;
    if (cur.getDay() === weekday) {
      found += 1;
      if (found === nth) {
        return cur.toISOString().split("T")[0];
      }
    }
  }
  return null;
}

function eachMonthBetween(fromIso: string, toIso: string): { y: number; m: number }[] {
  const a = new Date(`${fromIso}T12:00:00`);
  const b = new Date(`${toIso}T12:00:00`);
  const out: { y: number; m: number }[] = [];
  const cur = new Date(a.getFullYear(), a.getMonth(), 1, 12, 0, 0, 0);
  const end = new Date(b.getFullYear(), b.getMonth(), 1, 12, 0, 0, 0);
  while (cur <= end) {
    out.push({ y: cur.getFullYear(), m: cur.getMonth() });
    cur.setMonth(cur.getMonth() + 1);
  }
  return out;
}

/**
 * All calendar dates in [fromIso, toIso] where this regimen fires.
 * Anchor is the first (or reference) occurrence date in local calendar terms.
 */
export function listOccurrenceDates(
  spec: RecurrenceSpec,
  anchorIso: string,
  fromIso: string,
  toIso: string,
): string[] {
  const from = maxIso(fromIso, anchorIso);
  if (isoCompare(from, toIso) > 0) return [];

  if (spec.kind === "daily") {
    const out: string[] = [];
    let cur = from;
    while (isoCompare(cur, toIso) <= 0) {
      out.push(cur);
      cur = addDaysIso(cur, 1);
    }
    return out;
  }

  if (spec.kind === "weekdays") {
    const out: string[] = [];
    let cur = from;
    while (isoCompare(cur, toIso) <= 0) {
      const wd = new Date(`${cur}T12:00:00`).getDay();
      if (wd !== 0 && wd !== 6) out.push(cur);
      cur = addDaysIso(cur, 1);
    }
    return out;
  }

  if (spec.kind === "every_n_days") {
    const n = Math.max(1, spec.intervalDays);
    const out: string[] = [];
    let cur = anchorIso;
    let guard = 0;
    while (isoCompare(cur, from) < 0 && guard < 2000) {
      cur = addDaysIso(cur, n);
      guard += 1;
    }
    guard = 0;
    while (isoCompare(cur, toIso) <= 0 && guard < 2000) {
      if (isoCompare(cur, from) >= 0) out.push(cur);
      cur = addDaysIso(cur, n);
      guard += 1;
    }
    return out;
  }

  if (spec.kind === "every_n_weeks") {
    const step = Math.max(1, spec.intervalWeeks) * 7;
    const out: string[] = [];
    let cur = anchorIso;
    let guard = 0;
    while (isoCompare(cur, from) < 0 && guard < 500) {
      cur = addDaysIso(cur, step);
      guard += 1;
    }
    guard = 0;
    while (isoCompare(cur, toIso) <= 0 && guard < 500) {
      if (isoCompare(cur, from) >= 0) out.push(cur);
      cur = addDaysIso(cur, step);
      guard += 1;
    }
    return out;
  }

  if (spec.kind === "monthly_nth_weekday") {
    const out: string[] = [];
    const months = eachMonthBetween(fromIso, toIso);
    const lower = maxIso(from, anchorIso);
    for (const { y, m } of months) {
      const iso = nthWeekdayInMonth(y, m, spec.nth, spec.weekday);
      if (!iso) continue;
      if (isoCompare(iso, lower) >= 0 && isoCompare(iso, toIso) <= 0) {
        out.push(iso);
      }
    }
    return [...new Set(out)].sort(isoCompare);
  }

  return [];
}

export default function RecurrenceRouteStub() {
  return null;
}
