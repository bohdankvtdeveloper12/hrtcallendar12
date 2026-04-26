import { BOARD_NODE_SIZE } from "../components/BoardNode";
import {
  defaultEntryTitle,
  type HairPhase,
  type QuickEntry,
  type QuickNode,
} from "../../lib/quickBoardStore";

/** Tight gap so auto-link sees one continuous row (see `boardLinks` chain pass). */
const PACK_GAP = 8;

function newId(i: number): string {
  return `${Date.now()}-${i}-${Math.round(Math.random() * 99999)}`;
}

const FULL_CHAIN_PHASES: HairPhase[] = [
  "slot",
  "wet",
  "wash",
  "rinse",
  "treat",
  "dry",
];

const QUICK_STRIP_PHASES: HairPhase[] = ["wet", "wash", "treat"];

/**
 * Full hair routine as **hair** bubbles only: when (evening window) → wet → wash → rinse → treat → dry.
 * No generic tasks or step numbers — one visual language on the board.
 */
export function buildHairwashRoutinePack(params: {
  selectedDate: string;
  maxNodeX: number;
  maxNodeY: number;
  boardW: number;
  boardH: number;
  clusterTints: string[];
}): { nodes: QuickNode[]; entries: QuickEntry[] } {
  const { selectedDate, maxNodeX, maxNodeY, boardW, boardH, clusterTints } =
    params;
  const tintAt = (i: number) =>
    clusterTints[i % Math.max(1, clusterTints.length)];

  const n = FULL_CHAIN_PHASES.length;
  const cell = BOARD_NODE_SIZE + PACK_GAP;
  const totalW = n * BOARD_NODE_SIZE + (n - 1) * PACK_GAP;
  const useRow = boardW >= totalW + 16;
  const maxYStart = maxNodeY - (n - 1) * cell;
  const baseY = Math.max(
    8,
    Math.min(Math.max(120, boardH * 0.32), Math.max(8, maxYStart)),
  );

  const nodes: QuickNode[] = [];
  const entries: QuickEntry[] = [];
  const createdAt = new Date().toISOString();

  const pushPair = (node: QuickNode, entry: Omit<QuickEntry, "id">) => {
    nodes.push(node);
    entries.push({
      id: `${node.id}-e`,
      ...entry,
    });
  };

  const layoutXStart = useRow
    ? Math.max(
        8,
        Math.min(
          Math.floor((boardW - totalW) / 2),
          Math.max(8, maxNodeX - (n - 1) * cell),
        ),
      )
    : Math.max(
        8,
        Math.min(Math.floor(boardW / 2 - BOARD_NODE_SIZE / 2), maxNodeX),
      );

  for (let i = 0; i < n; i++) {
    const phase = FULL_CHAIN_PHASES[i]!;
    const id = newId(i);
    const x = useRow ? layoutXStart + i * cell : layoutXStart;
    const y = useRow ? baseY : baseY + i * cell;
    const node: QuickNode = {
      id,
      x,
      y,
      iconType: "hair",
      hairPhase: phase,
      coachIntent: "body",
      tint: tintAt(i),
    };
    const title =
      phase === "slot"
        ? "Hair · When"
        : `Hair · ${phase === "wet" ? "Wet & detangle" : phase === "wash" ? "Shampoo" : phase === "rinse" ? "Rinse" : phase === "treat" ? "Condition / mask" : "Dry & style"}`;
    pushPair(node, {
      kind: "hair",
      title,
      date: selectedDate,
      createdAt,
      boardNodeId: id,
    });
  }

  return { nodes, entries };
}

/**
 * Three core **hair** beats in one row — no time anchor, no tasks.
 */
export function buildHairwashQuickStrip(params: {
  selectedDate: string;
  maxNodeX: number;
  maxNodeY: number;
  boardW: number;
  boardH: number;
  clusterTints: string[];
}): { nodes: QuickNode[]; entries: QuickEntry[] } {
  const { selectedDate, maxNodeX, maxNodeY, boardW, boardH, clusterTints } =
    params;
  const tintAt = (i: number) =>
    clusterTints[i % Math.max(1, clusterTints.length)];

  const n = QUICK_STRIP_PHASES.length;
  const cell = BOARD_NODE_SIZE + PACK_GAP;
  const totalW = n * BOARD_NODE_SIZE + (n - 1) * PACK_GAP;
  const startX = Math.max(
    8,
    Math.min(
      Math.floor((boardW - totalW) / 2),
      Math.max(8, maxNodeX - (n - 1) * cell),
    ),
  );
  const baseY = Math.max(
    8,
    Math.min(Math.max(120, boardH * 0.34), maxNodeY),
  );

  const nodes: QuickNode[] = [];
  const entries: QuickEntry[] = [];
  const createdAt = new Date().toISOString();

  const titles: Record<HairPhase, string> = {
    slot: "Hair · When",
    wet: "Hair · Wet & detangle",
    wash: "Hair · Shampoo",
    rinse: "Hair · Rinse",
    treat: "Hair · Condition / mask",
    dry: "Hair · Dry & style",
  };

  for (let i = 0; i < n; i++) {
    const phase = QUICK_STRIP_PHASES[i]!;
    const id = newId(i);
    nodes.push({
      id,
      x: startX + i * cell,
      y: baseY,
      iconType: "hair",
      hairPhase: phase,
      coachIntent: "body",
      tint: tintAt(i),
    });
    entries.push({
      id: `${id}-e`,
      kind: "hair",
      title: titles[phase],
      date: selectedDate,
      createdAt,
      boardNodeId: id,
    });
  }

  return { nodes, entries };
}

/**
 * One-tap “day spine”: soft morning time → one focus task → hydration — auto-links in a row.
 */
