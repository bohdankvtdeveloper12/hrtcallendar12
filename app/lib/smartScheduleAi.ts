import type {
  QuickEntry,
  QuickLink,
  QuickNode,
} from "../../lib/quickBoardStore";
import type { Medication } from "../store/pharmacyTypes";
import { buildNodeLinkScheduleNarrative } from "./nodeLinkScheduleAi";
import type { TodayScheduleInsight, TodayScheduleSlot } from "./todaySchedule";
import { formatScheduleSummaryLine } from "./todaySchedule";

/** Minimal card above the timeline — timeline rows are the single schedule list (no duplicate agenda). */
export type SmartScheduleBlock = {
  headline: string;
  subline?: string;
  /** Optional one-line note (kept short; often empty). */
  closingComment: string;
  /**
   * When set, the headline is describing this clock minute (same as schedule insight’s “next”).
   * The timeline uses this to avoid printing the time twice on top and in the first row.
   */
  headlineAnchorMinutes: number | null;
};

function shortClosing(input: {
  isViewingToday: boolean;
  pending: number;
  overdueCount: number;
  streakDays: number;
  medTotal: number;
  totalLinks: number;
  latestEnergy?: number;
  /** When set, the timeline already lists board chains in that order. */
  timelineHasBoardRoutines: boolean;
}): string {
  if (input.pending === 0 && input.medTotal > 0) {
    return input.streakDays >= 5 ? `${input.streakDays}-day streak.` : "";
  }
  if (
    input.isViewingToday &&
    input.latestEnergy != null &&
    input.latestEnergy <= 2 &&
    input.pending > 0
  ) {
    return "Low energy — one step at a time.";
  }
  if (input.overdueCount > 0) {
    return "Catch up when you can.";
  }
  if (
    input.totalLinks > 0 &&
    input.pending > 0 &&
    !input.timelineHasBoardRoutines
  ) {
    return "Routines in Plan follow your links — match them here as you can.";
  }
  return "";
}

export function buildSmartScheduleBlock(input: {
  slots: TodayScheduleSlot[];
  insight: TodayScheduleInsight;
  nodes: QuickNode[];
  links: QuickLink[];
  entries: QuickEntry[];
  dayIso: string;
  isViewingToday: boolean;
  latestMood?: number;
  latestEnergy?: number;
  medTotal: number;
  medTaken: number;
  streakDays: number;
  meds?: Medication[];
}): SmartScheduleBlock {
  const narrative = buildNodeLinkScheduleNarrative({
    nodes: input.nodes,
    links: input.links,
    entries: input.entries,
    dayIso: input.dayIso,
  });

  const hasTimelineRows = input.slots.length > 0;
  const timelineLine = formatScheduleSummaryLine(input.insight)?.trim() || null;
  const pending = input.medTotal - input.medTaken;
  const overdue = input.slots.filter(
    (s) => s.overdue && s.source === "med" && !s.done,
  );

  let headlineAnchorMinutes: number | null = null;
  let headline: string;
  if (overdue.length > 0) {
    const first = overdue[0]!.title.trim() || "Dose";
    headline =
      overdue.length > 1
        ? `Overdue: ${first} (+${overdue.length - 1})`
        : `Overdue: ${first}`;
  } else if (hasTimelineRows) {
    /**
     * Today tab embeds the full timeline — still surface “next / count” so the smart strip
     * is not an empty gap (rows already carry titles; this line is summary-only).
     */
    const next = timelineLine?.trim();
    if (next) {
      headlineAnchorMinutes = input.insight.nextMinutes;
    }
    headline =
      next ||
      `${input.slots.length} item${input.slots.length === 1 ? "" : "s"} on your schedule`;
  } else if (timelineLine) {
    headlineAnchorMinutes = input.insight.nextMinutes;
    headline = timelineLine;
  } else if (input.medTotal > 0) {
    headline = `${input.medTaken}/${input.medTotal} doses`;
  } else if (narrative.totalNodes > 0) {
    headline = narrative.summary;
  } else {
    headline = "Nothing scheduled";
  }

  /** Link counts in empty states only (timeline rows carry chain copy). */
  let subline: string | undefined;
  if (!hasTimelineRows && narrative.totalLinks > 0) {
    if (!headline.includes(String(narrative.totalLinks))) {
      subline = `${narrative.totalLinks} link${narrative.totalLinks === 1 ? "" : "s"}`;
    }
  }

  const timelineHasBoardRoutines = input.slots.some(
    (s) => s.source === "board" && s.boardClusterSize && s.boardClusterSize >= 2,
  );
  const closingComment = shortClosing({
    isViewingToday: input.isViewingToday,
    pending,
    overdueCount: overdue.length,
    streakDays: input.streakDays,
    medTotal: input.medTotal,
    totalLinks: narrative.totalLinks,
    latestEnergy: input.latestEnergy,
    timelineHasBoardRoutines,
  });

  return { headline, subline, closingComment, headlineAnchorMinutes };
}
