import {
  dedupeQuickNodesById,
  type QuickLink,
  type QuickLinkKind,
  type QuickNode,
} from "../../lib/quickBoardStore";

/** Must match `BOARD_NODE_SIZE` in BoardNode — all nodes share this layout slot */
export const LINK_SLOT_PX = 58;
/** Must match step bubble diameter in BoardNode */
const STEP_BUBBLE_PX = 48;

/** Half-width of the visible circle where a link should meet the node */
export function linkRadiusPx(n: QuickNode): number {
  return n.iconType === "step" ? STEP_BUBBLE_PX / 2 : LINK_SLOT_PX / 2;
}

/** Match Plan board minimums so link distance never shrinks vs the live canvas. */
export const BOARD_LINK_MIN_W = 220;
export const BOARD_LINK_MIN_H = 260;

/** Max link length = min(boardW, boardH) × ratio (clamped) */
export const LINK_DISTANCE_RATIO = 0.44;
const MIN_LINK_PX = 96;
const MAX_LINK_PX = 640;

/**
 * Same coach-tag links can connect when bubbles are closer than this (even if not
 * perfectly axis-aligned), so priority / rest clusters still read as one chain.
 */
const INTENT_SOFT_MAX_PX = 148;
const MAX_INTENT_EDGES_PER_NODE = 2;

/** Minimum span on the “main” axis so we don’t link almost‑coincident bubbles */
const LINK_MIN_AXIS_SEP_PX = 12;
/**
 * Slack when comparing the smaller spread to the larger:
 * vertical stack → `|Δx| ≤ k·|Δy|`; horizontal row → `|Δy| ≤ k·|Δx|`.
 */
const LINK_AXIS_SLACK = 1.15;

/** Drop holes / bad rows from persisted or merged arrays; de-dupe by node id. */
export function sanitizeNodes(nodes: QuickNode[] | undefined | null): QuickNode[] {
  const list = dedupeQuickNodesById(nodes);
  /** Legacy onboarding bubble from empty-board fallback (no type chosen). */
  return list.filter((n) => !(n.id === "starter" && n.iconType == null));
}

/** Center of node bubble in board coordinates */
export function nodeCenter(n: QuickNode, nodeSize: number) {
  const x = Number.isFinite(n.x) ? n.x : 0;
  const y = Number.isFinite(n.y) ? n.y : 0;
  return { x: x + nodeSize / 2, y: y + nodeSize / 2 };
}

/**
 * Segment between two circles — meets each disc at its perimeter.
 * `r1` / `r2` are radii at each center (e.g. smaller for step nodes).
 */
export function linkLineBetweenCircles(
  cx1: number,
  cy1: number,
  cx2: number,
  cy2: number,
  r1: number,
  r2: number,
): { x1: number; y1: number; x2: number; y2: number } {
  const dx = cx2 - cx1;
  const dy = cy2 - cy1;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) {
    return { x1: cx1, y1: cy1, x2: cx2, y2: cy2 };
  }
  const ux = dx / len;
  const uy = dy / len;
  return {
    x1: cx1 + ux * r1,
    y1: cy1 + uy * r1,
    x2: cx2 - ux * r2,
    y2: cy2 - uy * r2,
  };
}

/** Straight SVG segment `M … L …` between circle perimeters (same geometry as above). */
export function linkStraightPathBetweenCircles(
  cx1: number,
  cy1: number,
  cx2: number,
  cy2: number,
  r1: number,
  r2: number,
): string {
  const { x1, y1, x2, y2 } = linkLineBetweenCircles(
    cx1,
    cy1,
    cx2,
    cy2,
    r1,
    r2,
  );
  return `M ${x1} ${y1} L ${x2} ${y2}`;
}

function dist2(ax: number, ay: number, bx: number, by: number) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

