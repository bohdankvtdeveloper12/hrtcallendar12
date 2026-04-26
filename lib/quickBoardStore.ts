import AsyncStorage from "@react-native-async-storage/async-storage";

import type { HrtMedKind } from "./hrtMedKind";
import {
  boardsByDateFromFlatNodes,
  flattenNodesByDateFromBoards,
  mergeBoardsByDatePreferLocal,
} from "./planSubBoards";

export type QuickType =
  | "task"
  | "time"
  | "med"
  | "reminder"
  | "meal"
  | "exercise"
  | "hydration"
  | "step"
  | "break"
  | "resource"
  | "sleep"
  | "errand"
  | "place"
  | "pickDate"
  | "hair"
  | "call"
  | "transit"
  | "memo"
  | "social"
  | "dysphoria"
  | "emoji";

/** Approximate clock window when you do not pin an exact time on a time bubble. */
export type TimeFlexBand =
  | "morning"
  | "midday"
  | "afternoon"
  | "evening"
  | "night";

export const TIME_FLEX_CHIPS: { id: TimeFlexBand; label: string }[] = [
  { id: "morning", label: "Morning" },
  { id: "midday", label: "Midday" },
  { id: "afternoon", label: "Afternoon" },
  { id: "evening", label: "Evening" },
  { id: "night", label: "Night" },
];

/**
 * Hair-care bubble phase. `slot` reuses `timeOfDay` / `timeFlexBand` like a time anchor.
 * Other phases are procedural beats on the board (no generic tasks).
 */
export type HairPhase =
  | "slot"
  | "wet"
  | "wash"
  | "rinse"
  | "treat"
  | "dry";

export const HAIR_PHASE_CHIPS: {
  id: HairPhase;
  label: string;
  short: string;
}[] = [
  { id: "slot", label: "When", short: "When" },
  { id: "wet", label: "Wet & detangle", short: "Wet" },
  { id: "wash", label: "Shampoo", short: "Wash" },
  { id: "rinse", label: "Rinse", short: "Rinse" },
  { id: "treat", label: "Condition / mask", short: "Treat" },
  { id: "dry", label: "Dry & style", short: "Dry" },
];

/** Optional tag on a bubble — feeds the on-device Today coach (no cloud). */
export type CoachIntentTag =
  | "priority"
  | "rest"
  | "flare"
  | "social"
  | "work"
  | "body";

export const COACH_INTENT_CHIPS: { id: CoachIntentTag; label: string }[] = [
  { id: "priority", label: "Priority" },
  { id: "rest", label: "Rest" },
  { id: "flare", label: "Flare" },
  { id: "social", label: "Social" },
  { id: "work", label: "Work" },
  { id: "body", label: "Body" },
];

/** Short labels for UI (picker, modal titles) */
export const QUICK_TYPE_LABELS: Record<QuickType, string> = {
  /** Named beat in a chain — pairs with numbered `step` + `med` like “Step 1 → Estradiol”. */
  task: "Task",
  time: "Time",
  med: "Medication",
  reminder: "Reminder",
  meal: "Meal",
  exercise: "Movement",
  hydration: "Hydration",
  step: "Step",
  break: "Break",
  resource: "Link",
  sleep: "Wind-down",
  errand: "Errand",
  place: "Map pin",
  pickDate: "Date",
  hair: "Hair",
  call: "Call",
  transit: "Transit",
  memo: "Memo",
  social: "Social",
  dysphoria: "Dysphoria",
  emoji: "Emoji",
};