export function buildMorningRhythmPack(params: {
  selectedDate: string;
  maxNodeX: number;
  maxNodeY: number;
  boardW: number;
  boardH: number;
  clusterTints: string[];
}): { nodes: QuickNode[]; entries: QuickEntry[] } {
  const { selectedDate, maxNodeX, maxNodeY, boardW, boardH, clusterTints } =
    params;
  const tintAt = (i: number) =>
    clusterTints[i % Math.max(1, clusterTints.length)];

  const cell = BOARD_NODE_SIZE + PACK_GAP;
  const n = 3;
  const totalW = n * BOARD_NODE_SIZE + (n - 1) * PACK_GAP;
  const startX = Math.max(
    8,
    Math.min(
      Math.floor((boardW - totalW) / 2),
      Math.max(8, maxNodeX - (n - 1) * cell),
    ),
  );
  const baseY = Math.max(
    8,
    Math.min(Math.max(96, boardH * 0.26), maxNodeY),
  );

  const nodes: QuickNode[] = [];
  const entries: QuickEntry[] = [];
  const createdAt = new Date().toISOString();

  const specs: QuickNode[] = [
    {
      id: newId(0),
      x: startX,
      y: baseY,
      iconType: "time",
      timeFlexBand: "morning",
      coachIntent: "priority",
      tint: tintAt(0),
    },
    {
      id: newId(1),
      x: startX + cell,
      y: baseY,
      iconType: "task",
      caption: "Top 3 today",
      coachIntent: "priority",
      tint: tintAt(1),
    },
    {
      id: newId(2),
      x: startX + 2 * cell,
      y: baseY,
      iconType: "hydration",
      caption: "Sip goal",
      coachIntent: "body",
      tint: tintAt(2),
    },
  ];

  for (const node of specs) {
    nodes.push(node);
    const title = defaultEntryTitle(
      node.iconType!,
      node.caption?.trim() ?? "",
    );
    entries.push({
      id: `${node.id}-e`,
      kind: node.iconType!,
      title,
      date: selectedDate,
      createdAt,
      boardNodeId: node.id,
    });
  }

  return { nodes, entries };
}

/** Movement bubble + a rest beat — reads as “go hard, then breathe”. */
export function buildMoveRestPack(params: {
  selectedDate: string;
  maxNodeX: number;
  maxNodeY: number;
  boardW: number;
  boardH: number;
  clusterTints: string[];
}): { nodes: QuickNode[]; entries: QuickEntry[] } {
  const { selectedDate, maxNodeX, maxNodeY, boardW, boardH, clusterTints } =
    params;
  const tintAt = (i: number) =>
    clusterTints[i % Math.max(1, clusterTints.length)];

  const cell = BOARD_NODE_SIZE + PACK_GAP;
  const totalW = 2 * BOARD_NODE_SIZE + PACK_GAP;
  const startX = Math.max(
    8,
    Math.min(
      Math.floor((boardW - totalW) / 2),
      Math.max(8, maxNodeX - cell),
    ),
  );
  const baseY = Math.max(
    8,
    Math.min(Math.max(96, boardH * 0.28), maxNodeY),
  );

  const nodes: QuickNode[] = [
    {
      id: newId(0),
      x: startX,
      y: baseY,
      iconType: "exercise",
      caption: "Move 20m",
      coachIntent: "body",
      tint: tintAt(0),
    },
    {
      id: newId(1),
      x: startX + cell,
      y: baseY,
      iconType: "break",
      caption: "Rest beat",
      coachIntent: "rest",
      tint: tintAt(1),
    },
  ];
  const createdAt = new Date().toISOString();
  const entries: QuickEntry[] = nodes.map((node) => ({
    id: `${node.id}-e`,
    kind: node.iconType!,
    title: defaultEntryTitle(
      node.iconType!,
      node.caption?.trim() ?? "",
    ),
    date: selectedDate,
    createdAt,
    boardNodeId: node.id,
  }));

  return { nodes, entries };
}

/** Evening cue row: wind-down + gentle reminder — link-friendly horizontal pair. */
export function buildEveningWindDownPack(params: {
  selectedDate: string;
  maxNodeX: number;
  maxNodeY: number;
  boardW: number;
  boardH: number;
  clusterTints: string[];
}): { nodes: QuickNode[]; entries: QuickEntry[] } {
  const { selectedDate, maxNodeX, maxNodeY, boardW, boardH, clusterTints } =
    params;
  const tintAt = (i: number) =>
    clusterTints[i % Math.max(1, clusterTints.length)];

  const cell = BOARD_NODE_SIZE + PACK_GAP;
  const totalW = 2 * BOARD_NODE_SIZE + PACK_GAP;
  const startX = Math.max(
    8,
    Math.min(
      Math.floor((boardW - totalW) / 2),
      Math.max(8, maxNodeX - cell),
    ),
  );
  const baseY = Math.max(
    8,
    Math.min(Math.max(96, boardH * 0.3), maxNodeY),
  );

  const nodes: QuickNode[] = [
    {
      id: newId(0),
      x: startX,
      y: baseY,
      iconType: "sleep",
      caption: "Wind-down",
      coachIntent: "rest",
      tint: tintAt(0),
    },
    {
      id: newId(1),
      x: startX + cell,
      y: baseY,
      iconType: "reminder",
      caption: "Soft nudge",
      coachIntent: "rest",
      tint: tintAt(1),
    },
  ];
  const createdAt = new Date().toISOString();
  const entries: QuickEntry[] = nodes.map((node) => ({
    id: `${node.id}-e`,
    kind: node.iconType!,
    title: defaultEntryTitle(
      node.iconType!,
      node.caption?.trim() ?? "",
    ),
    date: selectedDate,
    createdAt,
    boardNodeId: node.id,
  }));

  return { nodes, entries };
}