/** Infer board size from node layout when live canvas size is unknown (e.g. persistence). */
export function inferBoardSizeForNodes(
  nodes: QuickNode[],
  nodeSize: number,
): { w: number; h: number } {
  const pad = 56;
  if (!nodes.length) return { w: 400, h: 520 };
  let maxR = nodeSize;
  let maxB = nodeSize;
  for (const n of nodes) {
    maxR = Math.max(maxR, n.x + nodeSize);
    maxB = Math.max(maxB, n.y + nodeSize);
  }
  return {
    w: Math.max(BOARD_LINK_MIN_W, maxR + pad),
    h: Math.max(BOARD_LINK_MIN_H, maxB + pad),
  };
}

/**
 * Canvas size for link inference: at least the node hull, and at least any
 * **live Plan viewport** recorded for that day so Today matches Plan link graphs.
 */
export function linkCanvasSizeForNodes(
  nodes: QuickNode[],
  nodeSize: number,
  liveViewport?: { w: number; h: number } | null,
): { w: number; h: number } {
  const inferred = inferBoardSizeForNodes(nodes, nodeSize);
  if (!liveViewport) return inferred;
  const vw = Math.max(BOARD_LINK_MIN_W, liveViewport.w);
  const vh = Math.max(BOARD_LINK_MIN_H, liveViewport.h);
  return {
    w: Math.max(inferred.w, vw),
    h: Math.max(inferred.h, vh),
  };
}

export function maxLinkDistancePx(boardW: number, boardH: number): number {
  const span = Math.min(Math.max(1, boardW), Math.max(1, boardH));
  const raw = span * LINK_DISTANCE_RATIO;
  return Math.min(MAX_LINK_PX, Math.max(MIN_LINK_PX, raw));
}

/** Med markers never auto-link to each other */
export function canAutoLink(a: QuickNode, b: QuickNode): boolean {
  if (!a?.id || !b?.id || a.id === b.id) return false;
  if (a.iconType === "med" && b.iconType === "med") return false;
  return true;
}

/**
 * Link only along a **clear row or column**: either stacked (vertical) or side‑by‑side
 * (horizontal), with the same slack so diagonals can still qualify.
 */
export function canLinkAxisAligned(
  ax: number,
  ay: number,
  bx: number,
  by: number,
): boolean {
  const adx = Math.abs(ax - bx);
  const ady = Math.abs(ay - by);
  const verticalStack =
    ady >= LINK_MIN_AXIS_SEP_PX && adx <= LINK_AXIS_SLACK * ady;
  const horizontalRow =
    adx >= LINK_MIN_AXIS_SEP_PX && ady <= LINK_AXIS_SLACK * adx;
  return verticalStack || horizontalRow;
}

type LinkCenter = { n: QuickNode; x: number; y: number };

/** True when the segment reads as a horizontal row (good for left→right chains). */
function isMostlyHorizontalEdge(
  ax: number,
  ay: number,
  bx: number,
  by: number,
): boolean {
  const adx = Math.abs(ax - bx);
  const ady = Math.abs(ay - by);
  return adx >= LINK_MIN_AXIS_SEP_PX && ady <= LINK_AXIS_SLACK * adx;
}

/** True when the segment reads as a vertical stack. */
function isMostlyVerticalEdge(
  ax: number,
  ay: number,
  bx: number,
  by: number,
): boolean {
  const adx = Math.abs(ax - bx);
  const ady = Math.abs(ay - by);
  return ady >= LINK_MIN_AXIS_SEP_PX && adx <= LINK_AXIS_SLACK * ady;
}

/**
 * At equal distance, prefer a neighbor that continues a natural reading-order chain
 * (east on rows, south on columns) so step 1→2→3 stays mutual with neighbors.
 */