/** Default title stored on the day list / schedule entry */
export function defaultEntryTitle(type: QuickType, primary: string): string {
  if (type === "med") return primary.trim();
  const trimmed = primary.trim();
  if (trimmed) return trimmed;
  switch (type) {
    case "time":
      return "Time";
    case "task":
      return "Task";
    case "reminder":
      return "Reminder";
    case "meal":
      return "Meal";
    case "exercise":
      return "Movement";
    case "hydration":
      return "Hydration";
    case "step":
      return "Step";
    case "break":
      return "Break";
    case "resource":
      return "Link";
    case "sleep":
      return "Wind-down";
    case "errand":
      return "Errand";
    case "place":
      return "Map pin";
    case "pickDate":
      return "Date";
    case "hair":
      return "Hair";
    case "call":
      return "Call";
    case "transit":
      return "Transit";
    case "memo":
      return "Memo";
    case "social":
      return trimmed || "Social";
    case "dysphoria":
      return trimmed || "Dysphoria check-in";
    case "emoji":
      return trimmed || "Emoji";
    default:
      return "Item";
  }
}

export type QuickNode = {
  id: string;
  x: number;
  y: number;
  iconType?: QuickType;
  tint?: string;
  /**
   * Single text field on the bubble where the type needs a name (med, meal, step label, …).
   * For `task`, this is the on-bubble title (same chain role as a numbered `step` + `med`).
   * Time and step bubbles intentionally do **not** use this — add another linked bubble for extra words.
   */
  caption?: string;
  /** @deprecated Optional legacy hint; board meds no longer set dose time on the node */
  medTimeHint?: string;
  /** Step node: value from number scroller */
  stepNumber?: number;
  /** Step node: code from palette (e.g. S01…S24) */
  stepColorCode?: string;
  /** Time node: display HH:MM */
  timeOfDay?: string;
  /** Time node: soft ordering + “~Morning” style labels when `timeOfDay` is unset */
  timeFlexBand?: TimeFlexBand;
  /** Feeds Today’s local coach; set from the edit sheet on routine bubbles */
  coachIntent?: CoachIntentTag;
  /** pickDate node: calendar day this bubble refers to (`yyyy-mm-dd`, local). */
  pickedDate?: string;
  /** place node: map pin coordinates (degrees). */
  mapLat?: number;
  mapLng?: number;
  /** hair node: phase in the wash / care strip */
  hairPhase?: HairPhase;
  /**
   * Optional block length (minutes) for time / transit / errand — surfaced on Today
   * subtitles and board readouts (on-device only).
   */
  durationMinutes?: number;
  /** Med bubble: optional hormone / care category for Today + coach copy */
  hrtMedKind?: HrtMedKind;
  /**
   * Med bubble: pin to a pharmacy row id so Today merges even if the caption drifts.
   */
  linkedPharmacyMedId?: string;
  /** `social` bubble: app id from `SOCIAL_PLATFORM_IDS` in `app/lib/socialPlatforms.ts`. */
  socialPlatform?: string;
  /**
   * `dysphoria` bubble: how you felt (1 = lowest … 5 = most dysphoria in this check-in).
   * Shown as stars on the node and in Today.
   */
  dysphoriaRating?: 1 | 2 | 3 | 4 | 5;
  /**
   * When the Plan bubble is **alone** on the board (no links to other bubbles), Today
   * shows a check to mark the row done. Persisted on the node.
   */
  boardTodayChecked?: boolean;
  /** `emoji` bubble: the chosen character(s) — one grapheme is typical, shown full-size on the node. */
  nodeEmoji?: string;
};

/**
 * Collapse duplicate `id` values in a day list (bad merges / double-apply). Keeps the
 * last occurrence so the most recent in-memory or persisted row wins.
 */
export function dedupeQuickNodesById(
  nodes: QuickNode[] | undefined | null,
): QuickNode[] {
  if (!nodes?.length) return [];
  const valid = nodes.filter(
    (n): n is QuickNode => Boolean(n && typeof n.id === "string"),
  );
  if (!valid.length) return [];
  const lastIndexById = new Map<string, number>();
  for (let i = 0; i < valid.length; i++) {
    lastIndexById.set(valid[i]!.id, i);
  }
  return valid.filter((_, i) => lastIndexById.get(valid[i]!.id) === i);
}

