import { hrtMedKindShort } from "../../lib/hrtMedKind";
import {
  COACH_INTENT_CHIPS,
  QUICK_TYPE_LABELS,
  type QuickEntry,
  type QuickLink,
  type QuickNode,
} from "../../lib/quickBoardStore";
import {
  resolveScheduleAnchorSortMinute,
  timeFlexBandDisplayLabel,
  timeNodePrimaryLabel,
} from "./boardTimeResolve";
import {
  type ClusterGraphShape,
  compareBoardClustersBySchedule,
  filterLinksForCluster,
  orderClusterNodesForNarrative,
} from "./boardChainOrder";
import { linkCanonicalByNodeId, sanitizeNodes } from "./boardLinks";
import { looksLikeHttpUrl, normalizeUrlForOpen, resourceHostnameLabel } from "./resourceUrl";
import { hairPhaseLabel } from "./hairBoard";
import { socialPlatformLabel } from "./socialPlatforms";
import { formatMinutesLabel } from "./todaySchedule";

export type NodeAiScheduleRow = {
  id: string;
  /** Clock for this chain, or "·" when no time bubble */
  timeLabel: string;
  /** Local day minutes for bucketing (same clock as Today timeline) */
  sortMinutes: number | null;
  /** Human-readable chain: A → B → C */
  chainTitle: string;
  /** Links inside cluster + list hints */
  detail: string;
  bubbleCount: number;
  linkCount: number;
  /** First http(s) resource in this cluster, for agenda deep-links */
  relatedUrl?: string;
};

export type NodeLinkScheduleNarrative = {
  /** One line for the main schedule card */
  summary: string;
  rows: NodeAiScheduleRow[];
  totalNodes: number;
  totalLinks: number;
};

function cleanLinks(nodes: QuickNode[], links: QuickLink[]): QuickLink[] {
  const ids = new Set(nodes.map((n) => n.id));
  return links.filter(
    (l) => ids.has(l.fromNodeId) && ids.has(l.toNodeId),
  );
}

function coachHintSuffix(n: QuickNode): string {
  if (!n.coachIntent) return "";
  const tag = COACH_INTENT_CHIPS.find((c) => c.id === n.coachIntent)?.label;
  return tag ? ` (${tag})` : "";
}