function prefersNeighborOverBest(
  self: LinkCenter,
  o: LinkCenter,
  d: number,
  best: LinkCenter | null,
  bestD: number,
): boolean {
  if (!best) return true;
  if (d < bestD - 0.5) return true;
  if (d > bestD + 0.5) return false;
  const horizO = isMostlyHorizontalEdge(self.x, self.y, o.x, o.y);
  const horizB = isMostlyHorizontalEdge(self.x, self.y, best.x, best.y);
  if (horizO && horizB) return o.x > best.x;
  if (horizO && !horizB) return true;
  if (!horizO && horizB) return false;
  const vertO = isMostlyVerticalEdge(self.x, self.y, o.x, o.y);
  const vertB = isMostlyVerticalEdge(self.x, self.y, best.x, best.y);
  if (vertO && vertB) return o.y > best.y;
  if (vertO && !vertB) return true;
  if (!vertO && vertB) return false;
  return o.n.id.localeCompare(best.n.id) < 0;
}

/**
 * Add consecutive edges along tight horizontal / vertical runs so interior nodes in a
 * hand-placed row (e.g. hair wash steps) still join one visual chain when mutual-NN
 * would skip an edge.
 */
function addConsecutiveColinearChainLinks(
  centers: LinkCenter[],
  maxChainGapSq: number,
  addPair: (a: string, b: string) => void,
): void {
  /** Same-y runs: merge consecutive sorted-by-y points while |Δy| stays small, then link by x. */
  const ROW_TOL = 16;
  const sortedY = [...centers].sort((a, b) => a.y - b.y || a.x - b.x);
  const rows: LinkCenter[][] = [];
  for (const c of sortedY) {
    const cur = rows[rows.length - 1];
    if (!cur || Math.abs(c.y - cur[cur.length - 1]!.y) > ROW_TOL) {
      rows.push([c]);
    } else {
      cur.push(c);
    }
  }
  for (const row of rows) {
    row.sort((a, b) => a.x - b.x);
    for (let i = 0; i < row.length - 1; i++) {
      const A = row[i]!;
      const B = row[i + 1]!;
      if (!canAutoLink(A.n, B.n)) continue;
      if (!canLinkAxisAligned(A.x, A.y, B.x, B.y)) continue;
      const d = dist2(A.x, A.y, B.x, B.y);
      if (d > maxChainGapSq) continue;
      const adx = Math.abs(A.x - B.x);
      const ady = Math.abs(A.y - B.y);
      if (!(adx >= LINK_MIN_AXIS_SEP_PX && ady <= LINK_AXIS_SLACK * adx)) continue;
      addPair(A.n.id, B.n.id);
    }
  }

  /** Same-x columns: merge along sorted x, then link by y. */
  const COL_TOL = 16;
  const sortedX = [...centers].sort((a, b) => a.x - b.x || a.y - b.y);
  const cols: LinkCenter[][] = [];
  for (const c of sortedX) {
    const cur = cols[cols.length - 1];
    if (!cur || Math.abs(c.x - cur[cur.length - 1]!.x) > COL_TOL) {
      cols.push([c]);
    } else {
      cur.push(c);
    }
  }
  for (const col of cols) {
    col.sort((a, b) => a.y - b.y);
    for (let i = 0; i < col.length - 1; i++) {
      const A = col[i]!;
      const B = col[i + 1]!;
      if (!canAutoLink(A.n, B.n)) continue;
      if (!canLinkAxisAligned(A.x, A.y, B.x, B.y)) continue;
      const d = dist2(A.x, A.y, B.x, B.y);
      if (d > maxChainGapSq) continue;
      const adx = Math.abs(A.x - B.x);
      const ady = Math.abs(A.y - B.y);
      if (!(ady >= LINK_MIN_AXIS_SEP_PX && adx <= LINK_AXIS_SLACK * ady)) continue;
      addPair(A.n.id, B.n.id);
    }
  }
}

/**
 * Spatial hash (cell ≥ max link distance) so only a 3×3 cell neighborhood is scanned.
 * Tie-break prefers east/south along axis-aligned rows so chains read left→right.
 */