export type QuickEntry = {
  id: string;
  kind: QuickType;
  title: string;
  detail?: string;
  date: string;
  createdAt: string;
  /** When set, this journal row was created from a Plan board node — edits update in place */
  boardNodeId?: string;
};

/**
 * Replaces any existing day-list row for the same Plan bubble (all kinds), then prepends
 * the new one — avoids double Today lines when the type changes (e.g. task → dysphoria)
 * and duplicate echoes when a bubble is re-saved.
 */
export function withUpsertedDayBoardTiedEntry(
  entries: QuickEntry[],
  next: QuickEntry,
): QuickEntry[] {
  if (next.boardNodeId && next.date) {
    const bid = String(next.boardNodeId);
    return [
      next,
      ...entries.filter(
        (e) =>
          !(
            e.date === next.date &&
            e.boardNodeId != null &&
            String(e.boardNodeId) === bid
          ),
      ),
    ];
  }
  return [next, ...entries];
}

/** `spatial` = row/column geometry; `intent` = same coach tag within reach */
export type QuickLinkKind = "spatial" | "intent";

export type QuickLink = {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  kind?: QuickLinkKind;
};

export type QuickBoardPayload = {
  nodes: QuickNode[];
  nodesByDate: Record<string, QuickNode[]>;
  /**
   * Up to 3 separate Plan canvases per day (swipe right for next). Merged with
   * `nodesByDate` on load; `nodesByDate` is always the flat union for Today / schedule.
   */
  boardsByDate?: Record<string, QuickNode[][]>;
  linksByDate: Record<string, QuickLink[]>;
  /** Optional: inferred link sets per sub-board; recomputed on save if absent. */
  linksBySubBoardByDate?: Record<string, QuickLink[][]>;
  entries: QuickEntry[];
  /** Last Plan tab viewport per calendar day — keeps link inference aligned with Today */
  boardViewportByDate?: Record<string, { w: number; h: number }>;
};

/** Cleared board for erase / reset — same shape the API accepts. */
export const EMPTY_QUICK_BOARD_PAYLOAD: QuickBoardPayload = {
  nodes: [],
  nodesByDate: {},
  linksByDate: {},
  entries: [],
  boardViewportByDate: {},
  boardsByDate: {},
  linksBySubBoardByDate: {},
};

/** Plan tab emits this after each successful `saveQuickBoard` so Today can reload without a full refresh. */
export const QUICK_BOARD_PERSISTED_EVENT = "mycalendar-quick-board-persisted";

/** Legacy / signed-out local bucket (backward compatible). */
export const QUICK_BOARD_STORAGE = "my-calendar-quick-board-v2";

export function quickBoardStorageKey(userId: string | null): string {
  if (!userId) return QUICK_BOARD_STORAGE;
  return `${QUICK_BOARD_STORAGE}:user:${userId}`;
}

export function isQuickBoardPayloadEmpty(p: QuickBoardPayload): boolean {
  const nodesByDate = p.nodesByDate ?? {};
  const hasDatedNodes = Object.values(nodesByDate).some(
    (list) => Array.isArray(list) && list.length > 0,
  );
  const boards = p.boardsByDate;
  const hasSubBoards =
    boards &&
    Object.values(boards).some(
      (subs) =>
        Array.isArray(subs) &&
        subs.some((b) => Array.isArray(b) && b.length > 0),
    );
  const hasLegacyNodes = Array.isArray(p.nodes) && p.nodes.length > 0;
  const hasEntries = Array.isArray(p.entries) && p.entries.length > 0;
  return !hasDatedNodes && !hasSubBoards && !hasLegacyNodes && !hasEntries;
}

