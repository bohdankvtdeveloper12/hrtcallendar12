import {
  dedupeQuickNodesById,
  type QuickLink,
  type QuickNode,
} from "./quickBoardStore";
import { computeBoardLinks, linkCanvasSizeForNodes } from "../app/lib/boardLinks";

export const MAX_PLAN_SUB_BOARDS = 3;

/**
 * Merged per-day list for Today, schedule, and legacy `nodesByDate` on the wire.
 * Node ids are expected unique across all sub-boards in a day.
 */
export function flattenNodesByDateFromBoards(
  boardsByDate: Record<string, QuickNode[][]>,
): Record<string, QuickNode[]> {
  const out: Record<string, QuickNode[]> = {};
  for (const [d, list] of Object.entries(boardsByDate)) {
    if (!list?.length) {
      out[d] = [];
      continue;
    }
    const acc: QuickNode[] = [];
    for (const sub of list) {
      for (const n of sub) {
        acc.push(n);
      }
    }
    out[d] = dedupeQuickNodesById(acc);
  }
  return out;
}

/**
 * O(days × subs) count — no per-node array allocation; for UI maps (e.g. activity
 * strip) so large `boardsByDate` payloads do not re-flatten the whole world each render.
 */
export function nodeCountByDateFromBoards(
  boardsByDate: Record<string, QuickNode[][]>,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [d, day] of Object.entries(boardsByDate)) {
    if (!day?.length) {
      out[d] = 0;
      continue;
    }
    let c = 0;
    for (const sub of day) {
      c += sub.length;
    }
    out[d] = c;
  }
  return out;
}

/** Flatten one day’s sub-boards (deduped) without building a multi-day map. */
export function flattenDaySubBoardsToNodes(
  day: QuickNode[][] | undefined,
): QuickNode[] {
  if (!day?.length) return [];
  const acc: QuickNode[] = [];
  for (const sub of day) {
    for (const n of sub) {
      acc.push(n);
    }
  }
  return dedupeQuickNodesById(acc);
}

export function normalizeDayBoards(
  list: QuickNode[] | null | undefined,
): QuickNode[][] {
  const clean = dedupeQuickNodesById(list ?? []);
  if (!clean.length) {
    return [[]];
  }
  return [clean];
}

/**
 * Truncate / pad a day to at most `MAX_PLAN_SUB_BOARDS` boards.
 */
export function clampDayBoards(
  day: QuickNode[][] | undefined | null,
): QuickNode[][] {
  if (!day?.length) {
    return [[]];
  }
  const out = day
    .slice(0, MAX_PLAN_SUB_BOARDS)
    .map((b) => dedupeQuickNodesById(b));
  if (!out.length) {
    return [[]];
  }
  return out;
}

export function getDayBoardsOrDefault(
  boardsByDate: Record<string, QuickNode[][]> | undefined,
  date: string,
): QuickNode[][] {
  const b = boardsByDate?.[date];
  if (!b?.length) {
    return [[]];
  }
  return clampDayBoards(b);
}

export function setSubBoardAt(
  boardsByDate: Record<string, QuickNode[][]>,
  date: string,
  subIndex: number,
  nodes: QuickNode[],
): Record<string, QuickNode[][]> {
  if (subIndex < 0 || subIndex >= MAX_PLAN_SUB_BOARDS) {
    return boardsByDate;
  }
  const prevDay = clampDayBoards(boardsByDate[date] ?? [[]]);
  const next = [...prevDay];
  while (next.length <= subIndex) {
    next.push([]);
  }
  next[subIndex] = dedupeQuickNodesById(nodes);
  return { ...boardsByDate, [date]: clampDayBoards(next) };
}

export function appendSubBoardEmpty(
  boardsByDate: Record<string, QuickNode[][]>,
  date: string,
): { next: Record<string, QuickNode[][]>; added: boolean; index: number } {
  const day = clampDayBoards(boardsByDate[date] ?? [[]]);
  if (day.length >= MAX_PLAN_SUB_BOARDS) {
    return {
      next: { ...boardsByDate, [date]: day },
      added: false,
      index: day.length - 1,
    };
  }
  const next = [...day, []];
  return { next: { ...boardsByDate, [date]: next }, added: true, index: next.length - 1 };
}

function trimTrailingEmptySubBoards(day: QuickNode[][]): QuickNode[][] {
  if (day.length <= 1) {
    return day;
  }
  const d = [...day];
  while (
    d.length > 1 &&
    (!d[d.length - 1] || d[d.length - 1]!.length === 0)
  ) {
    d.pop();
  }
  return d;
}

export function removeNodeIdsFromDayAllSubs(
  boardsByDate: Record<string, QuickNode[][]>,
  date: string,
  ids: Set<string>,
): Record<string, QuickNode[][]> {
  const day = getDayBoardsOrDefault(boardsByDate, date);
  const mapped = day.map((sub) => sub.filter((n) => !ids.has(n.id)));
  return {
    ...boardsByDate,
    [date]: trimTrailingEmptySubBoards(clampDayBoards(mapped)),
  };
}

function mergeNodeListsForSubBoard(
  disk: QuickNode[],
  local: QuickNode[],
  _localSlotTouched: boolean,
): QuickNode[] {
  const diskNodes = dedupeQuickNodesById(disk);
  const localNodes = dedupeQuickNodesById(local);
  if (!localNodes.length) {
    return [];
  }
  if (!diskNodes.length) {
    return localNodes;
  }
  const byId = new Map<string, QuickNode>();
  for (const n of diskNodes) {
    byId.set(n.id, n);
  }
  for (const n of localNodes) {
    byId.set(n.id, n);
  }
  return [...byId.values()];
}

