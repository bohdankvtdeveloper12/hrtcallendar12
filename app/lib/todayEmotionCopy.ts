/**
 * Rule-based “emotion intelligence” copy for the Today hero (no ML).
 */

export function buildHeroSecondaryLine(p: {
  selectedDate: string;
  medTotal: number;
  medTaken: number;
  hasListItems: boolean;
  scheduleSlotCount?: number;
  nextScheduleLabel?: string | null;
  latestMood?: number;
  latestEnergy?: number;
}): string {
  const today = new Date().toISOString().slice(0, 10);
  const viewingToday = p.selectedDate === today;
  const pending = p.medTotal - p.medTaken;

  if (viewingToday && p.latestEnergy != null && p.latestEnergy <= 2 && pending > 0) {
    return "Energy is low — go gently. One small step on your list counts.";
  }
  if (viewingToday && p.latestMood != null && p.latestMood <= 2 && pending > 0) {
    return "Rough moment — your rhythm still matters. Next dose is enough for now.";
  }
  if (p.medTotal > 0 && p.medTaken === p.medTotal) {
    return "All doses logged for this day — nice rhythm.";
  }
  if (viewingToday && p.latestEnergy != null && p.latestEnergy >= 4 && pending === 0) {
    return "You’re in sync today. Rest is part of the plan, too.";
  }

  if (p.nextScheduleLabel && (p.scheduleSlotCount ?? 0) > 0) {
    return p.nextScheduleLabel;
  }
  if (p.medTotal > 0 && p.medTaken < p.medTotal) {
    return `${p.medTaken}/${p.medTotal} doses`;
  }
  if (p.medTotal > 0 && p.medTaken === p.medTotal) {
    return `${p.medTotal}/${p.medTotal}`;
  }
  if (p.hasListItems || (p.scheduleSlotCount ?? 0) > 0) {
    return "";
  }
  return "";
}