function labelNode(n: QuickNode): string {
  if (!n.iconType) return "New bubble";
  if (n.iconType === "time") {
    return `${timeNodePrimaryLabel(n)}${durationSuffix(n)}${coachHintSuffix(n)}`.trim();
  }
  if (n.iconType === "hair") {
    if (n.hairPhase === "slot") {
      const t = n.timeOfDay?.trim();
      if (t) return `Hair when · ${t}${coachHintSuffix(n)}`;
      if (n.timeFlexBand) {
        return `Hair when · ~${timeFlexBandDisplayLabel(n.timeFlexBand)}${coachHintSuffix(n)}`;
      }
      return `Hair · When${coachHintSuffix(n)}`;
    }
    return `${hairPhaseLabel(n.hairPhase)}${coachHintSuffix(n)}`.trim();
  }
  if (n.iconType === "med") {
    const c = n.caption?.trim();
    const hk = hrtMedKindShort(n.hrtMedKind);
    const base = `${c || "Medication"}${hk ? ` · ${hk}` : ""}`;
    return `${base}${coachHintSuffix(n)}`;
  }
  if (n.iconType === "step") {
    const sn = n.stepNumber != null ? `${n.stepNumber}` : "";
    const code = n.stepColorCode?.trim() ?? "";
    const stepBase =
      sn || code ? `Step ${sn}${code ? ` · ${code}` : ""}`.trim() : "Step";
    return `${stepBase}${coachHintSuffix(n)}`;
  }
  if (n.iconType === "resource") {
    const cap = n.caption?.trim();
    const bit = cap ? resourceHostnameLabel(cap) : "";
    return `${bit || QUICK_TYPE_LABELS.resource}${coachHintSuffix(n)}`;
  }
  if (n.iconType === "pickDate") {
    const pd = n.pickedDate?.trim();
    if (pd) {
      const pretty = new Date(`${pd}T12:00:00`).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
      return `${pretty}${coachHintSuffix(n)}`;
    }
    return `Date${coachHintSuffix(n)}`;
  }
  if (n.iconType === "place") {
    return `${QUICK_TYPE_LABELS.place}${coachHintSuffix(n)}`;
  }
  if (n.iconType === "social") {
    const base = socialPlatformLabel(n.socialPlatform);
    const c = n.caption?.trim();
    const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
    if (c && norm(c) !== norm(base)) {
      return `${base} · ${c}${coachHintSuffix(n)}`.trim();
    }
    return `${base}${coachHintSuffix(n)}`.trim();
  }
  if (n.iconType === "dysphoria") {
    const r = n.dysphoriaRating;
    const c = n.caption?.trim() ?? "";
    const line =
      r != null && r >= 1 && r <= 5
        ? `Dysphoria ${"★".repeat(r)}${"☆".repeat(5 - r)}`
        : "Dysphoria";
    if (c) {
      return `${line} · ${c}` + coachHintSuffix(n);
    }
    return line + coachHintSuffix(n);
  }
  if (n.iconType === "emoji") {
    const em = n.nodeEmoji?.trim() ?? "";
    const c = n.caption?.trim() ?? "";
    if (em) {
      if (c && c !== em) {
        return `${em} · ${c}` + coachHintSuffix(n);
      }
      return em + coachHintSuffix(n);
    }
    return c ? c + coachHintSuffix(n) : `Emoji${coachHintSuffix(n)}`;
  }
  if (n.iconType === "transit" || n.iconType === "errand") {
    const cap = n.caption?.trim();
    const base = cap || QUICK_TYPE_LABELS[n.iconType];
    return `${base}${durationSuffix(n)}${coachHintSuffix(n)}`;
  }
  const cap = n.caption?.trim();
  if (cap) return `${cap}${coachHintSuffix(n)}`;
  const base = QUICK_TYPE_LABELS[n.iconType];
  return `${base}${coachHintSuffix(n)}`;
}

function clusterShapeHint(
  shape: ClusterGraphShape,
  orderIsApproximate: boolean,
): string | null {
  if (!orderIsApproximate) return null;
  if (shape === "branch") return "branching chain — order is approximate";
  if (shape === "cycle") return "loop layout — order is approximate";
  return null;
}

function clusterInternalLinkCount(
  clusterIds: Set<string>,
  links: QuickLink[],
): number {
  return links.filter(
    (l) => clusterIds.has(l.fromNodeId) && clusterIds.has(l.toNodeId),
  ).length;
}

function durationSuffix(n: QuickNode): string {
  const d = n.durationMinutes;
  if (d == null || !Number.isFinite(d) || d <= 0) return "";
  const r = Math.min(24 * 60, Math.max(1, Math.round(d)));
  return ` (~${r} min)`;
}

/**
 * On-device “AI” over the **board graph only**: clusters from links, reading order,
 * clocks, and captions → schedule-shaped rows + a line for the merged timeline.
 */