/**
 * Merges per-day sub-board arrays; mirrors disk vs local for flat nodes, per sub-index.
 */
export function mergeDaySubBoardsPreferLocal(
  fromDisk: QuickNode[][],
  fromLocal: QuickNode[][],
  localTouchedThisDay: boolean,
): QuickNode[][] {
  const d = clampDayBoards(fromDisk);
  const l = clampDayBoards(fromLocal);
  if (localTouchedThisDay && l.every((b) => !b.length)) {
    return [[]];
  }
  const count = Math.min(
    MAX_PLAN_SUB_BOARDS,
    Math.max(d.length, l.length, 1),
  );
  const out: QuickNode[][] = [];
  for (let i = 0; i < count; i++) {
    const localSlotTouched = i < l.length;
    const diskL = d[i] ?? [];
    const localL = l[i] ?? [];
    if (!localSlotTouched) {
      out[i] = [...(d[i] ?? [])];
    } else {
      out[i] = mergeNodeListsForSubBoard(diskL, localL, true);
    }
  }
  return trimTrailingEmptySubBoards(clampDayBoards(out));
}

function sanitizeBoardsByDate(
  raw: Record<string, QuickNode[][]> | undefined,
): Record<string, QuickNode[][]> {
  if (!raw || typeof raw !== "object") {
    return {};
  }
  return Object.fromEntries(
    Object.entries(raw).map(([d, sub]) => [
      d,
      clampDayBoards(
        Array.isArray(sub) ? (sub as QuickNode[][]) : [[]],
      ),
    ]),
  );
}

export function mergeBoardsByDatePreferLocal(
  fromRemote: Record<string, QuickNode[][]> | undefined,
  local: Record<string, QuickNode[][]> | undefined,
): Record<string, QuickNode[][]> {
  const a = sanitizeBoardsByDate(fromRemote);
  const b = sanitizeBoardsByDate(local);
  const dates = new Set([...Object.keys(a), ...Object.keys(b)]);
  const out: Record<string, QuickNode[][]> = {};
  for (const d of dates) {
    const localTouched = Object.prototype.hasOwnProperty.call(b, d);
    if (localTouched) {
      out[d] = mergeDaySubBoardsPreferLocal(
        a[d] ?? [[]],
        b[d] ?? [[]],
        true,
      );
    } else {
      out[d] = clampDayBoards(a[d] ?? [[]]);
    }
  }
  return out;
}

/**
 * Inferred links per sub-board, plus a flattened `linksByDate` (concat) for one-board clients.
 */
export function buildSubBoardLinksForPersist(
  boardsByDate: Record<string, QuickNode[][]>,
  nodeSize: number,
  viewports: Record<string, { w: number; h: number }>,
): {
  linksBySubBoardByDate: Record<string, QuickLink[][]>;
  linksByDate: Record<string, QuickLink[]>;
} {
  const linksBySubBoardByDate: Record<string, QuickLink[][]> = {};
  const linksByDate: Record<string, QuickLink[]> = {};

  for (const [date, subs] of Object.entries(boardsByDate)) {
    if (!subs?.length) {
      continue;
    }
    const vp = viewports[date] ?? { w: 220, h: 260 };
    const bySub: QuickLink[][] = [];
    const acc: QuickLink[] = [];
    for (const nodes of subs) {
      const { w, h } = linkCanvasSizeForNodes(nodes, nodeSize, vp);
      const forDay = computeBoardLinks(nodes, nodeSize, w, h);
      bySub.push(forDay);
      for (const x of forDay) {
        acc.push(x);
      }
    }
    linksBySubBoardByDate[date] = bySub;
    linksByDate[date] = acc;
  }
  return { linksBySubBoardByDate, linksByDate };
}

/**
 * Pager width / segment count: always show all three sub-boards (1 · 2 · 3) on open.
 * Extras in `dayBoards` are still created when the user swipes to an empty page.
 */
export function subBoardPageCountForDay(
  _dayBoards: QuickNode[][] | undefined,
): number {
  return MAX_PLAN_SUB_BOARDS;
}

/**
 * When `boardsByDate` is missing, one sub per day = legacy `nodesByDate`.
 */
export function boardsByDateFromFlatNodes(
  nodesByDate: Record<string, QuickNode[]>,
): Record<string, QuickNode[][]> {
  const out: Record<string, QuickNode[][]> = {};
  for (const [d, list] of Object.entries(nodesByDate)) {
    if (!list?.length) {
      out[d] = [[]];
    } else {
      out[d] = [dedupeQuickNodesById(list)];
    }
  }
  return out;
}

/**
 * Map one node on whichever sub-board it lives in (id is unique per day).
 */
export function mapNodeInAnySubById(
  boards: Record<string, QuickNode[][]>,
  date: string,
  id: string,
  fn: (n: QuickNode) => QuickNode,
): Record<string, QuickNode[][]> {
  const day = getDayBoardsOrDefault(boards, date);
  for (let i = 0; i < day.length; i++) {
    const list = day[i] ?? [];
    if (!list.some((n) => n.id === id)) {
      continue;
    }
    return setSubBoardAt(
      boards,
      date,
      i,
      list.map((n) => (n.id === id ? fn(n) : n)),
    );
  }
  return boards;
}
