import type { BoardDaySnapshot } from "./boardDayCopy";

export type BoardPlanCopyStats = {
  nodesAdded: number;
  entriesAdded: number;
  targetsTouched: number;
};

export type BoardPlanCopyResult =
  | { ok: true; stats: BoardPlanCopyStats }
  | { ok: false; reason: "no_bridge" };

type Handler = (args: {
  fromDate: string;
  targetDates: string[];
  replaceTarget: boolean;
}) => BoardPlanCopyResult;

let handler: Handler | null = null;

/** Registered from Board tab — uses live canvas state + persist. */
export function setBoardPlanCopyHandler(h: Handler | null) {
  handler = h;
}

export function runBoardPlanCopy(args: {
  fromDate: string;
  targetDates: string[];
  replaceTarget: boolean;
}): BoardPlanCopyResult {
  if (!handler) return { ok: false, reason: "no_bridge" };
  return handler(args);
}

/** For tests / advanced callers */
export function getBoardPlanCopyHandler(): Handler | null {
  return handler;
}

export type { BoardDaySnapshot };
