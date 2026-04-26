import type { QuickLink, QuickNode } from "../../lib/quickBoardStore";
import { resolveScheduleAnchorSortMinute } from "./boardTimeResolve";

/** How edges are laid out inside one connected cluster. */
export type ClusterGraphShape = "single" | "path" | "cycle" | "branch";

export function filterLinksForCluster(
  memberIds: Set<string>,
  links: QuickLink[],
): QuickLink[] {
  return links.filter(
    (l) => memberIds.has(l.fromNodeId) && memberIds.has(l.toNodeId),
  );
}

function sortNodesReadingOrder(list: QuickNode[]): QuickNode[] {
  return [...list].sort((a, b) => {
    const dy = a.y - b.y;
    if (Math.abs(dy) > 14) return dy;
    return a.x - b.x;
  });
}

/** One med + one step with no directed path — match Today’s “step · med” headline order. */
function stabilizeMedStepPairOrder(nodes: QuickNode[]): QuickNode[] {
  if (nodes.length !== 2) return nodes;
  const [a, b] = nodes;
  const pair = new Set([a.iconType, b.iconType]);
  if (!pair.has("med") || !pair.has("step")) return nodes;
  const stepN = a.iconType === "step" ? a : b;
  const medN = a.iconType === "med" ? a : b;
  return [stepN, medN];
}

/**
 * When link direction is ambiguous, bias order toward routine flow: step → time →
 * reminders / hydration / meals … → medication last (matches Today title merge).
 */
function stabilizeRoutineClusterOrder(nodes: QuickNode[]): QuickNode[] {
  const rank = (icon: QuickNode["iconType"]): number => {
    switch (icon) {
      case "step":
        return 0;
      case "time":
        return 1;
      case "task":
        return 2;
      case "reminder":
        return 3;
      case "hydration":
        return 4;
      case "meal":
        return 5;
      case "exercise":
        return 6;
      case "break":
        return 7;
      case "sleep":
        return 8;
      case "resource":
        return 9;
      case "errand":
        return 10;
      case "place":
        return 11;
      case "pickDate":
        return 12;
      case "hair":
        return 13;
      case "call":
        return 14;
      case "transit":
        return 15;
      case "memo":
        return 16;
      case "med":
        return 40;
      default:
        return 50;
    }
  };
  return [...nodes].sort((a, b) => {
    const d = rank(a.iconType) - rank(b.iconType);
    if (d !== 0) return d;
    const dy = a.y - b.y;
    if (Math.abs(dy) > 14) return dy;
    return a.x - b.x;
  });
}

function buildAdjacency(
  memberIds: Set<string>,
  clusterLinks: QuickLink[],
): Map<string, Set<string>> {
  const adj = new Map<string, Set<string>>();
  const add = (u: string, v: string) => {
    if (!memberIds.has(u) || !memberIds.has(v)) return;
    if (!adj.has(u)) adj.set(u, new Set());
    if (!adj.has(v)) adj.set(v, new Set());
    adj.get(u)!.add(v);
    adj.get(v)!.add(u);
  };
  for (const l of clusterLinks) {
    add(l.fromNodeId, l.toNodeId);
  }
  for (const id of memberIds) {
    if (!adj.has(id)) adj.set(id, new Set());
  }
  return adj;
}

function pickPathStart(
  endpoints: string[],
  idToNode: Map<string, QuickNode>,
  clusterLinks: QuickLink[],
): string {
  const withTime = endpoints.filter(
    (id) => idToNode.get(id)?.iconType === "time",
  );
  if (withTime.length === 1) return withTime[0]!;
  if (withTime.length > 1) {
    withTime.sort((a, b) => a.localeCompare(b));
    return withTime[0]!;
  }
  /** Prefer the end that looks like the “start” of drawn links (more outs than ins). */
  const scored = endpoints.map((id) => {
    let netFrom = 0;
    for (const l of clusterLinks) {
      if (l.fromNodeId === id) netFrom++;
      if (l.toNodeId === id) netFrom--;
    }
    return { id, netFrom };
  });
  scored.sort((a, b) => {
    if (b.netFrom !== a.netFrom) return b.netFrom - a.netFrom;
    const na = idToNode.get(a.id);
    const nb = idToNode.get(b.id);
    if (!na || !nb) return a.id.localeCompare(b.id);
    const dy = na.y - nb.y;
    if (Math.abs(dy) > 14) return dy;
    if (na.x !== nb.x) return na.x - nb.x;
    return a.id.localeCompare(b.id);
  });
  return scored[0]!.id;
}