function nearestNeighborMapSpatial(
  centers: LinkCenter[],
  maxDistSq: number,
): Map<string, string | null> {
  const nearest = new Map<string, string | null>();
  const maxDist = Math.sqrt(maxDistSq);
  const cell = Math.max(32, maxDist);
  const buckets = new Map<string, LinkCenter[]>();
  const cellKey = (x: number, y: number) =>
    `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
  for (const c of centers) {
    const k = cellKey(c.x, c.y);
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k)!.push(c);
  }

  const byId = new Map(centers.map((c) => [c.n.id, c] as const));

  for (const self of centers) {
    if (!self?.n?.id) continue;
    const gx = Math.floor(self.x / cell);
    const gy = Math.floor(self.y / cell);
    let bestId: string | null = null;
    let bestD = Infinity;
    for (let rdx = -1; rdx <= 1; rdx++) {
      for (let rdy = -1; rdy <= 1; rdy++) {
        const list = buckets.get(`${gx + rdx},${gy + rdy}`);
        if (!list) continue;
        for (const o of list) {
          if (!o?.n?.id || o.n.id === self.n.id) continue;
          if (!canAutoLink(self.n, o.n)) continue;
          if (!canLinkAxisAligned(self.x, self.y, o.x, o.y)) continue;
          const d = dist2(self.x, self.y, o.x, o.y);
          if (d > maxDistSq) continue;
          const prevBest = bestId ? (byId.get(bestId) ?? null) : null;
          if (prefersNeighborOverBest(self, o, d, prevBest, bestD)) {
            bestD = d;
            bestId = o.n.id;
          }
        }
      }
    }
    nearest.set(self.n.id, bestId);
  }
  return nearest;
}

/**
 * Links use **mutual nearest neighbors** (within distance + row/column alignment), then
 * a single pass for nodes still unmatched to their nearest aligned candidate.
 * Callers with already-sanitized `clean` can use this to avoid a second O(n) pass.
 */
function computeNearestNeighborLinksForClean(
  clean: QuickNode[],
  nodeSize: number,
  boardW: number,
  boardH: number,
): QuickLink[] {
  if (clean.length < 2) return [];

  const maxDist = maxLinkDistancePx(boardW, boardH);
  const maxDistSq = maxDist * maxDist;

  const centers = clean.map((n) => ({ n, ...nodeCenter(n, nodeSize) }));
  const nearest = nearestNeighborMapSpatial(centers, maxDistSq);

  const byPair = new Map<string, QuickLink>();

  const addPair = (a: string, b: string, kind: QuickLinkKind = "spatial") => {
    const [lo, hi] = [a, b].sort();
    const key = `${lo}::${hi}`;
    if (byPair.has(key)) return;
    byPair.set(key, {
      id: `auto-${lo}-${hi}`,
      fromNodeId: lo,
      toNodeId: hi,
      kind,
    });
  };

  for (const c of centers) {
    const a = c.n.id;
    const b = nearest.get(a);
    if (!b) continue;
    if (nearest.get(b) !== a) continue;
    addPair(a, b);
  }

  const touched = new Set<string>();
  for (const l of byPair.values()) {
    touched.add(l.fromNodeId);
    touched.add(l.toNodeId);
  }

  for (const c of centers) {
    if (touched.has(c.n.id)) continue;
    const b = nearest.get(c.n.id);
    if (!b) continue;
    addPair(c.n.id, b);
    touched.add(c.n.id);
    touched.add(b);
  }

  /** Tight spacing only: stitches intentional rows without bridging distant same-y nodes. */
  const chainGapSq = (LINK_SLOT_PX + 18) * (LINK_SLOT_PX + 18);
  addConsecutiveColinearChainLinks(centers, chainGapSq, addPair);

  return Array.from(byPair.values());
}

/** Public API: sanitizes, then infers links (same as Plan / Today). */
export function computeNearestNeighborLinks(
  nodes: QuickNode[],
  nodeSize: number,
  boardW: number,
  boardH: number,
): QuickLink[] {
  const clean = sanitizeNodes(nodes);
  return computeNearestNeighborLinksForClean(
    clean,
    nodeSize,
    boardW,
    boardH,
  );
}

type LinkPairKey = `${string}::${string}`;

function pairKey(a: string, b: string): LinkPairKey {
  if (a < b) {
    return `${a}::${b}`;
  }
  if (a > b) {
    return `${b}::${a}`;
  }
  return `${a}::${b}` as LinkPairKey;
}

/**
 * Adds edges between bubbles that share a coach tag when they are close enough:
 * axis-aligned (same rules as spatial) **or** within `INTENT_SOFT_MAX_PX` straight-line
 * distance. Greedy by distance; at most `MAX_INTENT_EDGES_PER_NODE` intent edges per node.
 * Uses the same max-link cell size as nearest-neighbor, so this stays ~O(n) in practice
 * instead of O(n²) for tagged boards.
 */
function augmentIntentLinks(
  spatial: QuickLink[],
  clean: QuickNode[],
  nodeSize: number,
  boardW: number,
  boardH: number,
): QuickLink[] {
  if (clean.length < 2) {
    return spatial;
  }
  if (!clean.some((n) => n.coachIntent)) {
    return spatial;
  }

  const existing = new Set<LinkPairKey>();
  for (const l of spatial) {
    existing.add(pairKey(l.fromNodeId, l.toNodeId));
  }

  const maxDist = maxLinkDistancePx(boardW, boardH);
  const maxDistSq = maxDist * maxDist;
  const softSq = INTENT_SOFT_MAX_PX * INTENT_SOFT_MAX_PX;
  const cell = Math.max(32, maxDist);
  const cellKeyI = (x: number, y: number) =>
    `${Math.floor(x / cell)},${Math.floor(y / cell)}`;

  const byTag = new Map<string, LinkCenter[]>();
  for (const n of clean) {
    const tag = n.coachIntent;
    if (!tag) {
      continue;
    }
    const c: LinkCenter = { n, ...nodeCenter(n, nodeSize) };
    let g = byTag.get(tag);
    if (!g) {
      g = [];
      byTag.set(tag, g);
    }
    g.push(c);
  }

  type Cand = { a: string; b: string; d: number };
  const cands: Cand[] = [];

  for (const group of byTag.values()) {
    if (group.length < 2) {
      continue;
    }
    const buckets = new Map<string, LinkCenter[]>();
    for (const c of group) {
      const k = cellKeyI(c.x, c.y);
      if (!buckets.has(k)) {
        buckets.set(k, []);
      }
      buckets.get(k)!.push(c);
    }
    for (const self of group) {
      const gx = Math.floor(self.x / cell);
      const gy = Math.floor(self.y / cell);
      for (let rdx = -1; rdx <= 1; rdx++) {
        for (let rdy = -1; rdy <= 1; rdy++) {
          const list = buckets.get(`${gx + rdx},${gy + rdy}`);
          if (!list) {
            continue;
          }
          for (const o of list) {
            if (self.n.id >= o.n.id) {
              continue;
            }
            if (!canAutoLink(self.n, o.n)) {
              continue;
            }
            const d = dist2(self.x, self.y, o.x, o.y);
            if (d > maxDistSq) {
              continue;
            }
            const axisOk = canLinkAxisAligned(
              self.x,
              self.y,
              o.x,
              o.y,
            );
            if (!axisOk && d > softSq) {
              continue;
            }
            const pk = pairKey(self.n.id, o.n.id);
            if (existing.has(pk)) {
              continue;
            }
            cands.push({ a: self.n.id, b: o.n.id, d });
          }
        }
      }
    }
  }

  cands.sort((x, y) => x.d - y.d);
  const intentOut = new Map<LinkPairKey, QuickLink>();
  const deg = new Map<string, number>();

  for (const c of cands) {
    const da = deg.get(c.a) ?? 0;
    const db = deg.get(c.b) ?? 0;
    if (da >= MAX_INTENT_EDGES_PER_NODE || db >= MAX_INTENT_EDGES_PER_NODE) {
      continue;
    }
    const pk = pairKey(c.a, c.b);
    if (intentOut.has(pk)) {
      continue;
    }
    const [lo, hi] = c.a < c.b ? [c.a, c.b] : [c.b, c.a];
    intentOut.set(pk, {
      id: `intent-${lo}-${hi}`,
      fromNodeId: lo,
      toNodeId: hi,
      kind: "intent",
    });
    deg.set(c.a, da + 1);
    deg.set(c.b, db + 1);
  }

  return [...spatial, ...intentOut.values()];
}

/**
 * Spatial nearest-neighbor links plus coach-tag **intent** links when tags align.
 * Single sanitize pass, then O(n) spatial heuristics (not O(n²) per call).
 */
export function computeBoardLinks(
  nodes: QuickNode[],
  nodeSize: number,
  boardW: number,
  boardH: number,
): QuickLink[] {
  const clean = sanitizeNodes(nodes);
  if (clean.length < 2) {
    return [];
  }
  const spatial = computeNearestNeighborLinksForClean(
    clean,
    nodeSize,
    boardW,
    boardH,
  );
  return augmentIntentLinks(
    spatial,
    clean,
    nodeSize,
    boardW,
    boardH,
  );
}

/**
 * Union edge sets for Today / analytics: spatial recompute plus edges last saved from Plan
 * (computed with the real canvas viewport). Avoids split rows when hull-only sizing misses
 * links or storage read races the debounced save.
 */
export function mergeScheduleBoardLinks(
  computed: QuickLink[],
  persisted: QuickLink[] | undefined | null,
): QuickLink[] {
  const byPair = new Map<string, QuickLink>();
  const add = (l: QuickLink) => {
    if (!l?.fromNodeId || !l?.toNodeId || l.fromNodeId === l.toNodeId) return;
    const pk = pairKey(l.fromNodeId, l.toNodeId);
    if (!byPair.has(pk)) byPair.set(pk, l);
  };
  for (const l of computed) add(l);
  for (const l of persisted ?? []) add(l);
  return [...byPair.values()];
}

/** For persistence: all dates — canvas = inferred hull merged with optional per-day viewport */
export function buildLinksByDate(
  nodesByDate: Record<string, QuickNode[]>,
  nodeSize: number,
  viewportByDate?: Record<string, { w: number; h: number }>,
): Record<string, QuickLink[]> {
  const out: Record<string, QuickLink[]> = {};
  for (const [date, list] of Object.entries(nodesByDate)) {
    const { w, h } = linkCanvasSizeForNodes(
      list,
      nodeSize,
      viewportByDate?.[date] ?? null,
    );
    out[date] = computeBoardLinks(list, nodeSize, w, h);
  }
  return out;
}

/**
 * Union-find over `links` restricted to known `nodeIds`.
 * Each id maps to a canonical cluster id (lexicographically smallest id in the component).
 */
export function linkCanonicalByNodeId(
  links: QuickLink[] | undefined,
  nodeIds: readonly string[],
): Map<string, string> {
  const ids = new Set(nodeIds);
  const parent = new Map<string, string>();
  for (const id of ids) parent.set(id, id);

  const find = (x: string): string => {
    let p = parent.get(x);
    if (p === undefined) {
      parent.set(x, x);
      return x;
    }
    if (p !== x) {
      p = find(p);
      parent.set(x, p);
    }
    return p;
  };

  const union = (a: string, b: string) => {
    let ra = find(a);
    let rb = find(b);
    if (ra === rb) return;
    if (ra < rb) parent.set(rb, ra);
    else parent.set(ra, rb);
  };

  for (const l of links ?? []) {
    if (ids.has(l.fromNodeId) && ids.has(l.toNodeId)) {
      union(l.fromNodeId, l.toNodeId);
    }
  }

  const canon = new Map<string, string>();
  for (const id of ids) {
    canon.set(id, find(id));
  }
  return canon;
}

/**
 * Undirected connected component containing `seedId`, using only edges from `links`
 * whose endpoints are both in `knownNodeIds` when that set is provided.
 * Always includes `seedId` even when it has no edges.
 */
export function linkedClusterNodeIds(
  links: QuickLink[] | undefined,
  seedId: string,
  knownNodeIds?: ReadonlySet<string>,
): Set<string> {
  const adj = new Map<string, Set<string>>();
  const addEdge = (u: string, v: string) => {
    if (!u || !v || u === v) return;
    if (knownNodeIds) {
      if (!knownNodeIds.has(u) || !knownNodeIds.has(v)) return;
    }
    if (!adj.has(u)) adj.set(u, new Set());
    if (!adj.has(v)) adj.set(v, new Set());
    adj.get(u)!.add(v);
    adj.get(v)!.add(u);
  };
  for (const l of links ?? []) {
    addEdge(l.fromNodeId, l.toNodeId);
  }
  const out = new Set<string>();
  if (knownNodeIds && !knownNodeIds.has(seedId)) {
    return out;
  }
  const stack = [seedId];
  while (stack.length) {
    const u = stack.pop()!;
    if (out.has(u)) continue;
    out.add(u);
    for (const v of adj.get(u) ?? []) {
      if (!out.has(v)) stack.push(v);
    }
  }
  return out;
}

/**
 * Linked clusters (≥2 nodes): shared **border** on bubbles, **link** strokes use the
 * paired row (lighter / different from border but consistent per cluster).
 */
export const LINK_CLUSTER_PAIRS: readonly {
  border: string;
  linkCore: string;
  linkGlow: string;
}[] = [
  { border: "#7BC9B8", linkCore: "#8ED4C8", linkGlow: "#C8F0E8" },
  { border: "#B8A8E8", linkCore: "#C8B8F0", linkGlow: "#E8E0FC" },
  { border: "#8AB4E0", linkCore: "#A0C4EC", linkGlow: "#D8E8FC" },
  { border: "#E8C4A0", linkCore: "#F0D0B0", linkGlow: "#FCE8D8" },
  { border: "#E090B8", linkCore: "#E8A8C8", linkGlow: "#FCE0F0" },
  { border: "#8CC9B0", linkCore: "#9CD4C0", linkGlow: "#D8F0E8" },
  { border: "#E8B8A8", linkCore: "#F0C8B8", linkGlow: "#FCE8E0" },
  { border: "#A8B0E8", linkCore: "#B8C0F0", linkGlow: "#E0E4FC" },
];

/** Stable pseudo-random palette slot per cluster (not always slot 0 for the first link). */
function paletteIndexForComponent(nodeIds: string[]): number {
  const key = [...nodeIds].sort().join("|");
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % LINK_CLUSTER_PAIRS.length;
}

function connectedComponentsFromLinks(links: QuickLink[]): string[][] {
  const adj = new Map<string, Set<string>>();
  const addEdge = (u: string, v: string) => {
    if (!adj.has(u)) adj.set(u, new Set());
    if (!adj.has(v)) adj.set(v, new Set());
    adj.get(u)!.add(v);
    adj.get(v)!.add(u);
  };
  for (const l of links) {
    addEdge(l.fromNodeId, l.toNodeId);
  }
  const visited = new Set<string>();
  const comps: string[][] = [];
  const starts = Array.from(adj.keys()).sort();
  for (const start of starts) {
    if (visited.has(start)) continue;
    const comp: string[] = [];
    const stack = [start];
    visited.add(start);
    while (stack.length) {
      const u = stack.pop()!;
      comp.push(u);
      for (const v of adj.get(u) ?? []) {
        if (!visited.has(v)) {
          visited.add(v);
          stack.push(v);
        }
      }
    }
    comps.push(comp);
  }
  return comps;
}

function hexWithAlpha(hex: string, alpha: number): string {
  const a = Math.min(255, Math.max(0, Math.round(alpha * 255)));
  const x = a.toString(16).padStart(2, "0");
  return hex.startsWith("#") && hex.length === 7 ? `${hex}${x}` : hex;
}

export type BoardEdgeStrokeGroup = {
  /** Merged `d` for all segments using this palette slot */
  d: string;
  core: string;
  glow: string;
};

export type BoardLinkVisuals = {
  edgeGroups: BoardEdgeStrokeGroup[];
  /** Node id → border color when part of a multi-node link cluster */
  borderByNodeId: Record<string, string>;
};

/**
 * Edges grouped by link cluster; node borders match within a cluster; link strokes
 * use the paired link colors (distinct from borders).
 */
export function buildBoardLinkVisuals(
  pairs: QuickLink[],
  nodesById: Record<string, QuickNode | undefined>,
  nodeSize: number,
): BoardLinkVisuals {
  const borderByNodeId: Record<string, string> = {};
  if (pairs.length === 0) {
    return { edgeGroups: [], borderByNodeId };
  }

  const comps = connectedComponentsFromLinks(pairs);
  const multi = comps
    .filter((c) => c.length >= 2)
    .sort((a, b) => a[0].localeCompare(b[0]));

  const nodeToCluster = new Map<string, number>();
  const paletteByClusterIdx: number[] = [];
  multi.forEach((comp, clusterIdx) => {
    const pi = paletteIndexForComponent(comp);
    paletteByClusterIdx[clusterIdx] = pi;
    const pair = LINK_CLUSTER_PAIRS[pi];
    for (const id of comp) {
      nodeToCluster.set(id, clusterIdx);
      borderByNodeId[id] = pair.border;
    }
  });

  const halfSlot = nodeSize / 2;
  const segmentsByCluster = new Map<number, string[]>();

  for (const l of pairs) {
    const a = nodesById[l.fromNodeId];
    const b = nodesById[l.toNodeId];
    if (!a?.id || !b?.id) continue;
    const clusterIdx = nodeToCluster.get(a.id);
    if (clusterIdx === undefined) continue;

    const cx1 = a.x + halfSlot;
    const cy1 = a.y + halfSlot;
    const cx2 = b.x + halfSlot;
    const cy2 = b.y + halfSlot;
    /** Skip degenerate “links” when centers coincide (avoids zero‑length SVG glitches). */
    if (Math.hypot(cx2 - cx1, cy2 - cy1) < 6) continue;
    const segment = linkStraightPathBetweenCircles(
      cx1,
      cy1,
      cx2,
      cy2,
      linkRadiusPx(a),
      linkRadiusPx(b),
    );
    if (!segmentsByCluster.has(clusterIdx)) segmentsByCluster.set(clusterIdx, []);
    segmentsByCluster.get(clusterIdx)!.push(segment);
  }

  const sortedClusterIds = Array.from(segmentsByCluster.keys()).sort(
    (x, y) => x - y,
  );
  const edgeGroups: BoardEdgeStrokeGroup[] = [];
  for (const ci of sortedClusterIds) {
    const parts = segmentsByCluster.get(ci);
    if (!parts?.length) continue;
    const pi = paletteByClusterIdx[ci] ?? 0;
    const pair = LINK_CLUSTER_PAIRS[pi];
    edgeGroups.push({
      d: parts.join(" "),
      core: hexWithAlpha(pair.linkCore, 0.96),
      glow: hexWithAlpha(pair.linkGlow, 0.38),
    });
  }

  return { edgeGroups, borderByNodeId };
}
