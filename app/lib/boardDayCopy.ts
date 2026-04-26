import {
  loadQuickBoard,
  saveQuickBoard,
  type QuickBoardPayload,
  type QuickEntry,
  type QuickNode,
} from "../../lib/quickBoardStore";
import { ApiSessionExpiredError, putRemoteBoard } from "./boardApi";
import { buildLinksByDate } from "./boardLinks";
import { LINK_SLOT_PX } from "./boardLinks";

export type BoardDaySnapshot = {
  nodesByDate: Record<string, QuickNode[]>;
  entries: QuickEntry[];
  boardViewportByDate: Record<string, { w: number; h: number }>;
};

function newId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Clone Plan board nodes (positions preserved), journal rows for that day, and viewport
 * onto each target calendar day. Links are recomputed on save from geometry (same as Board tab).
 */
export function applyBoardDayCopy(
  snap: BoardDaySnapshot,
  fromDate: string,
  targetDates: string[],
  opts: { replaceTarget: boolean },
): BoardDaySnapshot & {
  stats: {
    nodesAdded: number;
    entriesAdded: number;
    targetsTouched: number;
  };
} {
  const sourceNodes = snap.nodesByDate[fromDate] ?? [];
  const sourceEntries = snap.entries.filter((e) => e.date === fromDate);

  if (targetDates.length === 0) {
    return {
      ...snap,
      stats: { nodesAdded: 0, entriesAdded: 0, targetsTouched: 0 },
    };
  }

  if (sourceNodes.length === 0 && sourceEntries.length === 0) {
    return {
      ...snap,
      stats: { nodesAdded: 0, entriesAdded: 0, targetsTouched: 0 },
    };
  }

  let nodesByDate: Record<string, QuickNode[]> = { ...snap.nodesByDate };
  let entries: QuickEntry[] = [...snap.entries];
  let boardViewportByDate: Record<string, { w: number; h: number }> = {
    ...snap.boardViewportByDate,
  };

  const vpFrom = snap.boardViewportByDate[fromDate];
  if (vpFrom) {
    for (const t of targetDates) {
      boardViewportByDate = {
        ...boardViewportByDate,
        [t]: { ...vpFrom },
      };
    }
  }

  if (opts.replaceTarget) {
    const tset = new Set(targetDates);
    entries = entries.filter((e) => !tset.has(e.date));
  }

  let nodesAdded = 0;
  let entriesAdded = 0;

  for (const targetDate of targetDates) {
    const idMap = new Map<string, string>();
    for (const n of sourceNodes) {
      idMap.set(n.id, newId("node"));
    }

    const clonedNodes: QuickNode[] = sourceNodes.map((n) => ({
      ...n,
      id: idMap.get(n.id)!,
    }));

    const existing = nodesByDate[targetDate] ?? [];
    if (opts.replaceTarget) {
      nodesByDate = { ...nodesByDate, [targetDate]: clonedNodes };
    } else {
      nodesByDate = {
        ...nodesByDate,
        [targetDate]: [...existing, ...clonedNodes],
      };
    }
    nodesAdded += clonedNodes.length;

    for (const se of sourceEntries) {
      const mapped =
        se.boardNodeId && idMap.has(se.boardNodeId)
          ? idMap.get(se.boardNodeId)!
          : undefined;
      entries.push({
        ...se,
        id: newId("entry"),
        date: targetDate,
        boardNodeId: mapped,
        createdAt: new Date().toISOString(),
      });
      entriesAdded += 1;
    }
  }

  return {
    nodesByDate,
    entries,
    boardViewportByDate,
    stats: {
      nodesAdded,
      entriesAdded,
      targetsTouched: targetDates.length,
    },
  };
}

export function snapshotToPayload(snap: BoardDaySnapshot): QuickBoardPayload {
  const linksByDate = buildLinksByDate(
    snap.nodesByDate,
    LINK_SLOT_PX,
    snap.boardViewportByDate,
  );
  return {
    nodes: [],
    nodesByDate: snap.nodesByDate,
    linksByDate,
    entries: snap.entries,
    boardViewportByDate: snap.boardViewportByDate,
  };
}

/** When Board tab is not mounted, merge into AsyncStorage (+ optional cloud). */
export async function persistBoardDayCopyThroughStorage(
  storageKey: string,
  token: string | null,
  fromDate: string,
  targetDates: string[],
  replaceTarget: boolean,
  onSessionExpired: () => void,
): Promise<{ nodesAdded: number; entriesAdded: number }> {
  const local = await loadQuickBoard(storageKey);
  const snap: BoardDaySnapshot = {
    nodesByDate: local.nodesByDate ?? {},
    entries: local.entries ?? [],
    boardViewportByDate: local.boardViewportByDate ?? {},
  };
  const out = applyBoardDayCopy(snap, fromDate, targetDates, {
    replaceTarget,
  });
  const payload = snapshotToPayload({
    nodesByDate: out.nodesByDate,
    entries: out.entries,
    boardViewportByDate: out.boardViewportByDate,
  });
  await saveQuickBoard(payload, storageKey);
  if (token) {
    try {
      await putRemoteBoard(token, payload, { baseUpdatedAt: null });
    } catch (e) {
      if (e instanceof ApiSessionExpiredError) onSessionExpired();
    }
  }
  return {
    nodesAdded: out.stats.nodesAdded,
    entriesAdded: out.stats.entriesAdded,
  };
}