/**
 * Follow stored link direction `from → to` when it forms one simple chain through all nodes.
 * Matches how users draw a sequence on the board.
 */
/**
 * Scores a node sequence against how links were drawn: strong match when `from → to`
 * follows the walk, weak when the walk follows the edge backwards.
 */
function pathAgreementScore(
  ordered: QuickNode[],
  clusterLinks: QuickLink[],
): number {
  if (ordered.length < 2) return 0;
  let s = 0;
  for (let i = 0; i < ordered.length - 1; i++) {
    const u = ordered[i]!.id;
    const v = ordered[i + 1]!.id;
    const forward = clusterLinks.some(
      (l) => l.fromNodeId === u && l.toNodeId === v,
    );
    const back = clusterLinks.some(
      (l) => l.fromNodeId === v && l.toNodeId === u,
    );
    if (forward) s += 3;
    else if (back) s += 1;
  }
  return s;
}

function tryDirectedChainWalk(
  members: QuickNode[],
  clusterLinks: QuickLink[],
): QuickNode[] | null {
  const memberIds = new Set(members.map((m) => m.id));
  const idToNode = new Map(members.map((n) => [n.id, n] as const));
  const outgoing = new Map<string, string[]>();
  const indeg = new Map<string, number>();
  for (const id of memberIds) {
    outgoing.set(id, []);
    indeg.set(id, 0);
  }
  for (const l of clusterLinks) {
    if (!memberIds.has(l.fromNodeId) || !memberIds.has(l.toNodeId)) continue;
    if (l.fromNodeId === l.toNodeId) continue;
    const arr = outgoing.get(l.fromNodeId)!;
    if (!arr.includes(l.toNodeId)) arr.push(l.toNodeId);
    indeg.set(l.toNodeId, (indeg.get(l.toNodeId) ?? 0) + 1);
  }

  const walkFrom = (start: string): QuickNode[] | null => {
    const ordered: QuickNode[] = [];
    const visited = new Set<string>();
    let cur: string | null = start;
    while (cur && !visited.has(cur)) {
      visited.add(cur);
      const node = idToNode.get(cur);
      if (node) ordered.push(node);
      const nextCandidates: string[] = (outgoing.get(cur) ?? []).filter(
        (x) => !visited.has(x),
      );
      if (nextCandidates.length === 0) {
        cur = null;
      } else if (nextCandidates.length === 1) {
        cur = nextCandidates[0]!;
      } else {
        return null;
      }
    }
    return ordered.length === members.length && visited.size === members.length
      ? ordered
      : null;
  };

  const sources = [...memberIds].filter((id) => (indeg.get(id) ?? 0) === 0);
  const byLayout = (id: string) => {
    const n = idToNode.get(id);
    return n ? n.y * 10000 + n.x : 0;
  };

  if (sources.length === 1) {
    const r = walkFrom(sources[0]!);
    if (r) return r;
  }
  if (sources.length >= 2) {
    const sorted = [...sources].sort((a, b) => byLayout(a) - byLayout(b));
    for (const s of sorted) {
      const r = walkFrom(s);
      if (r) return r;
    }
  }
  return null;
}

function earliestAnchorMinutes(members: QuickNode[]): number | null {
  let best: number | null = null;
  for (const n of members) {
    const m = resolveScheduleAnchorSortMinute(n);
    if (m == null) continue;
    if (best == null || m < best) best = m;
  }
  return best;
}

function readingOrderPrimaryYx(members: QuickNode[]): number {
  if (!members.length) return 0;
  const sorted = [...members].sort((a, b) => {
    const dy = a.y - b.y;
    if (Math.abs(dy) > 14) return dy;
    return a.x - b.x;
  });
  const top = sorted[0]!;
  return top.y * 10000 + top.x;
}

/**
 * Order link clusters for Today / narrative: earliest anchor time, then coach priority, then board layout.
 */
export function compareBoardClustersBySchedule(
  a: QuickNode[],
  b: QuickNode[],
): number {
  const ta = earliestAnchorMinutes(a);
  const tb = earliestAnchorMinutes(b);
  if (ta != null && tb != null && ta !== tb) return ta - tb;
  if (ta != null && tb == null) return -1;
  if (ta == null && tb != null) return 1;
  const pa = a.some((n) => n.coachIntent === "priority") ? 0 : 1;
  const pb = b.some((n) => n.coachIntent === "priority") ? 0 : 1;
  if (pa !== pb) return pa - pb;
  return readingOrderPrimaryYx(a) - readingOrderPrimaryYx(b);
}

