/** Local calendar date as `yyyy-mm-dd` (no UTC shift). */
export function formatYmdLocal(d: Date): string {
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${mo}-${day}`;
}

/** Parse `yyyy-mm-dd` at local noon to avoid DST edge cases. */
export function parseYmdToLocalNoon(ymd: string): Date {
  const m = ymd.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return new Date();
  const y = Number.parseInt(m[1], 10);
  const mo = Number.parseInt(m[2], 10) - 1;
  const day = Number.parseInt(m[3], 10);
  const dt = new Date(y, mo, day, 12, 0, 0, 0);
  return Number.isNaN(dt.getTime()) ? new Date() : dt;
}

export function formatBoardDateReadable(ymd: string): string {
  const d = parseYmdToLocalNoon(ymd);
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
