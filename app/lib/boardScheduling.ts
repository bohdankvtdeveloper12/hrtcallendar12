import type { QuickEntry, QuickNode } from "../../lib/quickBoardStore";
import {
  LINK_SLOT_PX,
  canLinkAxisAligned,
  nodeCenter,
} from "./boardLinks";

export const BOARD_SNAP_GRID_PX = 8;

function snap(v: number): number {
  return Math.round(v / BOARD_SNAP_GRID_PX) * BOARD_SNAP_GRID_PX;
}

/** Add calendar days in local noon anchor (avoids DST edge cases). */
export function addCalendarDays(isoDate: string, deltaDays: number): string {
  const d = new Date(`${isoDate}T12:00:00`);
  d.setDate(d.getDate() + deltaDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function clampBoardNodePosition(
  x: number,
  y: number,
  maxX: number,
  maxY: number,
): { x: number; y: number } {
  return {
    x: Math.max(8, Math.min(snap(x), maxX)),
    y: Math.max(8, Math.min(snap(y), maxY)),
  };
}

/** Snap every node to the 8px board grid (and clamp) — can help links form cleanly. */
export function snapAllNodesToGridPositions(
  nodes: QuickNode[],
  maxX: number,
  maxY: number,
): QuickNode[] {
  return nodes.map((n) => {
    const { x, y } = clampBoardNodePosition(n.x, n.y, maxX, maxY);
    return { ...n, x, y };
  });
}

const NODE_SIZE = LINK_SLOT_PX;
const MAGNET_PX = 26;

/**
 * Grid snap + weak magnetic alignment to the nearest **typed** bubble (time, step, med, …)
 * so row/column links form faster — time anchors are included like any other peer.
 */
export function applyBoardDropSnapping(
  moved: QuickNode,
  x: number,
  y: number,
  peers: QuickNode[],
  maxX: number,
  maxY: number,
): { x: number; y: number } {
  const { x: sx, y: sy } = clampBoardNodePosition(x, y, maxX, maxY);
  /** Time anchors use a tighter magnet so row/column links form without large jumps. */
  const magnetPx =
    moved.iconType === "time" ? Math.max(10, Math.floor(MAGNET_PX / 2)) : MAGNET_PX;

  const selfCx = sx + NODE_SIZE / 2;
  const selfCy = sy + NODE_SIZE / 2;
  let best = magnetPx + 1;
  let outX = sx;
  let outY = sy;

  for (const t of peers) {
    if (t.id === moved.id || !t.iconType) continue;
    const tc = nodeCenter(t, NODE_SIZE);
    const rowDy = Math.abs(selfCy - tc.y);
    if (rowDy <= magnetPx) {
      const ny = Math.max(8, Math.min(t.y, maxY));
      const scx = selfCx;
      const scy = ny + NODE_SIZE / 2;
      if (canLinkAxisAligned(scx, scy, tc.x, tc.y) && rowDy < best) {
        best = rowDy;
        outX = sx;
        outY = ny;
      }
    }
    const colDx = Math.abs(selfCx - tc.x);
    if (colDx <= magnetPx) {
      const nx = Math.max(8, Math.min(t.x, maxX));
      const scx = nx + NODE_SIZE / 2;
      const scy = selfCy;
      if (canLinkAxisAligned(scx, scy, tc.x, tc.y) && colDx < best) {
        best = colDx;
        outX = nx;
        outY = sy;
      }
    }
  }

  if (best <= magnetPx) return { x: outX, y: outY };
  return { x: sx, y: sy };
}

/** Place `subject` to the side of the last peer in array order (encourages a link chain). */
export function snapNextToLastPeer(
  subject: QuickNode,
  peers: QuickNode[],
  maxX: number,
  maxY: number,
): { x: number; y: number } | null {
  const others = peers.filter((n) => n.id !== subject.id);
  if (!others.length) return null;
  const anchor = others[others.length - 1]!;
  let nx = anchor.x + NODE_SIZE + 16;
  let ny = anchor.y;
  if (nx > maxX) nx = Math.max(8, anchor.x - NODE_SIZE - 16);
  return clampBoardNodePosition(nx, ny, maxX, maxY);
}

export function duplicateNodeAndEntriesForDate(
  node: QuickNode,
  entries: QuickEntry[],
  fromDate: string,
  toDate: string,
  opts: { maxX: number; maxY: number; tintPool: string[] },
): { newNode: QuickNode; newEntries: QuickEntry[] } {
  const newId = `${Date.now()}-${Math.round(Math.random() * 9999)}`;
  const jitter = (entries.length % 6) * 7;
  const pool = opts.tintPool.length ? opts.tintPool : ["#e3f4ff"];
  const tint = pool[Math.floor(Math.random() * pool.length)]!;
  const newNode: QuickNode = {
    ...node,
    id: newId,
    x: Math.max(8, Math.min(node.x + jitter, opts.maxX)),
    y: Math.max(8, Math.min(node.y + jitter, opts.maxY)),
    tint,
  };
  const related = entries.filter(
    (e) => e.boardNodeId === node.id && e.date === fromDate,
  );
  const newEntries: QuickEntry[] = related.map((e, i) => ({
    ...e,
    id: `${Date.now()}-${i}-${Math.round(Math.random() * 9999)}`,
    date: toDate,
    boardNodeId: newId,
    createdAt: new Date().toISOString(),
  }));
  return { newNode, newEntries };
}