/**
 * Order nodes in a link cluster for narrative and Today subtitles.
 * Uses a path walk when the subgraph is a simple path; falls back to reading order when branching or ambiguous.
 */
export function orderClusterNodesForNarrative(
  members: QuickNode[],
  clusterLinks: QuickLink[],
): {
  ordered: QuickNode[];
  shape: ClusterGraphShape;
  orderIsApproximate: boolean;
} {
  if (members.length <= 1) {
    return {
      ordered: [...members],
      shape: members.length === 0 ? "single" : "single",
      orderIsApproximate: false,
    };
  }

  const memberIds = new Set(members.map((n) => n.id));
  const idToNode = new Map(members.map((n) => [n.id, n] as const));
  const adj = buildAdjacency(memberIds, clusterLinks);

  const degrees = new Map<string, number>();
  for (const id of memberIds) {
    degrees.set(id, adj.get(id)?.size ?? 0);
  }

  const maxDeg = Math.max(...[...degrees.values()]);
  const fallback = stabilizeMedStepPairOrder(
    stabilizeRoutineClusterOrder(sortNodesReadingOrder(members)),
  );

  const directed = tryDirectedChainWalk(members, clusterLinks);
  if (directed && directed.length === members.length) {
    return { ordered: directed, shape: "path", orderIsApproximate: false };
  }

  if (maxDeg > 2) {
    return {
      ordered: fallback,
      shape: "branch",
      orderIsApproximate: true,
    };
  }

  /** Path or cycle: all degrees ≤ 2 */
  const endpoints = [...memberIds].filter((id) => (degrees.get(id) ?? 0) === 1);

  const walkFrom = (start: string, bannedNext?: string): QuickNode[] => {
    const out: QuickNode[] = [];
    const visited = new Set<string>();
    let cur: string | null = start;
    let prev: string | null = null;

    while (cur && !visited.has(cur)) {
      visited.add(cur);
      const node = idToNode.get(cur);
      if (node) out.push(node);
      const neigh: string[] = [...(adj.get(cur) ?? [])].filter(
        (x) => x !== prev,
      );
      let next: string | null = null;
      if (neigh.length === 0) {
        next = null;
      } else if (neigh.length === 1) {
        next = neigh[0]!;
      } else if (neigh.length === 2 && prev === null) {
        const [a, b] = neigh[0]!.localeCompare(neigh[1]!) <= 0
          ? [neigh[0]!, neigh[1]!]
          : [neigh[1]!, neigh[0]!];
        next = bannedNext === a ? b : a;
      } else if (neigh.length > 2) {
        return out;
      }

      if (!next || visited.has(next)) break;
      prev = cur;
      cur = next;
    }

    return out;
  };

  if (endpoints.length >= 2) {
    const a = pickPathStart(endpoints, idToNode, clusterLinks);
    const b = endpoints.find((e) => e !== a) ?? a;
    const tryOrder = (start: string) => {
      const o = walkFrom(start);
      return o.length === members.length ? o : null;
    };
    const forward = tryOrder(a) ?? (b !== a ? tryOrder(b) : null);
    if (forward) {
      const back = [...forward].reverse();
      if (pathAgreementScore(back, clusterLinks) > pathAgreementScore(forward, clusterLinks)) {
        return { ordered: back, shape: "path", orderIsApproximate: false };
      }
      return { ordered: forward, shape: "path", orderIsApproximate: false };
    }
  }

  /** Cycle: no endpoints, all degree 2 (or single node edge case handled above) */
  if (endpoints.length === 0 && members.length >= 3) {
    const timeIds = [...memberIds].filter(
      (id) => idToNode.get(id)?.iconType === "time",
    );
    const breakId =
      timeIds.length > 0
        ? [...timeIds].sort((a, b) => a.localeCompare(b))[0]!
        : [...memberIds].sort((a, b) => a.localeCompare(b))[0]!;
    const neigh = [...(adj.get(breakId) ?? [])].sort((a, b) =>
      a.localeCompare(b),
    );
    if (neigh.length >= 2) {
      const n2 = neigh[1]!;
      const firstLeg = walkFrom(breakId, n2);
      if (firstLeg.length === members.length) {
        const rev = [...firstLeg].reverse();
        const out =
          pathAgreementScore(rev, clusterLinks) > pathAgreementScore(firstLeg, clusterLinks)
            ? rev
            : firstLeg;
        return { ordered: out, shape: "cycle", orderIsApproximate: false };
      }
    }
  }

  return {
    ordered: fallback,
    shape: endpoints.length === 0 && maxDeg <= 2 ? "cycle" : "branch",
    orderIsApproximate: true,
  };
}
