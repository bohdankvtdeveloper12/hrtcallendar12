import type { QuickNode, TimeFlexBand } from "../../lib/quickBoardStore";

/** Sort key inside the day for a time bubble (exact clock or middle of a flex window). */
export function timeFlexBandSortMinutes(band: TimeFlexBand): number {
  switch (band) {
    case "morning":
      return 9 * 60 + 30;
    case "midday":
      return 12 * 60 + 30;
    case "afternoon":
      return 15 * 60 + 30;
    case "evening":
      return 18 * 60 + 30;
    case "night":
      return 21 * 60 + 30;
    default:
      return 12 * 60;
  }
}

export function timeFlexBandDisplayLabel(band: TimeFlexBand): string {
  switch (band) {
    case "morning":
      return "Morning";
    case "midday":
      return "Midday";
    case "afternoon":
      return "Afternoon";
    case "evening":
      return "Evening";
    case "night":
      return "Night";
    default:
      return "Window";
  }
}

function parseClockToMinutes(raw: string | undefined): number | null {
  if (!raw) return null;
  const m = raw.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const h = Math.min(23, Math.max(0, parseInt(m[1], 10)));
  const min = Math.min(59, Math.max(0, parseInt(m[2], 10)));
  return h * 60 + min;
}

function isBoardTimeAnchorNode(node: QuickNode): boolean {
  return node.iconType === "time";
}

/** One comparable minute for ordering (exact HH:MM wins over flex when both absent flex fills gap). */
export function resolveBoardTimeSortMinute(node: QuickNode): number | null {
  if (!isBoardTimeAnchorNode(node)) return null;
  const fixed = parseClockToMinutes(node.timeOfDay);
  if (fixed != null) return fixed;
  if (node.timeFlexBand) return timeFlexBandSortMinutes(node.timeFlexBand);
  return null;
}

/**
 * Clock sort key for narrative / pack ordering: time bubbles plus hair “When” slot
 * carrying a clock or daypart (does not change pharmacy dose matching rules).
 */
export function resolveScheduleAnchorSortMinute(node: QuickNode): number | null {
  const t = resolveBoardTimeSortMinute(node);
  if (t != null) return t;
  if (
    node.iconType === "hair" &&
    node.hairPhase === "slot" &&
    (node.timeOfDay?.trim() || node.timeFlexBand)
  ) {
    const fixed = parseClockToMinutes(node.timeOfDay);
    if (fixed != null) return fixed;
    if (node.timeFlexBand) return timeFlexBandSortMinutes(node.timeFlexBand);
  }
  return null;
}

export function timeNodePrimaryLabel(node: QuickNode): string {
  if (node.iconType !== "time") return "";
  const t = node.timeOfDay?.trim();
  if (t) return t;
  if (node.timeFlexBand) return timeFlexBandDisplayLabel(node.timeFlexBand);
  return "Time";
}
