import type { QuickEntry } from "./quickBoardStore";

/** Per-day signals for the date strip and hero copy */
export type DayActivity = {
  board: boolean;
  planner: boolean;
  meds: boolean;
};

export function buildDayActivityMap(
  entries: QuickEntry[],
  nodeCountByDate: Record<string, number>,
  medsByDate: Record<string, { length?: number } | undefined>,
): Record<string, DayActivity> {
  const out: Record<string, DayActivity> = {};

  const touch = (date: string, patch: Partial<DayActivity>) => {
    const cur = out[date] ?? {
      board: false,
      planner: false,
      meds: false,
    };
    out[date] = { ...cur, ...patch };
  };

  for (const [d, n] of Object.entries(nodeCountByDate)) {
    if (n > 0) touch(d, { board: true });
  }
  for (const e of entries) {
    if (e.date) touch(e.date, { planner: true });
  }
  for (const [d, list] of Object.entries(medsByDate)) {
    if (list && (list.length ?? 0) > 0) touch(d, { meds: true });
  }

  return out;
}

export function activityIntensity(a: DayActivity | undefined): number {
  if (!a) return 0;
  return (a.board ? 1 : 0) + (a.planner ? 1 : 0) + (a.meds ? 1 : 0);
}