export function buildNodeLinkScheduleNarrative(input: {
  nodes: QuickNode[];
  links: QuickLink[];
  entries: QuickEntry[];
  dayIso: string;
}): NodeLinkScheduleNarrative {
  const nodes = sanitizeNodes(input.nodes);
  const links = cleanLinks(nodes, input.links);
  const dayEntries = input.entries.filter((e) => e.date === input.dayIso);

  if (!nodes.length) {
    return {
      summary: "",
      rows: [],
      totalNodes: 0,
      totalLinks: 0,
    };
  }

  const ids = nodes.map((n) => n.id);
  const canon = linkCanonicalByNodeId(links, ids);
  const byCluster = new Map<string, QuickNode[]>();
  for (const n of nodes) {
    const k = canon.get(n.id) ?? n.id;
    if (!byCluster.has(k)) byCluster.set(k, []);
    byCluster.get(k)!.push(n);
  }

  type Pack = {
    key: string;
    list: QuickNode[];
    timeMin: number | null;
    graphShape: ClusterGraphShape;
    orderIsApproximate: boolean;
  };

  const packs: Pack[] = [];
  for (const [key, list] of byCluster) {
    const idSet = new Set(list.map((n) => n.id));
    const internalLinks = filterLinksForCluster(idSet, links);
    const { ordered: sorted, shape, orderIsApproximate } =
      orderClusterNodesForNarrative(list, internalLinks);
    const tmin = (() => {
      let best: number | null = null;
      for (const n of sorted) {
        const m = resolveScheduleAnchorSortMinute(n);
        if (m == null) continue;
        if (best == null || m < best) best = m;
      }
      return best;
    })();
    packs.push({
      key,
      list: sorted,
      timeMin: tmin,
      graphShape: shape,
      orderIsApproximate,
    });
  }

  packs.sort((a, b) => {
    const cmp = compareBoardClustersBySchedule(a.list, b.list);
    if (cmp !== 0) return cmp;
    return a.key.localeCompare(b.key);
  });

  const rows: NodeAiScheduleRow[] = [];
  for (const p of packs) {
    const idSet = new Set(p.list.map((n) => n.id));
    const lc = clusterInternalLinkCount(idSet, links);
    const chain = p.list.map(labelNode).filter(Boolean);
    const chainTitle = chain.join(" → ");
    const timeMin = p.timeMin;
    const timeLabel = timeMin != null ? formatMinutesLabel(timeMin) : "·";

    const entryHints = dayEntries
      .filter((e) => e.boardNodeId && idSet.has(e.boardNodeId))
      .map((e) => e.title.trim())
      .filter(Boolean);
    const uniqueHints = [...new Set(entryHints)].slice(0, 3);

    /**
     * `chainTitle` lists the full sequence; avoid echoing “N links” (same info, worse UX).
     * Journal hints and approximate-order copy add real context.
     */
    const detailParts: string[] = [];
    if (uniqueHints.length) detailParts.push(uniqueHints.join(" · "));
    const approxHint = clusterShapeHint(p.graphShape, p.orderIsApproximate);
    if (approxHint) detailParts.push(approxHint);

    let relatedUrl: string | undefined;
    for (const n of p.list) {
      const cap = n.caption?.trim();
      if (n.iconType === "resource" && cap && looksLikeHttpUrl(cap)) {
        relatedUrl = normalizeUrlForOpen(cap);
        break;
      }
    }

    rows.push({
      id: p.key,
      timeLabel,
      sortMinutes: timeMin,
      chainTitle: (chainTitle || "Bubble").trim(),
      detail: detailParts.join(" · "),
      bubbleCount: p.list.length,
      linkCount: lc,
      relatedUrl,
    });
  }

  const linkedChains = rows.filter((r) => r.bubbleCount > 1);
  const soloBubbles = rows.length - linkedChains.length;
  const firstClock =
    linkedChains.find((r) => r.sortMinutes != null) ??
    rows.find((r) => r.sortMinutes != null);
  const earlyHint =
    firstClock?.sortMinutes != null
      ? ` — starts ${formatMinutesLabel(firstClock.sortMinutes)}`
      : "";

  let summary: string;
  if (links.length === 0) {
    summary = `${nodes.length} bubble${
      nodes.length > 1 ? "s" : ""
    } — place nodes in a row or column, then let links connect them.`;
  } else if (linkedChains.length === 1) {
    const c = linkedChains[0]!.bubbleCount;
    let s = `1 linked routine, ${c} step${c === 1 ? "" : "s"}${earlyHint}`;
    if (soloBubbles > 0) s += ` · ${soloBubbles} solo`;
    summary = s;
  } else {
    let s = `${linkedChains.length} linked routines${earlyHint}`;
    if (soloBubbles > 0) s += ` · ${soloBubbles} not linked (yet)`;
    summary = s;
  }

  return {
    summary,
    rows,
    totalNodes: nodes.length,
    totalLinks: links.length,
  };
}