/** Merge a server/other snapshot with on-device data; device wins on id conflicts (same rules as disk merge). */
export function mergeBoardPayloadPreferLocal(
  fromRemote: QuickBoardPayload,
  local: QuickBoardPayload,
): QuickBoardPayload {
  const rFlat = sanitizeNodesByDateRecord(fromRemote.nodesByDate);
  const lFlat = sanitizeNodesByDateRecord(local.nodesByDate);
  const nodesByDateMerged = mergeBoardNodesByDatePreferLocal(
    rFlat,
    lFlat,
  );
  const boardsByDate = mergeAndFinalizeBoards(
    fromRemote.boardsByDate,
    local.boardsByDate,
    nodesByDateMerged,
  );
  const nodesByDate = flattenNodesByDateFromBoards(boardsByDate);
  const entries = mergeQuickEntriesPreferLocal(
    Array.isArray(fromRemote.entries) ? fromRemote.entries : [],
    Array.isArray(local.entries) ? local.entries : [],
  );
  const linksByDate = mergeLinksByDatePreferLocal(
    fromRemote.linksByDate,
    local.linksByDate,
  );
  const linksBySubBoardByDate = mergeLinksBySubBoardByDatePreferLocal(
    fromRemote.linksBySubBoardByDate,
    local.linksBySubBoardByDate,
  );
  return {
    nodes: [],
    nodesByDate,
    boardsByDate,
    linksBySubBoardByDate,
    linksByDate,
    entries,
    boardViewportByDate: {
      ...(fromRemote.boardViewportByDate ?? {}),
      ...(local.boardViewportByDate ?? {}),
    },
  };
}

/**
 * Merges remote vs local `boardsByDate` and backfills a single sub-board from flat
 * `nodesByDate` when a client has no per-sub layout yet.
 */
function mergeAndFinalizeBoards(
  remote: QuickBoardPayload["boardsByDate"],
  local: QuickBoardPayload["boardsByDate"],
  flatMerged: Record<string, QuickNode[]>,
): Record<string, QuickNode[][]> {
  const merged = mergeBoardsByDatePreferLocal(
    remote ?? undefined,
    local ?? undefined,
  );
  const dates = new Set([
    ...Object.keys(merged),
    ...Object.keys(flatMerged),
  ]);
  const out: Record<string, QuickNode[][]> = {};
  for (const d of dates) {
    const f = cleanNodeList(flatMerged[d] ?? []);
    const b = merged[d];
    const bFlat = b ? b.flat() : [];
    if (b && bFlat.length > 0) {
      out[d] = b;
    } else if (f.length > 0) {
      out[d] = [f];
    } else {
      out[d] = [[]];
    }
  }
  return out;
}

function mergeLinksBySubBoardByDatePreferLocal(
  r: Record<string, QuickLink[][]> | undefined,
  l: Record<string, QuickLink[][]> | undefined,
): Record<string, QuickLink[][]> | undefined {
  const a = r && typeof r === "object" ? r : {};
  const b = l && typeof l === "object" ? l : {};
  const hasAny = Object.keys(a).length > 0 || Object.keys(b).length > 0;
  if (!hasAny) {
    return undefined;
  }
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const out: Record<string, QuickLink[][]> = {};
  for (const d of keys) {
    if (Object.prototype.hasOwnProperty.call(b, d)) {
      out[d] = Array.isArray(b[d]) ? b[d]! : [];
    } else {
      out[d] = Array.isArray(a[d]) ? a[d]! : [];
    }
  }
  return out;
}

function sanitizeNodesByDateRecord(
  raw: Record<string, QuickNode[]> | undefined,
): Record<string, QuickNode[]> {
  if (!raw || typeof raw !== "object") return {};
  return Object.fromEntries(
    Object.entries(raw).map(([d, list]) => [
      d,
      cleanNodeList(Array.isArray(list) ? list : []),
    ]),
  );
}

function mergeLinksByDatePreferLocal(
  fromRemote: Record<string, QuickLink[]> | undefined,
  local: Record<string, QuickLink[]> | undefined,
): Record<string, QuickLink[]> {
  const r = fromRemote && typeof fromRemote === "object" ? fromRemote : {};
  const l = local && typeof local === "object" ? local : {};
  const dates = new Set([...Object.keys(r), ...Object.keys(l)]);
  const out: Record<string, QuickLink[]> = {};
  for (const d of dates) {
    const disk = Array.isArray(r[d]) ? r[d] : [];
    const loc = Array.isArray(l[d]) ? l[d] : [];
    const localTouched = Object.prototype.hasOwnProperty.call(l, d);
    if (localTouched && !loc.length) {
      out[d] = [];
      continue;
    }
    if (!loc.length) {
      out[d] = disk;
    } else if (!disk.length) {
      out[d] = loc;
    } else {
      const byId = new Map<string, QuickLink>();
      for (const x of disk) byId.set(x.id, x);
      for (const x of loc) byId.set(x.id, x);
      out[d] = [...byId.values()];
    }
  }
  return out;
}

function cleanNodeList(list: QuickNode[] | undefined): QuickNode[] {
  if (!Array.isArray(list)) return [];
  return dedupeQuickNodesById(list);
}

/**
 * When storage finishes loading after the user already edited the board, keep in-memory
 * nodes (same id wins from `local`) and add anything only present on disk.
 */
export function mergeBoardNodesByDatePreferLocal(
  fromDisk: Record<string, QuickNode[]>,
  local: Record<string, QuickNode[]>,
): Record<string, QuickNode[]> {
  const dates = new Set([
    ...Object.keys(fromDisk ?? {}),
    ...Object.keys(local ?? {}),
  ]);
  const out: Record<string, QuickNode[]> = {};
  for (const d of dates) {
    const diskNodes = cleanNodeList(fromDisk[d]);
    const localNodes = cleanNodeList(local[d]);
    const localTouchedThisDay = Object.prototype.hasOwnProperty.call(
      local ?? {},
      d,
    );
    /** Empty list in memory means “cleared this day” — do not resurrect disk-only nodes. */
    if (localTouchedThisDay && !localNodes.length) {
      out[d] = [];
      continue;
    }
    if (!localNodes.length) {
      out[d] = diskNodes;
    } else if (!diskNodes.length) {
      out[d] = localNodes;
    } else {
      const byId = new Map<string, QuickNode>();
      for (const n of diskNodes) byId.set(n.id, n);
      for (const n of localNodes) byId.set(n.id, n);
      out[d] = [...byId.values()];
    }
  }
  return out;
}

export function mergeQuickEntriesPreferLocal(
  fromDisk: QuickEntry[],
  local: QuickEntry[],
): QuickEntry[] {
  const d = Array.isArray(fromDisk) ? fromDisk : [];
  const l = Array.isArray(local) ? local : [];
  if (!l.length) return [...d];
  if (!d.length) return [...l];
  const byId = new Map<string, QuickEntry>();
  for (const e of d) byId.set(e.id, e);
  for (const e of l) byId.set(e.id, e);
  return [...byId.values()];
}

function migrateLegacyKind(raw: unknown): QuickType {
  const s = String(raw ?? "");
  if (s === "event") return "time";
  if (s === "note") return "task";
  /** Legacy “focus” bubbles become generic tasks. */
  if (s === "focus") return "task";
  if (
    s === "task" ||
    s === "time" ||
    s === "med" ||
    s === "reminder" ||
    s === "meal" ||
    s === "exercise" ||
    s === "hydration" ||
    s === "step" ||
    s === "break" ||
    s === "resource" ||
    s === "sleep" ||
    s === "errand" ||
    s === "place" ||
    s === "pickDate" ||
    s === "hair" ||
    s === "call" ||
    s === "transit" ||
    s === "memo" ||
    s === "social" ||
    s === "dysphoria" ||
    s === "emoji"
  ) {
    return s;
  }
  if (s === "draw") return "task";
  return "task";
}

function migrateNode(n: QuickNode): QuickNode {
  const rawFromDisk = n.iconType as string | undefined;
  const rawType = n.iconType ? migrateLegacyKind(n.iconType) : undefined;
  const iconType = rawFromDisk === "draw" ? "task" : rawType;
  const legacy = n as QuickNode & { drawStrokesJson?: string };
  if (legacy.drawStrokesJson == null) {
    return { ...n, iconType };
  }
  const { drawStrokesJson: _d, ...rest } = legacy;
  return { ...rest, iconType } as QuickNode;
}

function migrateEntry(e: QuickEntry): QuickEntry {
  const k = migrateLegacyKind((e as QuickEntry & { kind: string }).kind);
  return { ...e, kind: k };
}

export async function loadQuickBoard(
  storageKey: string = QUICK_BOARD_STORAGE,
): Promise<QuickBoardPayload> {
  try {
    const raw = await AsyncStorage.getItem(storageKey);
    if (!raw) {
      return {
        nodes: [],
        nodesByDate: {},
        boardsByDate: {},
        linksByDate: {},
        linksBySubBoardByDate: undefined,
        entries: [],
        boardViewportByDate: {},
      };
    }
    const parsed = JSON.parse(raw) as Partial<QuickBoardPayload>;
    const entries = Array.isArray(parsed.entries)
      ? parsed.entries.map((e) => migrateEntry(e as QuickEntry))
      : [];
    const migrateList = (list: QuickNode[]) => list.map(migrateNode);
    const nodes = Array.isArray(parsed.nodes) ? migrateList(parsed.nodes) : [];
    const nodesByDate =
      parsed.nodesByDate && typeof parsed.nodesByDate === "object"
        ? Object.fromEntries(
            Object.entries(parsed.nodesByDate).map(([d, list]) => [
              d,
              migrateList(Array.isArray(list) ? list : []),
            ]),
          )
        : {};
    const boardViewportByDate =
      parsed.boardViewportByDate &&
      typeof parsed.boardViewportByDate === "object"
        ? (parsed.boardViewportByDate as Record<string, { w: number; h: number }>)
        : {};
    const hasBoards =
      parsed.boardsByDate &&
      typeof parsed.boardsByDate === "object" &&
      Object.keys(parsed.boardsByDate).length > 0;
    const boardsByDate: Record<string, QuickNode[][]> = hasBoards
      ? mergeBoardsByDatePreferLocal(
          undefined,
          parsed.boardsByDate as Record<string, QuickNode[][]>,
        )
      : boardsByDateFromFlatNodes(nodesByDate);
    const linksBySubBoardByDate =
      parsed.linksBySubBoardByDate &&
      typeof parsed.linksBySubBoardByDate === "object"
        ? (parsed.linksBySubBoardByDate as Record<string, QuickLink[][]>)
        : undefined;

    return {
      nodes,
      nodesByDate: flattenNodesByDateFromBoards(boardsByDate),
      boardsByDate,
      linksBySubBoardByDate,
      linksByDate:
        parsed.linksByDate && typeof parsed.linksByDate === "object"
          ? parsed.linksByDate
          : {},
      entries,
      boardViewportByDate,
    };
  } catch {
    return {
      nodes: [],
      nodesByDate: {},
      boardsByDate: {},
      linksByDate: {},
      linksBySubBoardByDate: undefined,
      entries: [],
      boardViewportByDate: {},
    };
  }
}

export async function saveQuickBoard(
  payload: QuickBoardPayload,
  storageKey: string = QUICK_BOARD_STORAGE,
): Promise<void> {
  try {
    await AsyncStorage.setItem(storageKey, JSON.stringify(payload));
  } catch (e) {
    if (__DEV__) {
      console.warn("[saveQuickBoard] AsyncStorage failed", e);
    }
  }
}
